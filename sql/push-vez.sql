-- Rodar no Supabase (SQL Editor). Pode rodar mais de uma vez.
-- Push "sua vez de jogar" / "tem um desafio para você" mesmo com o app ou o site FECHADO.
--
-- Como funciona:
--   1. Cada celular (token da Expo) e cada navegador (inscrição Web Push) fica salvo em push_inscricoes.
--   2. Quando a vez da partida muda (coluna jogo da sex_rooms), um gatilho chama a Edge Function
--      "avisar-vez", que envia o push para quem tem que jogar ou responder.
--   3. Antes de usar, preencha a URL da função e o segredo no final deste arquivo.
begin;

create extension if not exists pg_net with schema extensions;

-- 1. Aparelhos de cada pessoa ------------------------------------------------------------
create table if not exists public.push_inscricoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('expo', 'web')),
  destino text not null unique,  -- token da Expo (celular) ou endpoint do navegador
  dados jsonb,                   -- inscrição completa do navegador (chaves do Web Push)
  criado_em timestamptz not null default now()
);
create index if not exists push_inscricoes_user_idx on public.push_inscricoes (user_id);

alter table public.push_inscricoes enable row level security;
drop policy if exists "push: ver as minhas" on public.push_inscricoes;
create policy "push: ver as minhas" on public.push_inscricoes for select using (user_id = auth.uid());
drop policy if exists "push: apagar as minhas" on public.push_inscricoes;
create policy "push: apagar as minhas" on public.push_inscricoes for delete using (user_id = auth.uid());

-- Salva (ou passa para a pessoa logada) o aparelho/navegador
create or replace function public.salvar_inscricao_push(p_tipo text, p_destino text, p_dados jsonb default null)
returns void language sql security definer set search_path = public as $$
  insert into public.push_inscricoes (user_id, tipo, destino, dados)
  values (auth.uid(), p_tipo, p_destino, p_dados)
  on conflict (destino) do update set user_id = auth.uid(), tipo = excluded.tipo, dados = excluded.dados, criado_em = now();
$$;

create or replace function public.remover_inscricao_push(p_destino text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_inscricoes where destino = p_destino and user_id = auth.uid();
$$;

revoke all on function public.salvar_inscricao_push(text, text, jsonb), public.remover_inscricao_push(text) from public, anon;
grant execute on function public.salvar_inscricao_push(text, text, jsonb), public.remover_inscricao_push(text) to authenticated;

-- 2. Configuração (URL da Edge Function e segredo). Sem políticas: só o próprio banco lê.
create table if not exists public.push_config (chave text primary key, valor text not null);
alter table public.push_config enable row level security;

-- 3. Gatilho: quando a vez muda, chama a Edge Function --------------------------------------
create or replace function public.avisar_vez() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  n jsonb := new.jogo;
  o jsonb := old.jogo;
  v_url text;
  v_segredo text;
  v_tipo text;
  v_alvo jsonb;
  v_chave text;
begin
  if n is null then return null; end if;

  if n ->> 'fase' = 'escolhendo' then
    -- Entrou na vez de alguém escolher o desafio
    if o is not null and o ->> 'fase' = 'escolhendo' and o ->> 'vez' is not distinct from n ->> 'vez'
       and o ->> 'versao' is not distinct from n ->> 'versao' then
      return null;
    end if;
    v_tipo := 'escolher';
    v_alvo := jsonb_build_array(n ->> 'vez');
    v_chave := format('vez-%s-e-%s', new.id, n ->> 'versao');

  elsif n ->> 'fase' = 'respondendo' then
    -- Alguém escolheu um desafio: avisa quem precisa aceitar ou recusar (só ao entrar nessa fase)
    if o is not null and o ->> 'fase' = 'respondendo'
       and o -> 'escolhida' ->> 'id' is not distinct from n -> 'escolhida' ->> 'id'
       and o ->> 'vez' is not distinct from n ->> 'vez' then
      return null;
    end if;
    v_tipo := 'responder';
    select coalesce(jsonb_agg(x), '[]'::jsonb) into v_alvo
      from jsonb_array_elements_text(
             case when jsonb_array_length(coalesce(n -> 'respondem', '[]'::jsonb)) > 0 then n -> 'respondem'
                  else (select coalesce(jsonb_agg(e ->> 'id'), '[]'::jsonb)
                          from jsonb_array_elements(new.dados_jogadores) e where e ->> 'id' <> n ->> 'vez') end) x
     where x <> n ->> 'vez' and not coalesce(n -> 'aceites', '[]'::jsonb) ? x;
    v_chave := format('vez-%s-r-%s-%s', new.id, n ->> 'vez', n -> 'escolhida' ->> 'id');

  else
    return null;
  end if;

  if v_alvo is null or jsonb_array_length(v_alvo) = 0 then return null; end if;

  select valor into v_url from public.push_config where chave = 'url_aviso_vez';
  select valor into v_segredo from public.push_config where chave = 'segredo_aviso_vez';
  if v_url is null or v_segredo is null or v_url like '%SEU-PROJETO%' then return null; end if;

  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_segredo),
    body := jsonb_build_object(
      'usuarios', v_alvo,
      'tipo', v_tipo,
      'sala_id', new.id,
      'chave', v_chave,
      'grupo', jsonb_array_length(coalesce(new.dados_jogadores, '[]'::jsonb)) > 2
    )
  );
  return null;
exception when others then
  return null; -- o aviso nunca pode atrapalhar a partida
end;
$$;

drop trigger if exists avisar_vez on public.sex_rooms;
create trigger avisar_vez
  after update of jogo on public.sex_rooms
  for each row execute function public.avisar_vez();

commit;

-- 4. Valores iniciais (não sobrescreve os que você já preencheu)
insert into public.push_config (chave, valor) values
  ('url_aviso_vez', 'https://SEU-PROJETO.supabase.co/functions/v1/avisar-vez'),
  ('segredo_aviso_vez', 'TROQUE-POR-UM-SEGREDO-LONGO')
on conflict (chave) do nothing;

notify pgrst, 'reload schema';

-- 5. DEPOIS de publicar a Edge Function, preencha com os seus valores e rode estas duas linhas:
--    (a URL está no painel do Supabase em Edge Functions → avisar-vez; o segredo é o MESMO do
--     comando "supabase secrets set AVISO_VEZ_SEGREDO=...")
-- update public.push_config set valor = 'https://SEU-PROJETO.supabase.co/functions/v1/avisar-vez' where chave = 'url_aviso_vez';
-- update public.push_config set valor = 'SEU-SEGREDO-LONGO' where chave = 'segredo_aviso_vez';
