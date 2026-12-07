-- Papel do usuário: 'user' (padrão) ou 'admin'
-- Rodar no SQL Editor do Supabase. Pode rodar mais de uma vez.
begin;

alter table public.profiles
  add column if not exists role text not null default 'user';

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('user', 'admin'));

-- O próprio usuário não pode se tornar admin pelo app.
-- Só muda pelo SQL Editor / painel do Supabase (lá não há usuário logado do app).
create or replace function public.proteger_role() returns trigger
language plpgsql as $$
begin
  if coalesce(auth.role(), '') in ('authenticated', 'anon') then
    if tg_op = 'INSERT' and new.role <> 'user' then
      raise exception 'Não é permitido definir o papel do usuário.';
    end if;
    if tg_op = 'UPDATE' and new.role is distinct from old.role then
      raise exception 'Não é permitido alterar o papel do usuário.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_role on public.profiles;
create trigger proteger_role
  before insert or update on public.profiles
  for each row execute function public.proteger_role();

commit;

-- Para tornar alguém admin (troque o e-mail):
-- update public.profiles set role = 'admin'
--  where id = (select id from auth.users where email = 'seu@email.com');

-- Para conferir quem é admin:
-- select p.id, p.nickname, u.email, p.role
--   from public.profiles p join auth.users u on u.id = p.id
--  where p.role = 'admin';
