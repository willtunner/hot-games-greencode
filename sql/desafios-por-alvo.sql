-- =====================================================================================
-- DESAFIOS POR ALVO: cada carta é indicada para alguém (ou para um casal), não para todo mundo
-- Rodar no SQL Editor do Supabase DEPOIS de localizacao-desafios.sql, duas-opcoes.sql e
-- interacao-local-distancia.sql. Pode rodar mais de uma vez. Não apaga nada.
--
-- Como fica a vez de escolher (sempre 2 cartas):
--   * O "outro lado" de quem escolhe:
--       Casal  -> o parceiro.
--       Casais -> o outro casal (pares definidos na sala).
--       Trio   -> quem NÃO está no mesmo local de quem escolhe; se todos estão juntos (ou todos
--                 separados), os outros dois.
--   * Alvos possíveis:
--       pessoa -> carta de Casal com Indicado = Homem/Mulher, para uma pessoa do outro lado com esse gênero
--                 ("Indicado para Rachel"). Só ela aceita e só ela pontua.
--       casal  -> carta de Casal com Indicado = Ambos ("para o casal"):
--                 Casal: os dois; Casais: o outro casal; Trio: os dois do outro lado.
--                 Os dois aceitam e pontuam (quem escolheu já concorda).
--       grupo  -> cartas de Trisal/Casais (3 ou 4 pessoas), quando todos os envolvidos podem fazer;
--                 pontos e aceite como antes (marcações da carta).
--   * Uma das 2 opções é para uma pessoa e a outra para casal/grupo, quando houver as duas.
--   * Localização continua valendo: carta Local só com os envolvidos ([P1]..[P4]) no mesmo lugar.
--   * Partidas já em andamento terminam a carta atual normalmente; o próximo sorteio já usa a regra nova.
-- =====================================================================================
begin;

-- Regra de localização/gênero/pares (igual à anterior; só o "indicado" antigo fica opcional)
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

  -- Casais: carta de 4 no formato de casais ([P1] e [P2] de gêneros diferentes, [P3] e [P4] também)
  -- é feita com [P1]+[P2] = um casal definido na sala e [P3]+[P4] = o outro casal
  if p_formato = 'casais' and fc = 'casais' and pares is not null
     and papeis ->> 0 is distinct from papeis ->> 1 and papeis ->> 2 is distinct from papeis ->> 3 then
    if not exists (select 1 from jsonb_array_elements(pares) par where par ? p_elenco[1] and par ? p_elenco[2])
       or not exists (select 1 from jsonb_array_elements(pares) par where par ? p_elenco[3] and par ? p_elenco[4]) then
      return false;
    end if;
  end if;

  -- PRIORIDADE: carta local (ou não classificada) só com todos os envolvidos no MESMO local.
  -- Quem escolhe a carta não importa, só quem aparece nela.
  if coalesce(c ->> 'tipo_interacao', 'local') = 'local' and locais is not null then
    if exists (select 1 from unnest(usadas) u where locais ->> p_elenco[u] is null) then return false; end if;
    if (select count(distinct locais ->> p_elenco[u]) from unnest(usadas) u) > 1 then return false; end if;
  end if;

  -- "indicado" do jeito antigo (só quando p_alvo vem preenchido). No sorteio por alvo
  -- (desafios-por-alvo.sql) o "indicado" é conferido em carta_alvo_ok.
  if p_formato = 'casal' and p_alvo is not null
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

-- Quem pode receber o desafio na vez de p_vez
create or replace function public.partida_alvos(p_jogadores jsonb, p_formato text, p_vez text, p_cfg jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  ids text[] := array(select e ->> 'id' from jsonb_array_elements(p_jogadores) with ordinality t(e, o) order by o);
  locais jsonb := case when jsonb_typeof(p_cfg -> 'locais') = 'object' then p_cfg -> 'locais' end;
  pares jsonb := case when jsonb_typeof(p_cfg -> 'pares') = 'array' then p_cfg -> 'pares' end;
  lado text[];
  r jsonb;
begin
  if p_formato = 'casal' then
    lado := array_remove(ids, p_vez);
    select coalesce(jsonb_agg(jsonb_build_object('tipo', 'pessoa', 'ids', jsonb_build_array(a))), '[]'::jsonb)
      into r from unnest(lado) a;
    return r || jsonb_build_array(jsonb_build_object('tipo', 'casal', 'ids', to_jsonb(ids)));
  end if;

  -- Casais: o outro casal
  if p_formato = 'casais' and pares is not null then
    select array(select jsonb_array_elements_text(p)) into lado
      from jsonb_array_elements(pares) p where not p ? p_vez limit 1;
  end if;
  -- Trio (ou Casais sem pares): quem não está no meu local; se não houver, todos os outros
  if lado is null or cardinality(lado) = 0 then
    if locais is not null then
      lado := array(select x from unnest(ids) x where x <> p_vez and locais ->> x is distinct from locais ->> p_vez);
    end if;
    if lado is null or cardinality(lado) = 0 then lado := array_remove(ids, p_vez); end if;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('tipo', 'pessoa', 'ids', jsonb_build_array(a))), '[]'::jsonb)
    into r from unnest(lado) a;
  if cardinality(lado) = 2 then
    r := r || jsonb_build_array(jsonb_build_object('tipo', 'casal', 'ids', to_jsonb(lado)));
  end if;
  return r || jsonb_build_array(jsonb_build_object('tipo', 'grupo', 'ids', to_jsonb(ids)));
end;
$$;

-- Esta carta, com este elenco (quem faz P1, P2...), serve para este alvo?
create or replace function public.carta_alvo_ok(c jsonb, p_alvo jsonb, p_elenco text[], p_jogadores jsonb,
                                                p_formato text, p_vez text, p_cfg jsonb)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  fc text := coalesce(c ->> 'formato', 'casal');
  ind text := lower(coalesce(nullif(c ->> 'indicado', ''), 'ambos'));
  tipo text := p_alvo ->> 'tipo';
  ids text[] := array(select jsonb_array_elements_text(coalesce(p_alvo -> 'ids', '[]'::jsonb)));
  pessoa jsonb; posicoes int[];
begin
  if not public.carta_elenco_ok(c, p_elenco, p_jogadores, p_formato, p_vez, null, p_cfg) then return false; end if;

  if tipo = 'grupo' then return fc <> 'casal'; end if;
  if fc <> 'casal' then return false; end if;

  if tipo = 'casal' then
    return ind = 'ambos' and cardinality(ids) = 2 and p_elenco @> ids and ids @> p_elenco;
  end if;

  if tipo = 'pessoa' then
    if ind not in ('homem', 'mulher') or cardinality(ids) <> 1 then return false; end if;
    select e into pessoa from jsonb_array_elements(p_jogadores) e where e ->> 'id' = ids[1];
    if pessoa is null or lower(pessoa ->> 'genero') is distinct from ind then return false; end if;
    if not public.carta_permitida(ind, pessoa ->> 'genero', pessoa ->> 'orientacao') then return false; end if;
    -- a pessoa indicada ocupa uma das tags que pontuam (ou, sem marcação, uma das tags usadas)
    posicoes := coalesce(nullif(array(select x::int from jsonb_array_elements_text(coalesce(c -> 'pontuam', '[]'::jsonb)) x
                                       where x::int between 1 and 2), '{}'::int[]),
                         public.carta_tags_usadas(c));
    return exists (select 1 from unnest(posicoes) p where p_elenco[p] = ids[1]);
  end if;

  return false;
end;
$$;

-- Monta o elenco da carta para o alvo (ou NULL se não der)
create or replace function public.carta_elenco_alvo(c jsonb, p_alvo jsonb, p_jogadores jsonb, p_formato text,
                                                    p_vez text, p_cfg jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  fc text := coalesce(c ->> 'formato', 'casal');
  ind text := lower(coalesce(nullif(c ->> 'indicado', ''), 'ambos'));
  tipo text := p_alvo ->> 'tipo';
  ids text[] := array(select jsonb_array_elements_text(coalesce(p_alvo -> 'ids', '[]'::jsonb)));
  outro text; el text[];
begin
  if not public.formato_cabe(fc, p_formato) then return null; end if;

  if tipo = 'grupo' then
    if fc = 'casal' then return null; end if;
    return public.carta_elenco(c, p_jogadores, p_formato, p_vez, null, p_cfg);
  end if;
  if fc <> 'casal' then return null; end if;

  if tipo = 'casal' then
    if ind <> 'ambos' then return null; end if;
    foreach el slice 1 in array array[[ids[1], ids[2]], [ids[2], ids[1]]] loop
      if public.carta_alvo_ok(c, p_alvo, el, p_jogadores, p_formato, p_vez, p_cfg) then return to_jsonb(el); end if;
    end loop;
    return null;
  end if;

  if tipo = 'pessoa' then
    if ind not in ('homem', 'mulher') then return null; end if;
    -- a outra vaga: de preferência quem escolheu; senão qualquer outra pessoa da sala
    for outro in
      select e ->> 'id' from jsonb_array_elements(p_jogadores) e
       where e ->> 'id' <> ids[1]
       order by (e ->> 'id' = p_vez) desc, random()
    loop
      foreach el slice 1 in array array[[ids[1], outro], [outro, ids[1]]] loop
        if public.carta_alvo_ok(c, p_alvo, el, p_jogadores, p_formato, p_vez, p_cfg) then return to_jsonb(el); end if;
      end loop;
    end loop;
  end if;
  return null;
end;
$$;

-- Sorteio: 2 cartas, uma para uma pessoa e outra para casal/grupo (quando houver as duas)
create or replace function public.partida_proximo(p_jogo jsonb, p_jogadores jsonb, p_formato text, p_inicio int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n int := jsonb_array_length(p_jogadores); k int; i int; vez text; cartas jsonb; alvos jsonb;
        disponiveis uuid[];
        cfg jsonb := p_jogo -> 'config';
begin
  select coalesce(array_agg(distinct ui.item_id), '{}') into disponiveis
    from public.usuario_itens ui
   where ui.user_id::text in (select e ->> 'id' from jsonb_array_elements(p_jogadores) e);

  for k in 0 .. n - 1 loop
    i := (p_inicio + k) % n;
    vez := p_jogadores -> i ->> 'id';
    alvos := public.partida_alvos(p_jogadores, p_formato, vez, cfg);

    with base as (
      select h, to_jsonb(h) as c
        from public.hot_games h
       where public.formato_cabe(h.formato, p_formato)
         and not (p_jogo -> 'usadas') ? h.id::text
         and (cardinality(disponiveis) = 0 or cardinality(h.itens_ids) = 0 or h.itens_ids <@ disponiveis)
    ), cand as (
      select b.c, a.alvo,
             public.carta_elenco_alvo(b.c, a.alvo, p_jogadores, p_formato, vez, cfg) as el,
             (cardinality((b.h).itens_ids) > 0 and (b.h).itens_ids <@ disponiveis) as usa_itens,
             random() as sorte
        from base b cross join jsonb_array_elements(alvos) a(alvo)
    ), eleg as (
      select c || jsonb_build_object('elenco', el, 'alvo', alvo) as carta, alvo ->> 'tipo' as tipo, usa_itens, sorte
        from cand where el is not null
    ), individual as (
      select carta from eleg where tipo = 'pessoa' order by usa_itens desc, sorte limit 1
    ), coletiva as (
      select carta from eleg
       where tipo in ('casal', 'grupo')
         and carta ->> 'id' is distinct from (select carta ->> 'id' from individual)
       order by usa_itens desc, sorte limit 1
    ), escolhidas as (
      select carta, 1 as ordem from individual
      union all
      select carta, 2 from coletiva
    ), resto as (
      select distinct on (carta ->> 'id') carta, sorte from eleg
       where carta ->> 'id' not in (select carta ->> 'id' from escolhidas)
       order by carta ->> 'id', sorte
    ), juntas as (
      select carta, ordem, 0::float8 as sorte from escolhidas
      union all
      select carta, 3, sorte from resto
    )
    select jsonb_agg(carta order by random()) into cartas
      from (select carta from juntas order by ordem, sorte limit 2) t;

    if cartas is not null then
      return p_jogo || jsonb_build_object('vez', vez, 'fase', 'escolhendo', 'opcoes', cartas, 'escolhida', null,
               'aceites', '[]'::jsonb, 'respondem', '[]'::jsonb, 'pontuam', '[]'::jsonb, 'envolvidos', '[]'::jsonb);
    end if;
  end loop;
  return p_jogo || jsonb_build_object('vez', p_jogadores -> (p_inicio % n) ->> 'id', 'fase', 'fim', 'opcoes', '[]'::jsonb,
           'escolhida', null, 'aceites', '[]'::jsonb, 'respondem', '[]'::jsonb, 'pontuam', '[]'::jsonb, 'envolvidos', '[]'::jsonb);
end;
$$;

-- Escolher: confere de novo o alvo e a localização; só o alvo aceita e pontua
create or replace function public.partida_escolher(p_sala uuid, p_carta text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; j jsonb; carta jsonb; pessoas text[]; ganham text[]; respondem text[]; envolvidos text[];
        eu text := auth.uid()::text; n int; idx int; elenco text[]; k int; alvo jsonb; formato text;
begin
  s := public.partida_acesso(p_sala);
  j := s.jogo;
  if j ->> 'fase' is distinct from 'escolhendo' or j ->> 'vez' is distinct from eu then
    raise exception 'Não é a sua vez de escolher.';
  end if;
  -- só vale carta que o próprio banco sorteou para esta vez
  select e into carta from jsonb_array_elements(j -> 'opcoes') e where e ->> 'id' = p_carta;
  if carta is null then raise exception 'Carta indisponível.'; end if;

  formato := public.formato_sala(s.tipo);
  n := jsonb_array_length(s.dados_jogadores);
  select t.o - 1 into idx from jsonb_array_elements(s.dados_jogadores) with ordinality t(e, o) where e ->> 'id' = eu;
  k := public.vagas_sala(coalesce(carta ->> 'formato', 'casal'));
  elenco := case when jsonb_typeof(carta -> 'elenco') = 'array'
                 then array(select x from jsonb_array_elements_text(carta -> 'elenco') with ordinality t(x, o) order by o)
                 else (public.carta_pessoas(coalesce(carta -> 'papeis', '[]'::jsonb), s.dados_jogadores))[1:k] end;
  alvo := case when jsonb_typeof(carta -> 'alvo') = 'object' then carta -> 'alvo' end;

  if alvo is not null then
    -- o alvo tem que ser um dos alvos desta vez, e a carta tem que servir para ele
    if not exists (select 1 from jsonb_array_elements(public.partida_alvos(s.dados_jogadores, formato, eu, j -> 'config')) a
                    where a ->> 'tipo' = alvo ->> 'tipo' and (a -> 'ids') @> (alvo -> 'ids') and (alvo -> 'ids') @> (a -> 'ids')) then
      raise exception 'Este desafio não está disponível para esta vez.';
    end if;
    if not public.carta_alvo_ok(carta, alvo, elenco, s.dados_jogadores, formato, eu, j -> 'config') then
      raise exception 'Este desafio não é compatível com quem vai fazer (gênero, casal ou localização).';
    end if;
  elsif (j -> 'config') is not null or jsonb_typeof(carta -> 'elenco') = 'array' then
    -- opções sorteadas antes desta atualização: regra anterior
    if not public.carta_elenco_ok(carta, elenco, s.dados_jogadores, formato, eu,
                                  s.dados_jogadores -> ((coalesce(idx, 0) + 1) % n), j -> 'config') then
      raise exception 'Este desafio não é compatível com a localização dos participantes.';
    end if;
  end if;
  if jsonb_typeof(carta -> 'elenco') = 'array' or (j -> 'config') is not null then
    carta := carta || jsonb_build_object('elenco', to_jsonb(elenco));
  end if;

  -- quem pontua: a pessoa indicada, o casal indicado ou (cartas de grupo) as marcações da carta
  if alvo is not null and alvo ->> 'tipo' in ('pessoa', 'casal') then
    ganham := array(select jsonb_array_elements_text(alvo -> 'ids'));
  else
    ganham := public.carta_pontuadores(carta, s.dados_jogadores);
  end if;
  if cardinality(ganham) = 0 then -- cartas sem marcação: os outros respondem e pontuam
    select array_agg(e ->> 'id') into ganham from jsonb_array_elements(s.dados_jogadores) e where e ->> 'id' <> eu;
  end if;
  respondem := array_remove(ganham, eu); -- quem escolheu já concorda
  if cardinality(respondem) = 0 then
    select array_agg(e ->> 'id') into respondem from jsonb_array_elements(s.dados_jogadores) e where e ->> 'id' <> eu;
  end if;
  pessoas := public.carta_pessoas_de(carta, s.dados_jogadores);
  select coalesce(array_agg(distinct x), '{}') into envolvidos from (
    select pessoas[m[1]::int] as x
      from regexp_matches((carta ->> 'titulo') || ' ' || (carta ->> 'descricao'), '\[\s*[Pp]([1-4])\s*\]', 'g') m
    union all
    select jsonb_array_elements_text(coalesce(alvo -> 'ids', '[]'::jsonb)) where alvo ->> 'tipo' in ('pessoa', 'casal')
  ) t where x is not null;
  j := j || jsonb_build_object('fase', 'respondendo', 'escolhida', carta, 'opcoes', '[]'::jsonb, 'aceites', '[]'::jsonb,
         'respondem', to_jsonb(respondem), 'pontuam', to_jsonb(ganham), 'envolvidos', to_jsonb(envolvidos),
         'versao', (j ->> 'versao')::int + 1);
  update public.sex_rooms set jogo = j where id = p_sala;
  return j - 'usadas' - 'motor';
end;
$$;

-- Responder: igual, guardando também o alvo na "última"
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
                     'elenco', carta -> 'elenco', 'alvo', carta -> 'alvo')));
    j := public.partida_proximo(j, s.dados_jogadores, public.formato_sala(s.tipo), idx + 1);
  end if;
  update public.sex_rooms set jogo = j where id = p_sala;
  return j - 'usadas' - 'motor';
end;
$$;

-- Edição de carta no admin mantém o elenco e o alvo sorteados
create or replace function public.partida_trocar_carta(p_jogo jsonb, h public.hot_games) returns jsonb
language sql stable as $$
  select case
    when p_jogo is null then null
    else p_jogo
      || case when p_jogo -> 'escolhida' ->> 'id' = h.id::text
              then jsonb_build_object('escolhida', to_jsonb(h)
                     || jsonb_strip_nulls(jsonb_build_object('elenco', p_jogo -> 'escolhida' -> 'elenco',
                                                             'alvo', p_jogo -> 'escolhida' -> 'alvo')))
              else '{}'::jsonb end
      || case when jsonb_typeof(p_jogo -> 'opcoes') = 'array'
              then jsonb_build_object('opcoes', coalesce((
                     select jsonb_agg(case when o ->> 'id' = h.id::text
                                           then to_jsonb(h) || jsonb_strip_nulls(jsonb_build_object('elenco', o -> 'elenco',
                                                                                                    'alvo', o -> 'alvo'))
                                           else o end order by i)
                       from jsonb_array_elements(p_jogo -> 'opcoes') with ordinality as t(o, i)
                   ), '[]'::jsonb))
              else '{}'::jsonb end
  end;
$$;

revoke execute on function public.partida_alvos(jsonb, text, text, jsonb),
                           public.carta_alvo_ok(jsonb, jsonb, text[], jsonb, text, text, jsonb),
                           public.carta_elenco_alvo(jsonb, jsonb, jsonb, text, text, jsonb),
                           public.partida_proximo(jsonb, jsonb, text, int)
  from public, anon, authenticated;

commit;
notify pgrst, 'reload schema';
