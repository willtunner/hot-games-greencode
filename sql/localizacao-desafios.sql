-- =====================================================================================
-- LOCALIZAÇÃO DOS PARTICIPANTES E COMPATIBILIDADE DOS DESAFIOS
-- Rodar no SQL Editor do Supabase DEPOIS de todos os outros scripts. Pode rodar mais de uma vez.
--
-- Resumo:
--   * hot_games.tipo_interacao: 'local' | 'distancia' (ver interacao-local-distancia.sql).
--     'local' = todos os envolvidos no mesmo lugar; 'distancia' = sem exigência de proximidade.
--     Por segurança, se algum valor vier vazio, é tratado como LOCAL.
--   * sex_rooms.locais: { "<id do jogador>": 1, ... }  (mesmo número = mesmo lugar físico)
--     sex_rooms.pares (só Casais): [["id1","id2"], ["id3","id4"]]  (Casal 1 = verde, Casal 2 = vermelho)
--     Só quem criou a sala configura (partida_configurar), antes de a partida começar.
--     A partida não começa sem a configuração completa (gatilho sala_exigir_organizacao).
--   * Cada carta sorteada leva um "elenco": quem é [P1], [P2], [P3], [P4] nesta sala. O elenco
--     respeita gênero, pares (Casais) e localização. O app usa esse elenco para mostrar os nomes,
--     e o banco usa para saber quem pontua, quem aceita e quem está envolvido.
--   * Formatos: Casal só usa cartas de Casal; Trio usa Casal e Trisal; Casais usa Casal, Trisal e Casais.
--     Em Casais, carta de Casal é feita sempre por um dos pares definidos.
--   * A compatibilidade é conferida no sorteio (partida_proximo) e de novo ao escolher (partida_escolher).
-- =====================================================================================
begin;

-- ---------- 1. Colunas novas (nada existente é apagado) ----------
alter table public.hot_games add column if not exists tipo_interacao text;
alter table public.hot_games drop constraint if exists hot_games_tipo_interacao_check;
update public.hot_games set tipo_interacao = 'distancia' where tipo_interacao = 'hibrido';
alter table public.hot_games add constraint hot_games_tipo_interacao_check
  check (tipo_interacao in ('local', 'distancia'));
comment on column public.hot_games.tipo_interacao is
  'local = todos os envolvidos ([P1]..[P4]) no mesmo lugar físico; distancia = sem exigência de proximidade';

alter table public.sex_rooms add column if not exists locais jsonb;
alter table public.sex_rooms add column if not exists pares jsonb;

alter table public.partida_midias add column if not exists elenco jsonb;

-- ---------- 2. Apoio ----------
-- Formatos de carta aceitos em cada tipo de sala
create or replace function public.formato_cabe(p_carta text, p_sala text) returns boolean
language sql immutable as $$
  select case p_sala
           when 'casal' then p_carta = 'casal'
           when 'trisal' then p_carta in ('casal', 'trisal')
           when 'casais' then p_carta in ('casal', 'trisal', 'casais')
           else false end;
$$;

-- Tags que a carta realmente usa: as do título/descrição + as que pontuam (dentro das vagas da carta).
-- Carta sem nenhuma tag = todas as vagas da carta participam.
create or replace function public.carta_tags_usadas(c jsonb) returns int[]
language sql immutable as $$
  with v as (select public.vagas_sala(coalesce(c ->> 'formato', 'casal')) as k),
  t as (
    select (m[1])::int as n
      from regexp_matches(coalesce(c ->> 'titulo', '') || ' ' || coalesce(c ->> 'descricao', ''),
                          '\[\s*[Pp]([1-4])\s*\]', 'g') m
    union
    select x::int from jsonb_array_elements_text(coalesce(c -> 'pontuam', '[]'::jsonb)) x
  )
  select coalesce(
           nullif(array(select t.n from t, v where t.n between 1 and v.k order by t.n), '{}'::int[]),
           array(select generate_series(1, (select k from v))));
$$;

-- Quem é cada tag nesta carta: o elenco gravado no sorteio (ou a regra antiga, para cartas antigas)
create or replace function public.carta_pessoas_de(p_carta jsonb, p_jogadores jsonb) returns text[]
language sql immutable as $$
  select case when jsonb_typeof(p_carta -> 'elenco') = 'array'
              then array(select x from jsonb_array_elements_text(p_carta -> 'elenco') with ordinality t(x, o) order by o)
              else public.carta_pessoas(p_carta -> 'papeis', p_jogadores) end;
$$;

-- Ids de quem ganha pontos nesta carta (agora usando o elenco)
create or replace function public.carta_pontuadores(p_carta jsonb, p_jogadores jsonb)
returns text[] language sql immutable as $$
  select coalesce(array_agg(distinct p.id), '{}') from (
    select (public.carta_pessoas_de(p_carta, p_jogadores))[n::int] as id
      from jsonb_array_elements_text(coalesce(p_carta -> 'pontuam', '[]'::jsonb)) n) p
  where p.id is not null;
$$;

-- ---------- 3. REGRA PRINCIPAL: este elenco pode fazer esta carta nesta sala? ----------
-- c: carta (jsonb) | p_elenco: ids de P1..Pk | p_formato: formato da sala | p_vez: quem escolhe
-- p_alvo: quem recebe (regra antiga do "indicado") | p_cfg: { locais, pares } da sala
create or replace function public.carta_elenco_ok(c jsonb, p_elenco text[], p_jogadores jsonb, p_formato text,
                                                  p_vez text, p_alvo jsonb, p_cfg jsonb)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  fc text := coalesce(c ->> 'formato', 'casal');
  k int := public.vagas_sala(fc);
  papeis jsonb := coalesce(c -> 'papeis', '[]'::jsonb);
  usadas int[] := public.carta_tags_usadas(c);
  locais jsonb := case when jsonb_typeof(p_cfg -> 'locais') = 'object' then p_cfg -> 'locais' end;
  pares jsonb := case when jsonb_typeof(p_cfg -> 'pares') = 'array' then p_cfg -> 'pares' end;
  t int; g text; ganham text[];
begin
  -- formato da carta aceito neste tipo de sala
  if not public.formato_cabe(fc, p_formato) then return false; end if;

  -- elenco com k pessoas diferentes, todas da sala
  if p_elenco is null or cardinality(p_elenco) <> k then return false; end if;
  if (select count(distinct x) from unnest(p_elenco) x where x is not null) <> k then return false; end if;
  if exists (select 1 from unnest(p_elenco) x
              where not exists (select 1 from jsonb_array_elements(p_jogadores) e where e ->> 'id' = x)) then
    return false;
  end if;

  -- cartas de Trisal e Casais precisam de todos os papéis definidos (regra antiga)
  if fc <> 'casal' and jsonb_array_length(papeis) <> k then return false; end if;

  -- gênero de cada tag (na carta de Casal, só as tags usadas, como antes)
  for t in 1 .. k loop
    if jsonb_array_length(papeis) >= t and (fc <> 'casal' or t = any(usadas)) then
      select lower(e ->> 'genero') into g from jsonb_array_elements(p_jogadores) e where e ->> 'id' = p_elenco[t];
      if g is distinct from lower(papeis ->> (t - 1)) then return false; end if;
    end if;
  end loop;

  -- Casais: carta de Casal é sempre feita por um par definido pelo criador
  if p_formato = 'casais' and fc = 'casal' then
    if pares is null or not exists (
         select 1 from jsonb_array_elements(pares) par where par ? p_elenco[1] and par ? p_elenco[2]) then
      return false;
    end if;
  end if;

  -- PRIORIDADE: carta local (ou não classificada) só com todos os envolvidos no MESMO local.
  -- Quem escolhe a carta não importa, só quem aparece nela.
  if coalesce(c ->> 'tipo_interacao', 'local') = 'local' and locais is not null then
    if exists (select 1 from unnest(usadas) u where locais ->> p_elenco[u] is null) then return false; end if;
    if (select count(distinct locais ->> p_elenco[u]) from unnest(usadas) u) > 1 then return false; end if;
  end if;

  -- "indicado" funciona como antes: só nas salas de Casal, para quem recebe o desafio
  if p_formato = 'casal'
     and not public.carta_permitida(c ->> 'indicado', p_alvo ->> 'genero', p_alvo ->> 'orientacao') then
    return false;
  end if;

  -- ninguém escolhe carta que dá pontos só para si (regra antiga)
  if jsonb_array_length(coalesce(c -> 'pontuam', '[]'::jsonb)) > 0 then
    select array_agg(distinct p_elenco[x::int]) into ganham
      from jsonb_array_elements_text(c -> 'pontuam') x where x::int between 1 and k;
    if not exists (select 1 from unnest(ganham) q where q <> p_vez) then return false; end if;
  end if;

  return true;
end;
$$;

-- Sorteia um elenco válido para a carta (ou NULL se ninguém da sala pode fazê-la agora)
create or replace function public.carta_elenco(c jsonb, p_jogadores jsonb, p_formato text, p_vez text,
                                               p_alvo jsonb, p_cfg jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  n int := jsonb_array_length(p_jogadores);
  fc text := coalesce(c ->> 'formato', 'casal');
  k int := public.vagas_sala(fc);
  ids text[] := array(select e ->> 'id' from jsonb_array_elements(p_jogadores) with ordinality t(e, o) order by o);
  padrao text[]; perm int[]; el text[];
begin
  if k > n or not public.formato_cabe(fc, p_formato) then return null; end if;

  -- Carta do mesmo formato da sala: tenta primeiro a regra antiga (gênero na ordem da sala)
  if fc = p_formato then
    padrao := (public.carta_pessoas(coalesce(c -> 'papeis', '[]'::jsonb), p_jogadores))[1:k];
    if public.carta_elenco_ok(c, padrao, p_jogadores, p_formato, p_vez, p_alvo, p_cfg) then
      return to_jsonb(padrao);
    end if;
  end if;

  -- Senão, qualquer combinação válida (em ordem aleatória, para variar quem faz)
  for perm in
    with recursive p(arr) as (
      select array[]::int[]
      union all
      select p.arr || i from p, generate_series(1, n) i
       where not i = any(p.arr) and cardinality(p.arr) < k)
    select arr from p where cardinality(arr) = k order by random()
  loop
    el := array(select ids[x] from unnest(perm) with ordinality u(x, o) order by o);
    if public.carta_elenco_ok(c, el, p_jogadores, p_formato, p_vez, p_alvo, p_cfg) then
      return to_jsonb(el);
    end if;
  end loop;
  return null;
end;
$$;

-- ---------- 4. Sorteio das opções (mantém itens; sempre 2 opções) ----------
create or replace function public.partida_proximo(p_jogo jsonb, p_jogadores jsonb, p_formato text, p_inicio int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n int := jsonb_array_length(p_jogadores); k int; i int; vez text; alvo jsonb; cartas jsonb;
        quantas int := 2; -- sempre 2 opções na vez de escolher (Casal, Trio e Casais)
        disponiveis uuid[];
        cfg jsonb := p_jogo -> 'config';
begin
  select coalesce(array_agg(distinct ui.item_id), '{}') into disponiveis
    from public.usuario_itens ui
   where ui.user_id::text in (select e ->> 'id' from jsonb_array_elements(p_jogadores) e);

  for k in 0 .. n - 1 loop
    i := (p_inicio + k) % n;
    vez := p_jogadores -> i ->> 'id';
    alvo := p_jogadores -> ((i + 1) % n);

    with base as (
      select h, to_jsonb(h) as c
        from public.hot_games h
       where public.formato_cabe(h.formato, p_formato)
         and not (p_jogo -> 'usadas') ? h.id::text
         -- itens: se a sala marcou algum, a carta só vale se a sala tiver tudo que ela pede
         and (cardinality(disponiveis) = 0 or cardinality(h.itens_ids) = 0 or h.itens_ids <@ disponiveis)
    ), eleg as (
      select b.c || jsonb_build_object('elenco', x.el) as carta,
             (cardinality((b.h).itens_ids) > 0 and (b.h).itens_ids <@ disponiveis) as usa_itens_da_sala,
             random() as sorte
        from base b
        cross join lateral (select public.carta_elenco(b.c, p_jogadores, p_formato, vez, alvo, cfg) as el) x
       where x.el is not null
    ), primeira as (
      select carta, sorte from eleg order by usa_itens_da_sala desc, sorte limit 1
    ), resto as (
      select e.carta, e.sorte from eleg e
       where e.carta ->> 'id' <> (select p.carta ->> 'id' from primeira p)
       order by e.sorte
       limit quantas - 1
    )
    select jsonb_agg(t.carta order by random()) into cartas
      from (select carta from primeira union all select carta from resto) t;

    if cartas is not null then
      return p_jogo || jsonb_build_object('vez', vez, 'fase', 'escolhendo', 'opcoes', cartas, 'escolhida', null,
               'aceites', '[]'::jsonb, 'respondem', '[]'::jsonb, 'pontuam', '[]'::jsonb, 'envolvidos', '[]'::jsonb);
    end if;
  end loop;
  return p_jogo || jsonb_build_object('vez', p_jogadores -> (p_inicio % n) ->> 'id', 'fase', 'fim', 'opcoes', '[]'::jsonb,
           'escolhida', null, 'aceites', '[]'::jsonb, 'respondem', '[]'::jsonb, 'pontuam', '[]'::jsonb, 'envolvidos', '[]'::jsonb);
end;
$$;

-- ---------- 5. Estado: a configuração da sala entra no jogo ao começar ----------
create or replace function public.partida_estado(p_sala uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; j jsonb; novo jsonb; n int; inicio int;
begin
  s := public.partida_acesso(p_sala);
  if s.vencedor is null then return null; end if;
  n := jsonb_array_length(s.dados_jogadores);
  j := s.jogo;
  if j is null or j ->> 'motor' is distinct from '2' then
    inicio := case when s.vencedor between 0 and n - 1 then s.vencedor else 0 end;
    j := public.partida_proximo(jsonb_build_object('motor', 2, 'versao', 1, 'pontos', '{}'::jsonb,
           'usadas', '[]'::jsonb, 'ultima', null,
           'config', nullif(jsonb_strip_nulls(jsonb_build_object('locais', s.locais, 'pares', s.pares)), '{}'::jsonb)),
           s.dados_jogadores, public.formato_sala(s.tipo), inicio);
    update public.sex_rooms set jogo = j where id = p_sala;
  elsif j ->> 'fase' = 'fim' then -- cartas novas podem ter sido cadastradas
    novo := public.partida_proximo(j, s.dados_jogadores, public.formato_sala(s.tipo), 0);
    if novo ->> 'fase' <> 'fim' then
      j := novo || jsonb_build_object('versao', (j ->> 'versao')::int + 1);
      update public.sex_rooms set jogo = j where id = p_sala;
    end if;
  end if;
  return j - 'usadas' - 'motor';
end;
$$;

-- ---------- 6. Escolher: confere de novo a compatibilidade no banco ----------
create or replace function public.partida_escolher(p_sala uuid, p_carta text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; j jsonb; carta jsonb; pessoas text[]; ganham text[]; respondem text[]; envolvidos text[];
        eu text := auth.uid()::text; n int; idx int; elenco text[]; k int;
begin
  s := public.partida_acesso(p_sala);
  j := s.jogo;
  if j ->> 'fase' is distinct from 'escolhendo' or j ->> 'vez' is distinct from eu then
    raise exception 'Não é a sua vez de escolher.';
  end if;
  -- só vale carta que o próprio banco sorteou para esta vez
  select e into carta from jsonb_array_elements(j -> 'opcoes') e where e ->> 'id' = p_carta;
  if carta is null then raise exception 'Carta indisponível.'; end if;

  -- confere de novo: formato, gênero, pares e localização dos envolvidos
  n := jsonb_array_length(s.dados_jogadores);
  select t.o - 1 into idx from jsonb_array_elements(s.dados_jogadores) with ordinality t(e, o) where e ->> 'id' = eu;
  k := public.vagas_sala(coalesce(carta ->> 'formato', 'casal'));
  elenco := case when jsonb_typeof(carta -> 'elenco') = 'array'
                 then array(select x from jsonb_array_elements_text(carta -> 'elenco') with ordinality t(x, o) order by o)
                 else (public.carta_pessoas(coalesce(carta -> 'papeis', '[]'::jsonb), s.dados_jogadores))[1:k] end;
  -- partidas antigas (sem configuração e sem elenco) seguem como antes
  if (j -> 'config') is not null or jsonb_typeof(carta -> 'elenco') = 'array' then
    if not public.carta_elenco_ok(carta, elenco, s.dados_jogadores, public.formato_sala(s.tipo), eu,
                                  s.dados_jogadores -> ((coalesce(idx, 0) + 1) % n), j -> 'config') then
      raise exception 'Este desafio não é compatível com a localização dos participantes.';
    end if;
    carta := carta || jsonb_build_object('elenco', to_jsonb(elenco));
  end if;

  ganham := public.carta_pontuadores(carta, s.dados_jogadores);
  if cardinality(ganham) = 0 then -- cartas sem marcação: os outros respondem e pontuam
    select array_agg(e ->> 'id') into ganham from jsonb_array_elements(s.dados_jogadores) e where e ->> 'id' <> eu;
  end if;
  respondem := array_remove(ganham, eu); -- quem escolheu já concorda
  pessoas := public.carta_pessoas_de(carta, s.dados_jogadores);
  select coalesce(array_agg(distinct pessoas[m[1]::int]), '{}') into envolvidos
    from regexp_matches((carta ->> 'titulo') || ' ' || (carta ->> 'descricao'), '\[\s*[Pp]([1-4])\s*\]', 'g') m
   where pessoas[m[1]::int] is not null;
  j := j || jsonb_build_object('fase', 'respondendo', 'escolhida', carta, 'opcoes', '[]'::jsonb, 'aceites', '[]'::jsonb,
         'respondem', to_jsonb(respondem), 'pontuam', to_jsonb(ganham), 'envolvidos', to_jsonb(envolvidos),
         'versao', (j ->> 'versao')::int + 1);
  update public.sex_rooms set jogo = j where id = p_sala;
  return j - 'usadas' - 'motor';
end;
$$;

-- ---------- 7. Responder: igual ao de antes, guardando o elenco na "última" (para os nomes) ----------
create or replace function public.partida_responder(p_sala uuid, p_aceitar boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; j jsonb; carta jsonb; aceites jsonb; pontos jsonb; quem text;
        respondem jsonb; ganham jsonb; idx int; valor int; eu text := auth.uid()::text;
begin
  s := public.partida_acesso(p_sala);
  j := s.jogo;
  if j ->> 'fase' is distinct from 'respondendo' or j ->> 'vez' = eu then
    raise exception 'Não há desafio esperando a sua resposta.';
  end if;
  respondem := j -> 'respondem';
  if coalesce(jsonb_array_length(respondem), 0) = 0 then
    select jsonb_agg(e ->> 'id') into respondem from jsonb_array_elements(s.dados_jogadores) e where e ->> 'id' <> j ->> 'vez';
  end if;
  ganham := j -> 'pontuam';
  if coalesce(jsonb_array_length(ganham), 0) = 0 then ganham := respondem; end if;
  if p_aceitar and (not respondem ? eu or (j -> 'aceites') ? eu) then
    raise exception 'Não há desafio esperando o seu aceite.';
  end if;
  if not p_aceitar and not (respondem ? eu or coalesce(j -> 'envolvidos' ? eu, false)) then
    raise exception 'Você não participa deste desafio.';
  end if;
  carta := j -> 'escolhida';
  valor := coalesce((carta ->> 'pontos')::int, 0);
  aceites := (j -> 'aceites') || case when p_aceitar then jsonb_build_array(eu) else '[]'::jsonb end;
  j := j || jsonb_build_object('aceites', aceites, 'versao', (j ->> 'versao')::int + 1);
  if not p_aceitar or jsonb_array_length(aceites) >= jsonb_array_length(respondem) then
    pontos := j -> 'pontos';
    if p_aceitar then
      for quem in select jsonb_array_elements_text(ganham) loop
        pontos := pontos || jsonb_build_object(quem, coalesce((pontos ->> quem)::int, 0) + valor);
      end loop;
    end if;
    select t.n - 1 into idx from jsonb_array_elements(s.dados_jogadores) with ordinality t(e, n)
     where e ->> 'id' = j ->> 'vez';
    j := j || jsonb_build_object('pontos', pontos,
           'usadas', (j -> 'usadas') || jsonb_build_array(carta ->> 'id'),
           'ultima', jsonb_strip_nulls(jsonb_build_object('jogador', eu, 'aceitou', p_aceitar, 'pontos', valor,
                     'pontuaram', ganham, 'titulo', carta ->> 'titulo', 'papeis', carta -> 'papeis',
                     'elenco', carta -> 'elenco')));
    j := public.partida_proximo(j, s.dados_jogadores, public.formato_sala(s.tipo), idx + 1);
  end if;
  update public.sex_rooms set jogo = j where id = p_sala;
  return j - 'usadas' - 'motor';
end;
$$;

-- ---------- 8. Edição de carta no admin não apaga o elenco sorteado ----------
create or replace function public.partida_trocar_carta(p_jogo jsonb, h public.hot_games) returns jsonb
language sql stable as $$
  select case
    when p_jogo is null then null
    else p_jogo
      || case when p_jogo -> 'escolhida' ->> 'id' = h.id::text
              then jsonb_build_object('escolhida', to_jsonb(h)
                     || case when p_jogo -> 'escolhida' ? 'elenco'
                             then jsonb_build_object('elenco', p_jogo -> 'escolhida' -> 'elenco') else '{}'::jsonb end)
              else '{}'::jsonb end
      || case when jsonb_typeof(p_jogo -> 'opcoes') = 'array'
              then jsonb_build_object('opcoes', coalesce((
                     select jsonb_agg(case when o ->> 'id' = h.id::text
                                           then to_jsonb(h) || case when o ? 'elenco'
                                                                    then jsonb_build_object('elenco', o -> 'elenco')
                                                                    else '{}'::jsonb end
                                           else o end order by i)
                       from jsonb_array_elements(p_jogo -> 'opcoes') with ordinality as t(o, i)
                   ), '[]'::jsonb))
              else '{}'::jsonb end
  end;
$$;

-- ---------- 9. Mídias guardam o elenco (para mostrar os nomes certos no histórico) ----------
create or replace function public.partida_midias_elenco() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.elenco is null then
    select s.jogo -> 'escolhida' -> 'elenco' into new.elenco
      from public.sex_rooms s
     where s.id = new.sala_id and s.jogo -> 'escolhida' ->> 'id' = new.carta_id::text;
  end if;
  return new;
end;
$$;
drop trigger if exists partida_midias_elenco on public.partida_midias;
create trigger partida_midias_elenco before insert on public.partida_midias
  for each row execute function public.partida_midias_elenco();

-- ---------- 10. Organização da sala (só o criador, antes de começar) ----------
-- A sala está organizada? Todos com local (1, 2, 3...) e, em Casais, 2 pares de 2 cobrindo os 4.
create or replace function public.sala_organizada(s public.sex_rooms) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare ids text[]; nos_pares text[];
begin
  ids := array(select e ->> 'id' from jsonb_array_elements(coalesce(s.dados_jogadores, '[]'::jsonb)) e);
  if cardinality(ids) = 0 or jsonb_typeof(s.locais) is distinct from 'object' then return false; end if;
  if exists (select 1 from unnest(ids) x
              where coalesce(s.locais ->> x, '') !~ '^[1-9][0-9]*$') then
    return false;
  end if;
  if public.formato_sala(s.tipo) = 'casais' then
    if jsonb_typeof(s.pares) is distinct from 'array' or jsonb_array_length(s.pares) <> 2 then return false; end if;
    if exists (select 1 from jsonb_array_elements(s.pares) p
                where jsonb_typeof(p) <> 'array' or jsonb_array_length(p) <> 2) then
      return false;
    end if;
    nos_pares := array(select x from jsonb_array_elements(s.pares) p, jsonb_array_elements_text(p) x);
    if (select count(distinct x) from unnest(nos_pares) x) <> 4
       or exists (select 1 from unnest(ids) x where not x = any(nos_pares))
       or exists (select 1 from unnest(nos_pares) x where not x = any(ids)) then
      return false;
    end if;
  end if;
  return true;
end;
$$;

-- Salva a organização (locais e, em Casais, os pares)
create or replace function public.partida_configurar(p_sala uuid, p_locais jsonb, p_pares jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; ids text[]; chave text; novos_pares jsonb := null;
begin
  select * into s from public.sex_rooms where id = p_sala for update;
  if s.id is null or s.excluida_em is not null or coalesce(s.deleted, false) then
    raise exception 'Sala indisponível.';
  end if;
  if s.criador_id is distinct from auth.uid() then
    raise exception 'Só quem criou a sala pode organizar os participantes.';
  end if;
  if s.iniciada_em is not null then
    raise exception 'A partida já começou: a organização não pode mais ser alterada.';
  end if;
  if jsonb_typeof(p_locais) is distinct from 'object' then
    raise exception 'Organização inválida.';
  end if;
  ids := array(select e ->> 'id' from jsonb_array_elements(coalesce(s.dados_jogadores, '[]'::jsonb)) e);
  for chave in select jsonb_object_keys(p_locais) loop
    if not chave = any(ids) then raise exception 'Participante não está na sala.'; end if;
    if coalesce(p_locais ->> chave, '') !~ '^[1-9][0-9]*$' then raise exception 'Local inválido.'; end if;
  end loop;
  -- pares só existem em Casais
  if public.formato_sala(s.tipo) = 'casais' and jsonb_typeof(p_pares) = 'array' then
    if exists (select 1 from jsonb_array_elements(p_pares) p, jsonb_array_elements_text(p) x where not x = any(ids)) then
      raise exception 'Participante não está na sala.';
    end if;
    novos_pares := p_pares;
  end if;
  update public.sex_rooms set locais = p_locais, pares = novos_pares where id = p_sala returning * into s;
  return jsonb_build_object('locais', s.locais, 'pares', s.pares, 'organizada', public.sala_organizada(s));
end;
$$;

-- A partida não começa sem a organização completa (vale para Casal, Trio e Casais)
create or replace function public.sala_exigir_organizacao() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.iniciada_em is null and new.iniciada_em is not null and not public.sala_organizada(new) then
    raise exception 'Organize os participantes por localização antes de começar.';
  end if;
  return new;
end;
$$;
drop trigger if exists sala_exigir_organizacao on public.sex_rooms;
create trigger sala_exigir_organizacao before update of iniciada_em on public.sex_rooms
  for each row execute function public.sala_exigir_organizacao();

-- ---------- 11. Permissões ----------
revoke execute on function public.partida_proximo(jsonb, jsonb, text, int),
                           public.carta_elenco(jsonb, jsonb, text, text, jsonb, jsonb),
                           public.carta_elenco_ok(jsonb, text[], jsonb, text, text, jsonb, jsonb),
                           public.sala_organizada(public.sex_rooms)
  from public, anon, authenticated;
revoke execute on function public.partida_configurar(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.partida_configurar(uuid, jsonb, jsonb) to authenticated;

commit;
notify pgrst, 'reload schema';
