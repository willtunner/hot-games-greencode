-- Brinquedos e lugares: cadastro (admin), o que cada usuário tem em casa (Configurações)
-- e o que cada jogo usa. O sorteio das cartas passa a se adaptar ao que a sala tem.
-- Rodar no SQL Editor do Supabase DEPOIS dos outros scripts. Pode rodar mais de uma vez.
begin;

-- Quem é admin (role = 'admin' em profiles, ver admin-role.sql)
create or replace function public.eh_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;
grant execute on function public.eh_admin() to authenticated;

-- 1. Cadastro de brinquedos e lugares
create table if not exists public.itens_jogo (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('brinquedo', 'lugar')),
  nome text not null,
  icone text,      -- ícone que já vem no app (ex.: 'algema')
  icone_url text,  -- ou imagem enviada pelo admin
  ordem int not null default 0,
  created_at timestamptz not null default now(),
  unique (tipo, nome)
);

alter table public.itens_jogo enable row level security;
drop policy if exists "Todos veem brinquedos e lugares" on public.itens_jogo;
create policy "Todos veem brinquedos e lugares" on public.itens_jogo
  for select to authenticated using (true);
drop policy if exists "Admin cadastra brinquedos e lugares" on public.itens_jogo;
create policy "Admin cadastra brinquedos e lugares" on public.itens_jogo
  for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

-- Itens que já vêm com o app (não duplica se rodar de novo)
insert into public.itens_jogo (tipo, nome, icone, ordem) values
  ('brinquedo', 'Algema', 'algema', 1),
  ('brinquedo', 'Anel', 'anel', 2),
  ('brinquedo', 'Capa peniana', 'capa-peniana', 3),
  ('brinquedo', 'Chicote', 'chicote', 4),
  ('brinquedo', 'Cubos de gelo', 'cubos-de-gelo', 5),
  ('brinquedo', 'Dildo', 'dildo', 6),
  ('brinquedo', 'Dildo duplo', 'dildo-duplo', 7),
  ('brinquedo', 'Lubrificante', 'lubrificante', 8),
  ('brinquedo', 'Mordaça', 'mandibula', 9),
  ('brinquedo', 'Máscara', 'mascarar', 10),
  ('brinquedo', 'Miçangas anais', 'micangas', 11),
  ('brinquedo', 'Ovo vibratório', 'ovo', 12),
  ('brinquedo', 'Pena', 'pena', 13),
  ('brinquedo', 'Plug anal', 'plug-anal', 14),
  ('brinquedo', 'Roupa de baixo', 'roupa-de-baixo', 15),
  ('brinquedo', 'Velas', 'velas', 16),
  ('brinquedo', 'Venda', 'venda', 17),
  ('brinquedo', 'Vibrador', 'vibrador', 18),
  ('brinquedo', 'Vibrador de casal', 'vibrador2', 19),
  ('lugar', 'Cama', 'cama', 1),
  ('lugar', 'Sofá', 'sofa', 2),
  ('lugar', 'Mesa', 'mesa', 3),
  ('lugar', 'Mesa com cadeiras', 'cadeira-mesa', 4),
  ('lugar', 'Cadeira', 'cadeira-de-madeira', 5),
  ('lugar', 'Colchão', 'colchao-de-ar', 6),
  ('lugar', 'Carro', 'lava-jato', 7)
on conflict (tipo, nome) do nothing;

-- 2. O que cada usuário tem em casa
create table if not exists public.usuario_itens (
  user_id uuid not null references public.profiles(id) on delete cascade,
  item_id uuid not null references public.itens_jogo(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

alter table public.usuario_itens enable row level security;
drop policy if exists "Cada um ve os seus itens" on public.usuario_itens;
create policy "Cada um ve os seus itens" on public.usuario_itens
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Cada um marca os seus itens" on public.usuario_itens;
create policy "Cada um marca os seus itens" on public.usuario_itens
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "Cada um desmarca os seus itens" on public.usuario_itens;
create policy "Cada um desmarca os seus itens" on public.usuario_itens
  for delete to authenticated using (user_id = auth.uid());

-- 3. Itens que cada jogo usa (opcional: vazio = jogo sem itens)
alter table public.hot_games add column if not exists itens_ids uuid[] not null default '{}';

-- Ao apagar um brinquedo/lugar, tira ele dos jogos
create or replace function public.itens_jogo_ao_apagar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.hot_games set itens_ids = array_remove(itens_ids, old.id) where old.id = any (itens_ids);
  return old;
end;
$$;
drop trigger if exists itens_jogo_ao_apagar on public.itens_jogo;
create trigger itens_jogo_ao_apagar after delete on public.itens_jogo
  for each row execute function public.itens_jogo_ao_apagar();

-- 4. Sorteio das cartas se adaptando aos itens da sala
-- Regras:
--  * Itens da sala = tudo que qualquer jogador marcou em Configurações.
--  * Se ninguém marcou nada, nada muda (todas as cartas valem).
--  * Se alguém marcou, cartas que pedem um item que ninguém tem ficam de fora.
--    Cartas sem itens continuam valendo (o jogo mistura as duas).
--  * Preferência: a primeira opção é uma carta que usa itens da sala, quando existir;
--    as outras são sorteadas entre todas as que valem. A ordem na tela é embaralhada.
--  * Opções por vez: 2 (trisal: todas), como pedido antes.
create or replace function public.partida_proximo(p_jogo jsonb, p_jogadores jsonb, p_formato text, p_inicio int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n int := jsonb_array_length(p_jogadores); k int; i int; vez text; cartas jsonb;
        quantas int := case when p_formato = 'trisal' then null else 2 end;
        disponiveis uuid[];
begin
  select coalesce(array_agg(distinct ui.item_id), '{}') into disponiveis
    from public.usuario_itens ui
   where ui.user_id::text in (select e ->> 'id' from jsonb_array_elements(p_jogadores) e);

  for k in 0 .. n - 1 loop
    i := (p_inicio + k) % n;
    vez := p_jogadores -> i ->> 'id';

    with eleg as (
      select h,
             (cardinality(h.itens_ids) > 0 and h.itens_ids <@ disponiveis) as usa_itens_da_sala,
             random() as sorte
        from public.hot_games h
       where public.carta_serve(h, p_jogadores, p_formato, p_jogadores -> ((i + 1) % n))
         and not (p_jogo -> 'usadas') ? h.id::text
         -- ninguém escolhe carta que dá pontos só para si
         and (jsonb_array_length(h.pontuam) = 0
              or exists (select 1 from unnest(public.carta_pontuadores(to_jsonb(h), p_jogadores)) q where q <> vez))
         -- itens: se a sala marcou algum, a carta só vale se a sala tiver tudo que ela pede
         and (cardinality(disponiveis) = 0 or cardinality(h.itens_ids) = 0 or h.itens_ids <@ disponiveis)
    ), primeira as (
      select h, sorte from eleg order by usa_itens_da_sala desc, sorte limit 1
    ), resto as (
      select e.h, e.sorte from eleg e
       where (e.h).id <> (select (p.h).id from primeira p)
       order by e.sorte
       limit case when quantas is null then null else greatest(quantas - 1, 0) end
    )
    select jsonb_agg(to_jsonb(t.h) order by random()) into cartas
      from (select h from primeira union all select h from resto) t;

    if cartas is not null then
      return p_jogo || jsonb_build_object('vez', vez, 'fase', 'escolhendo', 'opcoes', cartas, 'escolhida', null,
               'aceites', '[]'::jsonb, 'respondem', '[]'::jsonb, 'pontuam', '[]'::jsonb, 'envolvidos', '[]'::jsonb);
    end if;
  end loop;
  return p_jogo || jsonb_build_object('vez', p_jogadores -> (p_inicio % n) ->> 'id', 'fase', 'fim', 'opcoes', '[]'::jsonb,
           'escolhida', null, 'aceites', '[]'::jsonb, 'respondem', '[]'::jsonb, 'pontuam', '[]'::jsonb, 'envolvidos', '[]'::jsonb);
end;
$$;

commit;
