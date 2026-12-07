-- Fotos de pose por pessoa, opção "Solicitar câmera" e histórico de mídias da partida.
-- Rodar no SQL Editor do Supabase DEPOIS dos outros scripts. Pode rodar mais de uma vez.
begin;

-- 1. Cartas: foto de exemplo de pose dele / dela e se a carta pede foto
alter table public.hot_games add column if not exists imagem_ele text;
alter table public.hot_games add column if not exists imagem_ela text;
alter table public.hot_games add column if not exists solicitar_camera boolean not null default false;

-- 2. Quem está nesta sala (mesma regra de public.partida_acesso)
create or replace function public.sou_da_sala(p_sala text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.sex_rooms s
     where s.id::text = p_sala
       and coalesce(s.dados_jogadores @> jsonb_build_array(jsonb_build_object('id', auth.uid())), false)
  );
$$;
revoke execute on function public.sou_da_sala(text) from public, anon;
grant execute on function public.sou_da_sala(text) to authenticated;

-- 3. Histórico de fotos da partida
create table if not exists public.partida_midias (
  id uuid primary key default gen_random_uuid(),
  sala_id uuid not null references public.sex_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  nickname text,
  carta_id uuid,
  titulo text not null,
  papeis jsonb not null default '[]'::jsonb,
  pontos integer not null default 0,
  caminho text not null, -- caminho no bucket hot-games-img: <sala>/<usuário>/<arquivo>.jpg
  created_at timestamptz not null default now()
);
create index if not exists partida_midias_sala_idx on public.partida_midias (sala_id, created_at desc);

alter table public.partida_midias enable row level security;
-- Só quem está na sala vê as fotos. Gravar, só pela função abaixo
drop policy if exists "Jogadores da sala veem as midias" on public.partida_midias;
create policy "Jogadores da sala veem as midias" on public.partida_midias
  for select to authenticated using (public.sou_da_sala(sala_id::text));

-- 4. Registra a foto do desafio atual. Título e pontos vêm da carta no banco, não do app
create or replace function public.partida_registrar_midia(p_sala uuid, p_caminho text) returns void
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; j jsonb; carta jsonb; respondem jsonb; nick text; eu text := auth.uid()::text;
begin
  s := public.partida_acesso(p_sala);
  j := s.jogo;
  carta := j -> 'escolhida';
  if j ->> 'fase' is distinct from 'respondendo' or carta is null then
    raise exception 'Não há desafio em andamento.';
  end if;
  if not coalesce((carta ->> 'solicitar_camera')::boolean, false) then
    raise exception 'Este desafio não pede foto.';
  end if;
  -- Mesma regra de public.partida_responder: lista vazia = todos menos quem escolheu respondem
  respondem := j -> 'respondem';
  if coalesce(jsonb_array_length(respondem), 0) = 0 then
    select jsonb_agg(e ->> 'id') into respondem
      from jsonb_array_elements(s.dados_jogadores) e where e ->> 'id' <> j ->> 'vez';
  end if;
  if j ->> 'vez' = eu or not coalesce(respondem ? eu, false) or coalesce((j -> 'aceites') ? eu, false) then
    raise exception 'Não há desafio esperando a sua foto.';
  end if;
  if split_part(p_caminho, '/', 1) <> p_sala::text or split_part(p_caminho, '/', 2) <> eu then
    raise exception 'Caminho da foto inválido.';
  end if;

  select e ->> 'nickname' into nick from jsonb_array_elements(s.dados_jogadores) e where e ->> 'id' = eu;
  insert into public.partida_midias (sala_id, user_id, nickname, carta_id, titulo, papeis, pontos, caminho)
  values (p_sala, auth.uid(), nick, nullif(carta ->> 'id', '')::uuid, carta ->> 'titulo',
          coalesce(carta -> 'papeis', '[]'::jsonb), coalesce((carta ->> 'pontos')::int, 0), p_caminho);
end;
$$;
revoke execute on function public.partida_registrar_midia(uuid, text) from public, anon;
grant execute on function public.partida_registrar_midia(uuid, text) to authenticated;

-- 5. Bucket das fotos: privado, até 2 MB, só JPEG
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hot-games-img', 'hot-games-img', false, 2097152, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg'];

-- Envia só na pasta da própria sala e do próprio usuário: <sala>/<usuário>/arquivo
drop policy if exists "Jogador envia foto da partida" on storage.objects;
create policy "Jogador envia foto da partida" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hot-games-img'
    and (storage.foldername(name))[2] = auth.uid()::text
    and public.sou_da_sala((storage.foldername(name))[1])
  );

-- Vê as fotos só quem está na sala
drop policy if exists "Jogadores da sala veem as fotos" on storage.objects;
create policy "Jogadores da sala veem as fotos" on storage.objects
  for select to authenticated
  using (bucket_id = 'hot-games-img' and public.sou_da_sala((storage.foldername(name))[1]));

commit;
