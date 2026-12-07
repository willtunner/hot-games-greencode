-- "Solicitar chat": desafios em que quem aceita escreve uma mensagem para o parceiro.
-- A mensagem fica no histórico de Mídias da partida (tabela partida_midias, tipo 'texto').
-- Rodar no SQL Editor do Supabase DEPOIS de midias-camera.sql. Pode rodar mais de uma vez.
begin;

-- 1. Carta: pede mensagem?
alter table public.hot_games add column if not exists solicitar_chat boolean not null default false;

-- 2. Mídias: além de foto, agora também mensagem de texto
alter table public.partida_midias add column if not exists tipo text not null default 'foto';
alter table public.partida_midias add column if not exists texto text;
alter table public.partida_midias alter column caminho drop not null;

alter table public.partida_midias drop constraint if exists partida_midias_tipo_check;
alter table public.partida_midias add constraint partida_midias_tipo_check check (
  (tipo = 'foto' and caminho is not null) or (tipo = 'texto' and texto is not null)
);

-- 3. Registra a mensagem do desafio atual (mesmas regras da foto). Título e pontos vêm da carta
create or replace function public.partida_registrar_texto(p_sala uuid, p_texto text) returns void
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; j jsonb; carta jsonb; respondem jsonb; nick text; eu text := auth.uid()::text;
        texto text := btrim(coalesce(p_texto, ''));
begin
  s := public.partida_acesso(p_sala);
  j := s.jogo;
  carta := j -> 'escolhida';
  if j ->> 'fase' is distinct from 'respondendo' or carta is null then
    raise exception 'Não há desafio em andamento.';
  end if;
  if not coalesce((carta ->> 'solicitar_chat')::boolean, false) then
    raise exception 'Este desafio não pede mensagem.';
  end if;
  -- Mesma regra de public.partida_responder: lista vazia = todos menos quem escolheu respondem
  respondem := j -> 'respondem';
  if coalesce(jsonb_array_length(respondem), 0) = 0 then
    select jsonb_agg(e ->> 'id') into respondem
      from jsonb_array_elements(s.dados_jogadores) e where e ->> 'id' <> j ->> 'vez';
  end if;
  if j ->> 'vez' = eu or not coalesce(respondem ? eu, false) or coalesce((j -> 'aceites') ? eu, false) then
    raise exception 'Não há desafio esperando a sua mensagem.';
  end if;
  if texto = '' then
    raise exception 'Escreva a mensagem antes de enviar.';
  end if;
  if char_length(texto) > 2000 then
    raise exception 'A mensagem pode ter no máximo 2000 caracteres.';
  end if;

  select e ->> 'nickname' into nick from jsonb_array_elements(s.dados_jogadores) e where e ->> 'id' = eu;
  insert into public.partida_midias (sala_id, user_id, nickname, carta_id, titulo, papeis, pontos, tipo, texto)
  values (p_sala, auth.uid(), nick, nullif(carta ->> 'id', '')::uuid, carta ->> 'titulo',
          coalesce(carta -> 'papeis', '[]'::jsonb), coalesce((carta ->> 'pontos')::int, 0), 'texto', texto);
end;
$$;
revoke execute on function public.partida_registrar_texto(uuid, text) from public, anon;
grant execute on function public.partida_registrar_texto(uuid, text) to authenticated;

commit;
