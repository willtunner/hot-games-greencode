-- =====================================================================================
-- TESTES do sistema de localização
--   (localizacao-desafios.sql, duas-opcoes.sql, interacao-local-distancia.sql e desafios-por-alvo.sql)
-- ATENÇÃO: NÃO RODE NO SUPABASE. Este arquivo APAGA e recria o schema public num Postgres de teste.
--   Para conferir no Supabase, use sql/verificar-localizacao.sql (só lê, não altera nada).
--   A linha \set abaixo é de propósito: no SQL Editor do Supabase ela dá erro de sintaxe ANTES de rodar
--   qualquer comando, então o banco não é alterado.
-- Uso (Postgres local vazio, na pasta sql/): psql -f testes-localizacao.sql
--   1) tabelas mínimas e funções antigas  2) roda os 3 scripts  3) migração do 'hibrido'
--   4) 14 cenários + pontos/respondem/envolvidos  5) exemplos obrigatórios local/distância.
--   Colunas "violacoes"/"violacao" devem ficar 0/vazias; "esperado" deve ser igual a "obtido".
-- =====================================================================================
\set ON_ERROR_STOP 1
do $$ begin
  if exists (select 1 from pg_namespace where nspname in ('storage', 'supabase_functions', 'realtime')) then
    raise exception 'Este é um banco Supabase: os testes NÃO podem rodar aqui.';
  end if;
end $$;
drop schema if exists public cascade; create schema public;
drop schema if exists auth cascade; create schema auth;
do $$ begin create role anon; exception when others then null; end $$;
do $$ begin create role authenticated; exception when others then null; end $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true),'')::uuid $$;
create table public.profiles(id uuid primary key, nome text, nickname text, idade int, genero text, orientacao text, avatar_url text);
create table public.hot_games(id uuid primary key default gen_random_uuid(), titulo text, descricao text, formato text default 'casal',
  papeis jsonb default '[]', pontuam jsonb default '[]', pontos int default 10, indicado text, itens_ids uuid[] default '{}');
create table public.sex_rooms(id uuid primary key default gen_random_uuid(), tipo text, criador_id uuid, dados_jogadores jsonb,
  jogo jsonb, vencedor int, iniciada_em timestamptz, excluida_em timestamptz, deleted boolean default false);
create table public.salas_saidas(sala_id text, user_id uuid);
create table public.usuario_itens(user_id uuid, item_id uuid);
create table public.partida_midias(id serial, sala_id uuid, user_id uuid, nickname text, carta_id uuid, titulo text, papeis jsonb, pontos int, caminho text);
create function public.carta_permitida(i text, g text, o text) returns boolean language sql as $$ select i is null or i = 'ambos' or i = g $$;
create or replace function public.vagas_sala(p_tipo text) returns int language sql immutable as $$
  select case p_tipo when 'trisal' then 3 when 'casais' then 4 else 2 end;
$$;
create or replace function public.exigir_adulto(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = p_id and idade >= 18) then
    raise exception 'O jogo é só para maiores de 18 anos. Confira a idade no perfil.';
  end if;
end;
$$;
create or replace function public.partida_acesso(p_sala uuid) returns public.sex_rooms
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; j jsonb;
begin
  select * into s from public.sex_rooms where id = p_sala for update;
  if s.id is null or s.excluida_em is not null or coalesce(s.deleted, false)
     or not coalesce(s.dados_jogadores @> jsonb_build_array(jsonb_build_object('id', auth.uid())), false)
     or exists (select 1 from public.salas_saidas where sala_id = p_sala::text and user_id = auth.uid()) then
    raise exception 'Sala indisponível.';
  end if;
  if exists (select 1 from public.salas_saidas x, jsonb_array_elements(s.dados_jogadores) e
             where x.sala_id = p_sala::text and x.user_id::text = e ->> 'id') then
    raise exception 'Alguém saiu da sala. Crie uma nova partida.';
  end if;
  for j in select * from jsonb_array_elements(s.dados_jogadores) loop
    perform public.exigir_adulto((j ->> 'id')::uuid);
  end loop;
  return s;
end;
$$;
create or replace function public.formato_sala(p_tipo text) returns text language sql immutable as $$
  select case when p_tipo in ('trisal', 'casais') then p_tipo else 'casal' end;
$$;
create or replace function public.carta_pessoas(p_papeis jsonb, p_jogadores jsonb)
returns text[] language plpgsql immutable as $$
declare pessoas text[] := array[null, null, null, null]::text[]; usados text[] := '{}'; i int; papel text; achado text;
begin
  for i in 1 .. 4 loop
    if coalesce(jsonb_array_length(p_papeis), 0) = 0 then
      pessoas[i] := p_jogadores -> (i - 1) ->> 'id';
    else
      papel := p_papeis ->> (i - 1);
      select e ->> 'id' into achado from jsonb_array_elements(p_jogadores) with ordinality t(e, n)
       where lower(e ->> 'genero') = papel and not (e ->> 'id') = any (usados) order by n limit 1;
      if achado is not null then
        pessoas[i] := achado;
        usados := usados || achado;
      end if;
    end if;
  end loop;
  return pessoas;
end;
$$;
\ir localizacao-desafios.sql
\ir duas-opcoes.sql
-- jogadores
insert into profiles values
 ('00000000-0000-0000-0000-0000000000a1','H1','H1',30,'homem','hetero',null),
 ('00000000-0000-0000-0000-0000000000b1','M1','M1',30,'mulher','hetero',null),
 ('00000000-0000-0000-0000-0000000000a2','H2','H2',30,'homem','hetero',null),
 ('00000000-0000-0000-0000-0000000000b2','M2','M2',30,'mulher','bi',null);
-- cartas
insert into hot_games(titulo,descricao,formato,papeis,pontuam,pontos,tipo_interacao,indicado) values
 ('C1 local','[P1] beija [P2]','casal','[]','[1,2]',10,'local',null),
 ('C2 dist','[P1] manda foto para [P2]','casal','[]','[1,2]',10,'distancia',null),
 ('C4 nulo','[P1] abraça [P2]','casal','[]','[1,2]',10,null,null),
 ('CG local','[P1] massagem em [P2]','casal','["homem","mulher"]','[1,2]',10,'local',null),
 ('CI homem','[P1] desafio para homem [P2]','casal','[]','[1,2]',10,'distancia','homem'),
 ('CI mulher','[P1] desafio para mulher [P2]','casal','[]','[1,2]',10,'distancia','mulher'),
 ('CI ambos','[P1] desafio para ambos [P2]','casal','[]','[1,2]',10,'distancia','ambos'),
 ('T1 local','[P1] [P2] [P3] juntos','trisal','["homem","mulher","mulher"]','[1,2,3]',20,'local',null),
 ('T2 dist','[P1] [P2] [P3] video','trisal','["homem","mulher","mulher"]','[1,2,3]',20,'distancia',null),
 ('T3 local2','[P1] beija [P2]','trisal','["homem","mulher","mulher"]','[1,2]',20,'local',null),
 ('K1 local','[P1] [P2] [P3] [P4] juntos','casais','["homem","mulher","homem","mulher"]','[1,2,3,4]',30,'local',null),
 ('K2 dist','[P1] [P2] [P3] [P4] chamada','casais','["homem","mulher","homem","mulher"]','[1,2,3,4]',30,'distancia',null),
 ('K3 local2','[P1] desafia [P3]','casais','["homem","mulher","homem","mulher"]','[1,3]',30,'local',null);

-- Desafio antigo classificado como 'hibrido' (simula o banco antes de interacao-local-distancia.sql)
alter table hot_games drop constraint hot_games_tipo_interacao_check;
insert into hot_games(titulo,descricao,formato,papeis,pontuam,pontos,tipo_interacao,indicado) values
 ('C3 hib','[P1] liga para [P2]','casal','[]','[2]',10,'hibrido',null);

-- jogador em jsonb
create or replace function t_j(variadic nomes text[]) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('id',p.id,'nickname',p.nickname,'genero',p.genero,'orientacao',p.orientacao) order by o)
    from unnest(nomes) with ordinality u(n,o) join profiles p on p.nickname=u.n $$;
create or replace function t_id(n text) returns text language sql as $$ select id::text from profiles where nickname=n $$;
create or replace function t_nome(i text) returns text language sql as $$ select nickname from profiles where id::text=i $$;

-- verificador independente: nenhuma opção junta pessoas de locais diferentes numa carta local, gênero e pares
create or replace function t_violacao(c jsonb, cfg jsonb, jog jsonb, fmt text) returns text language plpgsql as $$
declare el text[] := array(select x from jsonb_array_elements_text(c->'elenco') with ordinality t(x,o) order by o);
        usadas int[] := carta_tags_usadas(c); u int;  l text; g text;
begin
  if el is null or cardinality(el) = 0 then return 'sem elenco'; end if;
  if coalesce(c->>'tipo_interacao','local')='local' and cfg ? 'locais' then
    if (select count(distinct cfg->'locais'->>el[q]) from unnest(usadas) q) > 1 then return 'LOCAL EM LUGARES DIFERENTES'; end if;
  end if;
  for u in 1..cardinality(el) loop
    if jsonb_array_length(c->'papeis')>=u and (c->>'formato'<>'casal' or u = any(usadas)) then
      select e->>'genero' into g from jsonb_array_elements(jog) e where e->>'id'=el[u];
      if g <> c->'papeis'->>(u-1) then return 'GENERO'; end if;
    end if;
  end loop;
  if fmt='casais' and c->>'formato'='casal' and not exists (select 1 from jsonb_array_elements(cfg->'pares') p where p ? el[1] and p ? el[2]) then
    return 'PAR NAO DEFINIDO'; end if;
  if not formato_cabe(c->>'formato', fmt) then return 'FORMATO'; end if;
  return null;
end $$;

-- sorteia N vezes para cada jogador da vez e devolve: carta -> combinações de elenco vistas, e violações
create or replace function t_sorteio(fmt text, jog jsonb, cfg jsonb, vezes int default 150)
returns table(carta text, elencos text, violacoes int) language plpgsql as $$
declare r int; i int; j jsonb; o jsonb;
begin
  create temp table if not exists t_vistos(carta text, el text, viol text); truncate t_vistos;
  for r in 1..vezes loop
    for i in 0..jsonb_array_length(jog)-1 loop
      j := partida_proximo(jsonb_build_object('usadas','[]'::jsonb,'config',cfg), jog, fmt, i);
      for o in select * from jsonb_array_elements(j->'opcoes') loop
        insert into t_vistos values (o->>'titulo',
          (select string_agg(t_nome(x), '+' order by ord) from jsonb_array_elements_text(o->'elenco') with ordinality z(x,ord)),
          t_violacao(o, cfg, jog, fmt));
      end loop;
    end loop;
  end loop;
  return query select v.carta, string_agg(distinct v.el, ' | '), count(v.viol)::int from t_vistos v group by v.carta order by v.carta;
end $$;

create or replace function t_cfg(locais jsonb, pares jsonb default null) returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('locais',(select jsonb_object_agg(t_id(k), v) from jsonb_each(locais) x(k,v)),
     'pares',(select jsonb_agg((select jsonb_agg(t_id(n)) from jsonb_array_elements_text(p) n)) from jsonb_array_elements(pares) p))) $$;
\ir interacao-local-distancia.sql
\ir desafios-por-alvo.sql
\pset footer off
\echo '== Migração: hibrido -> distancia, nulo -> local (revisar)'
select titulo, tipo_interacao, interacao_revisar from hot_games where titulo in ('C3 hib','C4 nulo','C1 local','C2 dist') order by titulo;
\set ON_ERROR_STOP 0
\echo '== Gravar hibrido agora (deve falhar)'
insert into hot_games(titulo,descricao,tipo_interacao) values ('X','x','hibrido');
\echo '== Gravar sem valor (deve falhar: NOT NULL)'
insert into hot_games(titulo,descricao,tipo_interacao) values ('X','x',null);
\echo '== Carta nova sem informar o tipo recebe local'
insert into hot_games(titulo,descricao) values ('Y','y') returning titulo, tipo_interacao;
delete from hot_games where titulo='Y';
\pset footer off
\echo '== 1. Casal no mesmo local'
select * from t_sorteio('casal', t_j('H1','M1'), t_cfg('{"H1":1,"M1":1}'));
\echo '== 2. Casal em locais diferentes'
select * from t_sorteio('casal', t_j('H1','M1'), t_cfg('{"H1":1,"M1":2}'));
\echo '== 3. Trisal todos juntos'
select * from t_sorteio('trisal', t_j('H1','M1','M2'), t_cfg('{"H1":1,"M1":1,"M2":1}'), 60);
\echo '== 4. Trisal: H1+M1 juntos, M2 separada'
select * from t_sorteio('trisal', t_j('H1','M1','M2'), t_cfg('{"H1":1,"M1":1,"M2":2}'), 60);
\echo '== 5. Trisal todos separados'
select * from t_sorteio('trisal', t_j('H1','M1','M2'), t_cfg('{"H1":1,"M1":2,"M2":3}'), 60);
\echo '== 6. Casais: os dois casais juntos'
select * from t_sorteio('casais', t_j('H1','M1','H2','M2'), t_cfg('{"H1":1,"M1":1,"H2":1,"M2":1}','[["H1","M1"],["H2","M2"]]'), 60);
\echo '== 7. Casais: cada casal na sua casa'
select * from t_sorteio('casais', t_j('H1','M1','H2','M2'), t_cfg('{"H1":1,"M1":1,"H2":2,"M2":2}','[["H1","M1"],["H2","M2"]]'), 60);
\echo '== 8. Casais: os quatro em locais diferentes'
select * from t_sorteio('casais', t_j('H1','M1','H2','M2'), t_cfg('{"H1":1,"M1":2,"H2":3,"M2":4}','[["H1","M1"],["H2","M2"]]'), 60);
\echo '== 9. Casais: casais separados (H1+M2 no local 1, M1+H2 no local 2)'
select * from t_sorteio('casais', t_j('H1','M1','H2','M2'), t_cfg('{"H1":1,"M2":1,"M1":2,"H2":2}','[["H1","M1"],["H2","M2"]]'), 60);
\echo '== 10. Trisal: H1 longe escolhendo (M1+M2 juntas) - só a vez de H1'
select o->>'titulo' carta, (select string_agg(t_nome(x),'+') from jsonb_array_elements_text(o->'elenco') x) elenco,
       t_violacao(o, t_cfg('{"H1":2,"M1":1,"M2":1}'), t_j('H1','M1','M2'), 'trisal') violacao
  from generate_series(1,80) g,
       jsonb_array_elements(partida_proximo(jsonb_build_object('g',g,'usadas','[]'::jsonb,'config',t_cfg('{"H1":2,"M1":1,"M2":1}')), t_j('H1','M1','M2'), 'trisal', 0)->'opcoes') o
 group by 1,2,3 order by 1,2;
\echo '== 11. Trisal: H1 escolhendo junto com M1, M2 longe - só a vez de H1'
select o->>'titulo' carta, (select string_agg(t_nome(x),'+') from jsonb_array_elements_text(o->'elenco') x) elenco,
       t_violacao(o, t_cfg('{"H1":1,"M1":1,"M2":2}'), t_j('H1','M1','M2'), 'trisal') violacao
  from generate_series(1,80) g,
       jsonb_array_elements(partida_proximo(jsonb_build_object('g',g,'usadas','[]'::jsonb,'config',t_cfg('{"H1":1,"M1":1,"M2":2}')), t_j('H1','M1','M2'), 'trisal', 0)->'opcoes') o
 group by 1,2,3 order by 1,2;
\echo '== 12. Indicado: casal hetero à distância, vez de H1 (alvo M1) e vez de M1 (alvo H1)'
select 'vez H1' vez, o->>'titulo' carta from generate_series(1,150) g,
  jsonb_array_elements(partida_proximo(jsonb_build_object('g',g,'usadas','[]'::jsonb,'config',t_cfg('{"H1":1,"M1":2}')), t_j('H1','M1'), 'casal', 0)->'opcoes') o
 where o->>'titulo' like 'CI%' group by 1,2
union all
select 'vez M1', o->>'titulo' from generate_series(1,150) g,
  jsonb_array_elements(partida_proximo(jsonb_build_object('g',g,'usadas','[]'::jsonb,'config',t_cfg('{"H1":1,"M1":2}')), t_j('H1','M1'), 'casal', 1)->'opcoes') o
 where o->>'titulo' like 'CI%' group by 1,2 order by 1,2;
\echo '== 13. Cartas de 2 pessoas numa partida de 4 (casais juntos): elencos de C1 e K3'
select carta, elencos, violacoes from t_sorteio('casais', t_j('H1','M1','H2','M2'), t_cfg('{"H1":1,"M1":1,"H2":1,"M2":1}','[["H1","M1"],["H2","M2"]]'), 80)
 where carta in ('C1 local','CG local','K3 local2');
\set ON_ERROR_STOP 0
\pset footer off
-- sala casais criada por H1
insert into sex_rooms(id,tipo,criador_id,dados_jogadores,vencedor)
 values ('11111111-1111-1111-1111-111111111111','casais',t_id('H1')::uuid,t_j('H1','M1','H2','M2'),0);
\echo '== Início sem organização (deve falhar)'
update sex_rooms set iniciada_em=now() where id='11111111-1111-1111-1111-111111111111';
\echo '== Não-criador tentando organizar (deve falhar)'
select set_config('t.uid', t_id('M1'), false);
select partida_configurar('11111111-1111-1111-1111-111111111111', t_cfg('{"H1":1,"M1":1,"H2":2,"M2":2}')->'locais', null);
\echo '== Criador organiza só locais em Casais, sem pares (salva, mas incompleta)'
select set_config('t.uid', t_id('H1'), false);
select partida_configurar('11111111-1111-1111-1111-111111111111', t_cfg('{"H1":1,"M1":1,"H2":2,"M2":2}')->'locais', null)->'organizada' organizada;
update sex_rooms set iniciada_em=now() where id='11111111-1111-1111-1111-111111111111';
\echo '== Criador define os pares (completa) e começa'
select partida_configurar('11111111-1111-1111-1111-111111111111', t_cfg('{"H1":1,"M1":1,"H2":2,"M2":2}')->'locais',
       t_cfg('{}','[["H1","M1"],["H2","M2"]]')->'pares')->'organizada' organizada;
update sex_rooms set iniciada_em=now() where id='11111111-1111-1111-1111-111111111111';
select iniciada_em is not null iniciada from sex_rooms where id='11111111-1111-1111-1111-111111111111';
\echo '== Depois de começar, não muda mais (deve falhar)'
select partida_configurar('11111111-1111-1111-1111-111111111111', t_cfg('{"H1":1,"M1":1,"H2":1,"M2":1}')->'locais', null);

\echo '== Estado inicial: config guardada no jogo e opções compatíveis'
select (partida_estado('11111111-1111-1111-1111-111111111111')) ? 'config' tem_config;
select o->>'titulo' titulo, t_violacao(o, (select jogo->'config' from sex_rooms where id='11111111-1111-1111-1111-111111111111'), t_j('H1','M1','H2','M2'),'casais') violacao
  from sex_rooms s, jsonb_array_elements(s.jogo->'opcoes') o where s.id='11111111-1111-1111-1111-111111111111';

\echo '== 14. Escolher carta incompatível direto pela RPC (K1 local, cada casal em casa) - deve falhar'
update sex_rooms set jogo = jogo || jsonb_build_object('vez', t_id('H1'), 'fase','escolhendo',
   'opcoes', jsonb_build_array(to_jsonb(h) || jsonb_build_object('elenco', jsonb_build_array(t_id('H1'),t_id('M1'),t_id('H2'),t_id('M2')))))
  from hot_games h where h.titulo='K1 local' and sex_rooms.id='11111111-1111-1111-1111-111111111111';
select set_config('t.uid', t_id('H1'), false);
select partida_escolher('11111111-1111-1111-1111-111111111111', (select id::text from hot_games where titulo='K1 local'));
\echo '== 14b. Elenco adulterado: C1 local com H1 + M2 (casa diferente e não é par) - deve falhar'
update sex_rooms set jogo = jogo || jsonb_build_object('vez', t_id('H1'), 'fase','escolhendo','opcoes', jsonb_build_array(to_jsonb(h) || jsonb_build_object('elenco', jsonb_build_array(t_id('H1'),t_id('M2')))))
  from hot_games h where h.titulo='C1 local' and sex_rooms.id='11111111-1111-1111-1111-111111111111';
select partida_escolher('11111111-1111-1111-1111-111111111111', (select id::text from hot_games where titulo='C1 local'));
\echo '== 14c. Carta fora das opções - deve falhar'
select partida_escolher('11111111-1111-1111-1111-111111111111', (select id::text from hot_games where titulo='K2 dist'));

\echo '== Pontos/respondem/envolvidos: H1 escolhe T3 local2 (P1=H2? não: elenco H2+M2+M1, [P1] beija [P2], pontuam 1,2)'
update sex_rooms set jogo = jogo || jsonb_build_object('vez', t_id('H1'), 'fase','escolhendo','pontos','{}'::jsonb,'opcoes', jsonb_build_array(to_jsonb(h) || jsonb_build_object('elenco', jsonb_build_array(t_id('H2'),t_id('M2'),t_id('M1')))))
  from hot_games h where h.titulo='T3 local2' and sex_rooms.id='11111111-1111-1111-1111-111111111111';
select (select string_agg(t_nome(x),',') from jsonb_array_elements_text(j->'respondem') x) respondem,
       (select string_agg(t_nome(x),',') from jsonb_array_elements_text(j->'pontuam') x) pontuam,
       (select string_agg(t_nome(x),',') from jsonb_array_elements_text(j->'envolvidos') x) envolvidos,
       (select string_agg(t_nome(x),',') from jsonb_array_elements_text(j->'escolhida'->'elenco') x) elenco
  from partida_escolher('11111111-1111-1111-1111-111111111111', (select id::text from hot_games where titulo='T3 local2')) j;
\echo '== Mídia registrada guarda o elenco'
insert into partida_midias(sala_id,user_id,carta_id,titulo) select '11111111-1111-1111-1111-111111111111', t_id('H2')::uuid, id, titulo from hot_games where titulo='T3 local2';
select (select string_agg(t_nome(x),',') from jsonb_array_elements_text(elenco) x) elenco_midia from partida_midias;
\echo '== Admin edita a carta em jogo: elenco é mantido'
select (select string_agg(t_nome(x),',') from jsonb_array_elements_text(partida_trocar_carta(jogo, h)->'escolhida'->'elenco') x) elenco_apos_edicao
  from sex_rooms s, hot_games h where s.id='11111111-1111-1111-1111-111111111111' and h.titulo='T3 local2';
\echo '== H1 (quem escolheu) não pode aceitar; H2 aceita, M2 aceita -> pontos para H2 e M2'
select partida_responder('11111111-1111-1111-1111-111111111111', true);
select set_config('t.uid', t_id('H2'), false);
select jsonb_array_length(partida_responder('11111111-1111-1111-1111-111111111111', true)->'aceites') aceites_apos_h2;
select set_config('t.uid', t_id('M2'), false);
select (select string_agg(t_nome(k)||'='||v, ', ') from jsonb_each_text(j->'pontos') x(k,v)) pontos,
       (select string_agg(t_nome(x),',') from jsonb_array_elements_text(j->'ultima'->'elenco') x) ultima_elenco,
       j->>'fase' fase, t_nome(j->>'vez') proxima_vez
  from partida_responder('11111111-1111-1111-1111-111111111111', true) j;
\echo '== Próximas opções continuam compatíveis'
select o->>'titulo' titulo, t_violacao(o, (select jogo->'config' from sex_rooms where id='11111111-1111-1111-1111-111111111111'), t_j('H1','M1','H2','M2'),'casais') violacao
  from sex_rooms s, jsonb_array_elements(s.jogo->'opcoes') o where s.id='11111111-1111-1111-1111-111111111111';

\echo '== Partida antiga (sem config, sem elenco): escolher continua funcionando como antes'
insert into sex_rooms(id,tipo,criador_id,dados_jogadores,vencedor,iniciada_em,jogo)
 select '22222222-2222-2222-2222-222222222222','casal',t_id('H1')::uuid,t_j('H1','M1'),0,now(),
   jsonb_build_object('motor',2,'versao',1,'pontos','{}'::jsonb,'usadas','[]'::jsonb,'vez',t_id('H1'),'fase','escolhendo',
     'opcoes', jsonb_build_array(to_jsonb(h)),'aceites','[]'::jsonb) from hot_games h where titulo='C1 local';
select set_config('t.uid', t_id('H1'), false);
select j->>'fase' fase, (select string_agg(t_nome(x),',') from jsonb_array_elements_text(j->'respondem') x) respondem
  from partida_escolher('22222222-2222-2222-2222-222222222222', (select id::text from hot_games where titulo='C1 local')) j;
\set ON_ERROR_STOP 0
\pset footer off
-- Sala de 3: P1 = H1 e P2 = M1 juntos (Local 1), P3 = M2 em outro lugar (Local 2)
insert into sex_rooms(id,tipo,criador_id,dados_jogadores,vencedor,locais,jogo)
 values ('33333333-3333-3333-3333-333333333333','trisal',t_id('H1')::uuid,t_j('H1','M1','M2'),0,
   t_cfg('{"H1":1,"M1":1,"M2":2}')->'locais',
   jsonb_build_object('motor',2,'versao',1,'pontos','{}'::jsonb,'usadas','[]'::jsonb,'aceites','[]'::jsonb,
     'config', t_cfg('{"H1":1,"M1":1,"M2":2}')));
insert into hot_games(titulo,descricao,formato,papeis,pontuam,pontos,tipo_interacao) values
 ('EX local 2p','[P1] e [P2] juntos','casal','[]','[1,2]',10,'local'),
 ('EX local 3p','[P1] [P2] [P3] juntos','trisal','["homem","mulher","mulher"]','[1,2,3]',20,'local'),
 ('EX dist 2p','[P1] e [P2] por vídeo','casal','[]','[1,2]',10,'distancia');

-- Coloca a carta (com quem faz cada papel) como opção da vez e tenta escolher pela RPC
create or replace function t_tentar(vez text, carta text, variadic pessoas text[]) returns text language plpgsql as $$
declare r text;
begin
  update sex_rooms s set jogo = s.jogo || jsonb_build_object('vez', t_id(vez), 'fase', 'escolhendo',
      'opcoes', jsonb_build_array(to_jsonb(h) || jsonb_build_object('elenco', (select jsonb_agg(t_id(p) order by o) from unnest(pessoas) with ordinality u(p,o)))))
    from hot_games h where h.titulo = carta and s.id = '33333333-3333-3333-3333-333333333333';
  perform set_config('t.uid', t_id(vez), false);
  perform partida_escolher('33333333-3333-3333-3333-333333333333', (select id::text from hot_games where titulo = carta));
  return 'Permitido';
exception when others then
  return 'Bloqueado: ' || sqlerrm;
end $$;

\echo '== Exemplos obrigatórios (P1=H1 e P2=M1 juntos, P3=M2 em outro local)'
select * from (values
 ('P3 na vez, LOCAL com P1 e P2',          'Permitido', t_tentar('M2','EX local 2p','H1','M1')),
 ('P3 na vez, LOCAL com P1 e P3',          'Bloqueado', t_tentar('M2','EX local 2p','H1','M2')),
 ('P3 na vez, LOCAL com P1, P2 e P3',      'Bloqueado', t_tentar('M2','EX local 3p','H1','M1','M2')),
 ('P3 na vez, À DISTÂNCIA com P1 e P2',    'Permitido', t_tentar('M2','EX dist 2p','H1','M1')),
 ('P3 na vez, À DISTÂNCIA com P1 e P3',    'Permitido', t_tentar('M2','EX dist 2p','H1','M2')),
 ('P1 na vez, À DISTÂNCIA com P2 e P3',    'Permitido', t_tentar('H1','EX dist 2p','M1','M2'))
) x(situacao, esperado, obtido);

\echo '== Sorteio no banco (500 vezes, vez de P3): nenhuma carta local junta pessoas de locais diferentes'
select count(*) filter (where t_violacao(o, t_cfg('{"H1":1,"M1":1,"M2":2}'), t_j('H1','M1','M2'), 'trisal') is not null) as violacoes,
       count(*) filter (where o->>'tipo_interacao' = 'local') as locais_sorteadas,
       count(*) filter (where o->>'tipo_interacao' = 'distancia') as distancia_sorteadas
  from generate_series(1,500) g,
       jsonb_array_elements(partida_proximo(jsonb_build_object('g',g,'usadas','[]'::jsonb,'config',t_cfg('{"H1":1,"M1":1,"M2":2}')),
                            t_j('H1','M1','M2'),'trisal',2)->'opcoes') o;
\set ON_ERROR_STOP 0
\pset footer off
\echo '############ DESAFIOS POR ALVO (desafios-por-alvo.sql) ############'
insert into hot_games(titulo,descricao,formato,papeis,pontuam,pontos,tipo_interacao,indicado) values
 ('IH local','[P1] dança para [P2]','casal','[]','[1]',10,'local','homem'),
 ('IH dist','[P1] manda vídeo para [P2]','casal','[]','[1]',10,'distancia','homem'),
 ('IM local','[P1] dança para [P2]','casal','[]','[1]',10,'local','mulher'),
 ('IM dist','[P1] manda foto para [P2]','casal','[]','[1]',10,'distancia','mulher'),
 ('IM solo local','[P1] se toca','casal','[]','[1]',10,'local','mulher');
update hot_games set indicado = 'ambos' where titulo in ('C1 local','C2 dist','CG local','C4 nulo');

-- Opções sorteadas para quem está na vez: carta, para quem, quem faz cada papel, violação de local
create or replace function t_alvos(fmt text, jog jsonb, cfg jsonb, vez text, vezes int default 120)
returns table(carta text, indicado text, alvo text, elencos text, violacoes int) language plpgsql as $$
declare g int; o jsonb; i int;
begin
  select t.o - 1 into i from jsonb_array_elements(jog) with ordinality t(e, o) where e->>'id' = t_id(vez);
  create temp table if not exists t_av(carta text, ind text, alvo text, el text, viol text); truncate t_av;
  for g in 1..vezes loop
    for o in select * from jsonb_array_elements(partida_proximo(jsonb_build_object('g',g,'usadas','[]'::jsonb,'config',cfg), jog, fmt, i)->'opcoes') loop
      insert into t_av values (o->>'titulo', coalesce(o->>'indicado','ambos'),
        (o->'alvo'->>'tipo') || ': ' || (select string_agg(t_nome(x), '+') from jsonb_array_elements_text(o->'alvo'->'ids') x),
        (select string_agg(t_nome(x), '+' order by ord) from jsonb_array_elements_text(o->'elenco') with ordinality z(x,ord)),
        t_violacao(o, cfg, jog, fmt));
    end loop;
  end loop;
  return query select a.carta, a.ind, a.alvo, string_agg(distinct a.el, ' | '), count(a.viol)::int
                 from t_av a group by a.carta, a.ind, a.alvo order by a.alvo, a.carta;
end $$;

\echo '== A. Casal (H1 e M1) JUNTOS, vez de M1: só cartas para o homem (H1) ou para o casal; local e distância'
select * from t_alvos('casal', t_j('H1','M1'), t_cfg('{"H1":1,"M1":1}'), 'M1');
\echo '== B. Casal SEPARADOS, vez de M1: só para o homem ou casal, e só à distância'
select * from t_alvos('casal', t_j('H1','M1'), t_cfg('{"H1":1,"M1":2}'), 'M1');
\echo '== B2. Casal JUNTOS, vez de H1: só para a mulher (M1) ou casal'
select * from t_alvos('casal', t_j('H1','M1'), t_cfg('{"H1":1,"M1":1}'), 'H1');
\echo '== C. Trio: H1 (William) e M1 (Rachel) juntos, M2 (Ana) longe. Vez da Ana: William, Rachel, casal William+Rachel'
select * from t_alvos('trisal', t_j('H1','M1','M2'), t_cfg('{"H1":1,"M1":1,"M2":2}'), 'M2');
\echo '== C2. Mesmo Trio, vez do William: só para a Ana (mulher)'
select * from t_alvos('trisal', t_j('H1','M1','M2'), t_cfg('{"H1":1,"M1":1,"M2":2}'), 'H1');
\echo '== C3. Mesmo Trio, vez da Rachel: só para a Ana (mulher)'
select * from t_alvos('trisal', t_j('H1','M1','M2'), t_cfg('{"H1":1,"M1":1,"M2":2}'), 'M1');
\echo '== C4. Trio todos juntos, vez do William: Rachel, Ana ou as duas como casal; Trisal local'
select * from t_alvos('trisal', t_j('H1','M1','M2'), t_cfg('{"H1":1,"M1":1,"M2":1}'), 'H1', 80);
\echo '== D. Casais (H1+M1 numa casa, H2+M2 noutra), vez de H2 (Pedro): William, Raquel ou o casal deles'
select * from t_alvos('casais', t_j('H1','M1','H2','M2'), t_cfg('{"H1":1,"M1":1,"H2":2,"M2":2}','[["H1","M1"],["H2","M2"]]'), 'H2', 80);
\echo '== D2. Casais todos juntos, vez de H2'
select * from t_alvos('casais', t_j('H1','M1','H2','M2'), t_cfg('{"H1":1,"M1":1,"H2":1,"M2":1}','[["H1","M1"],["H2","M2"]]'), 'H2', 80);

\echo '== E. Sempre 2 opções: uma para pessoa e outra para casal/grupo (vez da Ana no Trio C)'
select count(*) filter (where tipos = 'casal,pessoa' or tipos = 'grupo,pessoa') as uma_de_cada, count(*) as sorteios
  from (select (select string_agg(o->'alvo'->>'tipo', ',' order by o->'alvo'->>'tipo') from jsonb_array_elements(
          partida_proximo(jsonb_build_object('g',g,'usadas','[]'::jsonb,'config',t_cfg('{"H1":1,"M1":1,"M2":2}')), t_j('H1','M1','M2'),'trisal',2)->'opcoes') o) tipos
          from generate_series(1,100) g) x;

-- Sala do Trio C para escolher pela RPC
insert into sex_rooms(id,tipo,criador_id,dados_jogadores,vencedor,locais,jogo)
 values ('44444444-4444-4444-4444-444444444444','trisal',t_id('H1')::uuid,t_j('H1','M1','M2'),0,
   t_cfg('{"H1":1,"M1":1,"M2":2}')->'locais',
   jsonb_build_object('motor',2,'versao',1,'pontos','{}'::jsonb,'usadas','[]'::jsonb,'aceites','[]'::jsonb,
     'config', t_cfg('{"H1":1,"M1":1,"M2":2}')));
create or replace function t_escolher(vez text, carta text, p_tipo text, alvo text[], elenco text[]) returns text language plpgsql as $$
declare j jsonb;
begin
  update sex_rooms s set jogo = s.jogo || jsonb_build_object('vez', t_id(vez), 'fase', 'escolhendo', 'pontos', '{}'::jsonb,
      'opcoes', jsonb_build_array(to_jsonb(h) || jsonb_build_object(
         'elenco', (select jsonb_agg(t_id(p) order by o) from unnest(elenco) with ordinality u(p,o)),
         'alvo', jsonb_build_object('tipo', p_tipo, 'ids', (select jsonb_agg(t_id(p)) from unnest(alvo) p)))))
    from hot_games h where h.titulo = carta and s.id = '44444444-4444-4444-4444-444444444444';
  perform set_config('t.uid', t_id(vez), false);
  j := partida_escolher('44444444-4444-4444-4444-444444444444', (select id::text from hot_games where titulo = carta));
  return 'respondem: ' || coalesce((select string_agg(t_nome(x), ',') from jsonb_array_elements_text(j->'respondem') x), '-')
      || ' | pontuam: ' || coalesce((select string_agg(t_nome(x), ',') from jsonb_array_elements_text(j->'pontuam') x), '-')
      || ' | envolvidos: ' || coalesce((select string_agg(t_nome(x), ',' order by x) from jsonb_array_elements_text(j->'envolvidos') x), '-');
exception when others then
  return 'Bloqueado: ' || sqlerrm;
end $$;

\echo '== F. Escolher pela RPC (Trio C) e quem aceita/pontua'
select * from (values
 ('Ana escolhe "Indicado para Rachel" (IM local, Rachel+William)', t_escolher('M2','IM local','pessoa',array['M1'],array['M1','H1'])),
 ('Ana escolhe "Indicado para o casal" (C1 local, William+Rachel)', t_escolher('M2','C1 local','casal',array['H1','M1'],array['H1','M1'])),
 ('Ana escolhe "Indicado para William" (IH dist, William+Ana)', t_escolher('M2','IH dist','pessoa',array['H1'],array['H1','M2'])),
 ('William escolhe "Indicado para Ana" (IM dist)', t_escolher('H1','IM dist','pessoa',array['M2'],array['M2','H1'])),
 ('William tenta "Indicado para Rachel" (está com ele: bloqueia)', t_escolher('H1','IM dist','pessoa',array['M1'],array['M1','H1'])),
 ('William tenta "Indicado para Ana" LOCAL com ele (bloqueia)', t_escolher('H1','IM local','pessoa',array['M2'],array['M2','H1'])),
 ('Ana tenta carta de mulher "para William" (bloqueia)', t_escolher('M2','IM dist','pessoa',array['H1'],array['H1','M2']))
) x(situacao, resultado);
