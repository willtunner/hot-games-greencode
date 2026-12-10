-- =====================================================================================
-- TIPO DE INTERAÇÃO: SOMENTE 'local' E 'distancia' (remove 'hibrido')
-- Rodar no SQL Editor do Supabase DEPOIS de localizacao-desafios.sql (e de duas-opcoes.sql).
-- Pode rodar mais de uma vez. Nenhum desafio é apagado.
--
--   local     = todos os envolvidos na carta ([P1]..[P4]) precisam estar no mesmo grupo de localização.
--   distancia = sem exigência de proximidade (uma pessoa, juntas ou separadas, 2 a 4 pessoas).
--   Câmera e chat (solicitar_camera / solicitar_chat) continuam independentes da classificação.
--
-- Migração dos desafios existentes (veja a contagem que o script mostra no final):
--   * 'hibrido' -> 'distancia'. Sem mudança de comportamento: híbrido já era sorteado como à distância
--     (sem restrição de local), e a definição de "à distância" agora cobre exatamente esse caso.
--   * NULL (não classificada) -> 'local' + interacao_revisar = true. Sem mudança de comportamento:
--     não classificada já era tratada como local (a opção mais segura). Como não dá para saber com certeza
--     pelo texto, essas ficam marcadas "Revisar" no painel do admin até alguém escolher e salvar.
-- =====================================================================================
begin;

-- Marca de revisão para o admin
alter table public.hot_games add column if not exists interacao_revisar boolean not null default false;
comment on column public.hot_games.interacao_revisar is
  'true = a classificação foi definida automaticamente na migração e precisa ser conferida no painel do admin';

-- Retrato antes da migração (aparece no resultado do script)
drop table if exists pg_temp.interacao_antes;
create temp table interacao_antes as
  select coalesce(tipo_interacao, '(não classificada)') as tipo, count(*) as quantidade
    from public.hot_games group by 1;

-- A regra antiga aceitava 'hibrido': sai antes de migrar
alter table public.hot_games drop constraint if exists hot_games_tipo_interacao_check;

update public.hot_games set tipo_interacao = 'distancia' where tipo_interacao = 'hibrido';
update public.hot_games set tipo_interacao = 'local', interacao_revisar = true where tipo_interacao is null;

-- Daqui em diante, só os dois valores; carta nova sem escolha vira 'local' (o mais seguro)
alter table public.hot_games alter column tipo_interacao set default 'local';
alter table public.hot_games alter column tipo_interacao set not null;
alter table public.hot_games add constraint hot_games_tipo_interacao_check
  check (tipo_interacao in ('local', 'distancia'));
comment on column public.hot_games.tipo_interacao is
  'local = todos os envolvidos ([P1]..[P4]) no mesmo lugar físico; distancia = sem exigência de proximidade';

-- Partidas em andamento: as cópias das cartas (opções e carta escolhida) já são atualizadas pelo gatilho
-- hot_games_propagar (atualizar-cartas-em-jogo.sql), mantendo quem faz cada papel (elenco).

commit;
notify pgrst, 'reload schema';

-- Resultado: como estava e como ficou
select 'antes' as momento, tipo, quantidade from interacao_antes
union all
select 'depois', tipo_interacao || case when interacao_revisar then ' (revisar)' else '' end, count(*)
  from public.hot_games group by tipo_interacao, interacao_revisar
order by 1, 2;
