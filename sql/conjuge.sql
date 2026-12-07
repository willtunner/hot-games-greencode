-- Cônjuge: pedido de relacionamento que só vale depois que a outra pessoa aceita.
-- Rodar no SQL Editor do Supabase. Pode rodar mais de uma vez.
begin;

create table if not exists public.relacionamentos (
  id uuid primary key default gen_random_uuid(),
  de uuid not null references public.profiles(id) on delete cascade,   -- quem pediu
  para uuid not null references public.profiles(id) on delete cascade, -- quem precisa aceitar
  tipo text not null check (tipo in ('namoro', 'casamento', 'amizade_colorida')),
  status text not null default 'pendente' check (status in ('pendente', 'aceito')),
  created_at timestamptz not null default now(),
  aceito_em timestamptz,
  check (de <> para)
);

-- Cada pessoa: no máximo um pedido enviado aguardando e um relacionamento aceito
create unique index if not exists relacionamentos_um_pendente on public.relacionamentos (de) where status = 'pendente';
create unique index if not exists relacionamentos_aceito_de on public.relacionamentos (de) where status = 'aceito';
create unique index if not exists relacionamentos_aceito_para on public.relacionamentos (para) where status = 'aceito';

alter table public.relacionamentos enable row level security;
-- Só as duas pessoas veem o pedido/relacionamento. Mudanças só pelas funções abaixo
drop policy if exists "Envolvidos veem o relacionamento" on public.relacionamentos;
create policy "Envolvidos veem o relacionamento" on public.relacionamentos
  for select to authenticated using (auth.uid() in (de, para));

-- Alguém já tem relacionamento aceito?
create or replace function public.tem_conjuge(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.relacionamentos where status = 'aceito' and p_user in (de, para));
$$;

-- Envia o pedido para o e-mail ou nickname informado
create or replace function public.relacionamento_solicitar(p_alvo text, p_tipo text) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); alvo uuid; termo text := lower(btrim(coalesce(p_alvo, '')));
begin
  if eu is null then raise exception 'Faça login para continuar.'; end if;
  if p_tipo not in ('namoro', 'casamento', 'amizade_colorida') then
    raise exception 'Escolha o tipo de relacionamento.';
  end if;
  if termo = '' then raise exception 'Digite o e-mail ou o nickname da pessoa.'; end if;

  select p.id into alvo
    from public.profiles p left join auth.users u on u.id = p.id
   where lower(p.nickname) = termo or lower(u.email) = termo
   limit 1;
  if alvo is null then raise exception 'Nenhum usuário encontrado com esse e-mail ou nickname.'; end if;
  if alvo = eu then raise exception 'Você não pode enviar o pedido para você mesmo(a).'; end if;
  if public.tem_conjuge(eu) then raise exception 'Você já tem um cônjuge. Remova antes de adicionar outro.'; end if;
  if public.tem_conjuge(alvo) then raise exception 'Essa pessoa já tem um cônjuge.'; end if;
  if exists (select 1 from public.relacionamentos where de = alvo and para = eu and status = 'pendente') then
    raise exception 'Essa pessoa já te enviou um pedido. Aceite em Configurações.';
  end if;

  delete from public.relacionamentos where de = eu and status = 'pendente'; -- troca o pedido anterior
  insert into public.relacionamentos (de, para, tipo) values (eu, alvo, p_tipo);
end;
$$;

-- Aceita ou recusa um pedido recebido
create or replace function public.relacionamento_responder(p_id uuid, p_aceitar boolean) returns void
language plpgsql security definer set search_path = public as $$
declare eu uuid := auth.uid(); r public.relacionamentos;
begin
  select * into r from public.relacionamentos where id = p_id for update;
  if r.id is null or r.para is distinct from eu or r.status <> 'pendente' then
    raise exception 'Esse pedido não está mais disponível.';
  end if;
  if not p_aceitar then
    delete from public.relacionamentos where id = p_id;
    return;
  end if;
  if public.tem_conjuge(r.de) or public.tem_conjuge(r.para) then
    raise exception 'Uma das pessoas já tem um cônjuge.';
  end if;
  update public.relacionamentos set status = 'aceito', aceito_em = now() where id = p_id;
  -- Outros pedidos aguardando que envolvem as duas pessoas deixam de valer
  delete from public.relacionamentos
   where status = 'pendente' and id <> p_id
     and (de in (r.de, r.para) or para in (r.de, r.para));
end;
$$;

-- Cancela um pedido enviado ou remove o cônjuge (qualquer um dos dois pode remover)
create or replace function public.relacionamento_remover(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.relacionamentos where id = p_id and auth.uid() in (de, para);
  if not found then raise exception 'Esse relacionamento não está mais disponível.'; end if;
end;
$$;

-- Situação de quem está logado: cônjuge atual, pedido enviado e pedidos recebidos
create or replace function public.relacionamento_meu() returns jsonb
language sql stable security definer set search_path = public as $$
  with pessoa as (
    select id, nome, nickname, genero, avatar_url from public.profiles
  ), meus as (
    select r.*, case when r.de = auth.uid() then r.para else r.de end as outro_id
      from public.relacionamentos r where auth.uid() in (r.de, r.para)
  )
  select jsonb_build_object(
    'atual', (select jsonb_build_object('id', m.id, 'tipo', m.tipo, 'outro', to_jsonb(p))
                from meus m join pessoa p on p.id = m.outro_id where m.status = 'aceito' limit 1),
    'enviado', (select jsonb_build_object('id', m.id, 'tipo', m.tipo, 'outro', to_jsonb(p))
                  from meus m join pessoa p on p.id = m.outro_id
                 where m.status = 'pendente' and m.de = auth.uid() limit 1),
    'recebidos', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'tipo', m.tipo, 'outro', to_jsonb(p)) order by m.created_at desc)
                             from meus m join pessoa p on p.id = m.outro_id
                            where m.status = 'pendente' and m.para = auth.uid()), '[]'::jsonb)
  );
$$;

revoke execute on function public.tem_conjuge(uuid) from public, anon;
revoke execute on function public.relacionamento_solicitar(text, text) from public, anon;
revoke execute on function public.relacionamento_responder(uuid, boolean) from public, anon;
revoke execute on function public.relacionamento_remover(uuid) from public, anon;
revoke execute on function public.relacionamento_meu() from public, anon;
grant execute on function public.tem_conjuge(uuid) to authenticated;
grant execute on function public.relacionamento_solicitar(text, text) to authenticated;
grant execute on function public.relacionamento_responder(uuid, boolean) to authenticated;
grant execute on function public.relacionamento_remover(uuid) to authenticated;
grant execute on function public.relacionamento_meu() to authenticated;

commit;
