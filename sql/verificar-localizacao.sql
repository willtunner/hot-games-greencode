-- =====================================================================================
-- VERIFICAÇÃO DA LOCALIZAÇÃO — PODE RODAR NO SUPABASE (SQL Editor)
-- Só LÊ: não grava, não altera e não apaga nada. Usa jogadores fictícios e as cartas reais cadastradas.
-- Rodar depois de localizacao-desafios.sql, duas-opcoes.sql, interacao-local-distancia.sql e desafios-por-alvo.sql.
-- Resultado: uma tabela; a coluna "ok" deve ser true em todas as linhas.
-- =====================================================================================
with
-- Jogadores fictícios (não existem no banco; só servem para a conta)
j3 as (select '[{"id":"a1","genero":"homem","orientacao":"hetero"},
                {"id":"b1","genero":"mulher","orientacao":"bi"},
                {"id":"b2","genero":"mulher","orientacao":"bi"}]'::jsonb as jog),
j4 as (select '[{"id":"a1","genero":"homem","orientacao":"hetero"},
                {"id":"b1","genero":"mulher","orientacao":"hetero"},
                {"id":"a2","genero":"homem","orientacao":"hetero"},
                {"id":"b2","genero":"mulher","orientacao":"hetero"}]'::jsonb as jog),
j2 as (select '[{"id":"a1","genero":"homem","orientacao":"hetero"},
                {"id":"b1","genero":"mulher","orientacao":"hetero"}]'::jsonb as jog),
-- P1 (a1) e P2 (b1) juntos no Local 1; P3 (b2) no Local 2
cfg3 as (select '{"locais":{"a1":1,"b1":1,"b2":2}}'::jsonb as cfg),
-- Cartas de exemplo (só para os 6 exemplos obrigatórios)
ex as (select * from (values
  ('local2', '{"titulo":"[P1] e [P2] juntos","descricao":"","formato":"casal","papeis":[],"pontuam":[1,2],"tipo_interacao":"local"}'::jsonb),
  ('local3', '{"titulo":"[P1] [P2] [P3] juntos","descricao":"","formato":"trisal","papeis":["homem","mulher","mulher"],"pontuam":[1,2,3],"tipo_interacao":"local"}'::jsonb),
  ('dist2',  '{"titulo":"[P1] e [P2] por vídeo","descricao":"","formato":"casal","papeis":[],"pontuam":[1,2],"tipo_interacao":"distancia"}'::jsonb)
) v(nome, carta)),
exemplos as (
  select ordem, teste, esperado,
         public.carta_elenco_ok(e.carta, elenco, j3.jog, 'trisal', vez, alvo, cfg3.cfg) as obtido
    from (values
      (1, 'P3 na vez, LOCAL com P1 e P2',       true,  'local2', array['a1','b1'],      'b2', '{"genero":"homem"}'::jsonb),
      (2, 'P3 na vez, LOCAL com P1 e P3',       false, 'local2', array['a1','b2'],      'b2', '{"genero":"homem"}'::jsonb),
      (3, 'P3 na vez, LOCAL com P1, P2 e P3',   false, 'local3', array['a1','b1','b2'], 'b2', '{"genero":"homem"}'::jsonb),
      (4, 'P3 na vez, À DISTÂNCIA com P1 e P2', true,  'dist2',  array['a1','b1'],      'b2', '{"genero":"homem"}'::jsonb),
      (5, 'P3 na vez, À DISTÂNCIA com P1 e P3', true,  'dist2',  array['a1','b2'],      'b2', '{"genero":"homem"}'::jsonb),
      (6, 'P1 na vez, À DISTÂNCIA com P2 e P3', true,  'dist2',  array['b1','b2'],      'a1', '{"genero":"mulher"}'::jsonb)
    ) t(ordem, teste, esperado, nome, elenco, vez, alvo)
    join ex e using (nome), j3, cfg3
),
-- Sorteios com as cartas reais: nenhuma carta LOCAL pode juntar pessoas de locais diferentes
cenarios as (
  select * from (values
    (10, 'Sorteio Trio: 2 juntos e 1 longe',          'trisal', (select jog from j3), '{"locais":{"a1":1,"b1":1,"b2":2}}'::jsonb),
    (11, 'Sorteio Trio: todos separados',             'trisal', (select jog from j3), '{"locais":{"a1":1,"b1":2,"b2":3}}'::jsonb),
    (12, 'Sorteio Casais: cada casal na sua casa',    'casais', (select jog from j4), '{"locais":{"a1":1,"b1":1,"a2":2,"b2":2},"pares":[["a1","b1"],["a2","b2"]]}'::jsonb),
    (13, 'Sorteio Casais: os quatro separados',       'casais', (select jog from j4), '{"locais":{"a1":1,"b1":2,"a2":3,"b2":4},"pares":[["a1","b1"],["a2","b2"]]}'::jsonb),
    (14, 'Sorteio Casal: cada um num lugar',          'casal',  (select jog from j2), '{"locais":{"a1":1,"b1":2}}'::jsonb)
  ) c(ordem, teste, formato, jog, cfg)
),
sorteadas as (
  select c.ordem, c.teste, c.cfg, o
    from cenarios c, generate_series(1, 30) g,
         generate_series(0, jsonb_array_length(c.jog) - 1) vez,
         jsonb_array_elements(public.partida_proximo(
           jsonb_build_object('g', g, 'usadas', '[]'::jsonb, 'config', c.cfg), c.jog, c.formato, vez) -> 'opcoes') o
),
violacoes as (
  select s.ordem, s.teste,
         count(*) as opcoes,
         count(*) filter (where s.o ->> 'tipo_interacao' = 'local'
           and (select count(distinct s.cfg -> 'locais' ->> (s.o -> 'elenco' ->> (u - 1)))
                  from unnest(public.carta_tags_usadas(s.o)) u) > 1) as erradas
    from sorteadas s group by s.ordem, s.teste
)
select ordem, teste, esperado, obtido, esperado = obtido as ok from (
  select 0 as ordem, 'Regra da tabela aceita só local/distancia' as teste, 'sim' as esperado,
         case when exists (select 1 from pg_constraint where conname = 'hot_games_tipo_interacao_check'
                              and pg_get_constraintdef(oid) not like '%hibrido%') then 'sim' else 'não' end as obtido
  union all
  select 1, 'Desafios com hibrido no banco', '0', (select count(*)::text from public.hot_games where tipo_interacao::text = 'hibrido')
  union all
  select 2, 'Desafios sem classificação', '0', (select count(*)::text from public.hot_games where tipo_interacao is null)
  union all
  select 3, 'Desafios marcados para revisar (informativo)', (select count(*)::text from public.hot_games where interacao_revisar),
         (select count(*)::text from public.hot_games where interacao_revisar)
  union all
  select 100 + ordem, teste, case when esperado then 'Permitido' else 'Bloqueado' end,
         case when obtido then 'Permitido' else 'Bloqueado' end from exemplos
  union all
  -- Para quem vão os desafios (desafios-por-alvo.sql). a1 = William, b1 = Rachel (juntos), b2 = Ana (longe)
  select 300 + ordem, teste, esperado,
         (select string_agg((x ->> 'tipo') || ':' || (select string_agg(i, '+' order by i) from jsonb_array_elements_text(x -> 'ids') i), ' '
                            order by x ->> 'tipo', x ->> 'ids')
            from jsonb_array_elements(public.partida_alvos(jog, formato, vez, cfg)) x)
    from (values
      (1, 'Trio, vez da Ana: William, Rachel, o casal deles ou todos', 'casal:a1+b1 grupo:a1+b1+b2 pessoa:a1 pessoa:b1',
          (select jog from j3), 'trisal', 'b2', '{"locais":{"a1":1,"b1":1,"b2":2}}'::jsonb),
      (2, 'Trio, vez do William: só a Ana (ou todos)', 'grupo:a1+b1+b2 pessoa:b2',
          (select jog from j3), 'trisal', 'a1', '{"locais":{"a1":1,"b1":1,"b2":2}}'::jsonb),
      (3, 'Casal, vez dela: ele ou o casal', 'casal:a1+b1 pessoa:a1',
          (select jog from j2), 'casal', 'b1', '{"locais":{"a1":1,"b1":1}}'::jsonb),
      (4, 'Casais, vez do Pedro (a2): o outro casal', 'casal:a1+b1 grupo:a1+a2+b1+b2 pessoa:a1 pessoa:b1',
          (select jog from j4), 'casais', 'a2', '{"locais":{"a1":1,"b1":1,"a2":2,"b2":2},"pares":[["a1","b1"],["a2","b2"]]}'::jsonb)
    ) v(ordem, teste, esperado, jog, formato, vez, cfg)
  union all
  select 200 + ordem, teste || ' (' || opcoes || ' opções sorteadas)', '0 erradas', erradas || ' erradas' from violacoes
) r
order by ordem;
