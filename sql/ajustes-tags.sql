-- Rodar no Supabase: SQL Editor > New query
alter table public.hot_games
  add column if not exists formato text not null default 'casal'
  check (formato in ('casal', 'trisal', 'casais'));

-- Quem é cada tag: ["homem","mulher","mulher"] = P1 Ele, P2 Ela, P3 Ela
alter table public.hot_games
  add column if not exists papeis jsonb not null default '[]'::jsonb;
