-- Rodar no Supabase DEPOIS dos outros scripts. Pode rodar mais de uma vez.
begin;

-- Quais tags ganham pontos: [3] = só o [P3]
alter table public.hot_games add column if not exists pontuam jsonb not null default '[]'::jsonb;

-- Quem é cada tag nesta sala: posição 0 = P1. Mesma regra usada pelo app para os nomes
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

-- Ids de quem ganha pontos nesta carta
create or replace function public.carta_pontuadores(p_carta jsonb, p_jogadores jsonb)
returns text[] language sql immutable as $$
  select coalesce(array_agg(distinct p.id), '{}') from (
    select (public.carta_pessoas(p_carta -> 'papeis', p_jogadores))[n::int] as id
      from jsonb_array_elements_text(coalesce(p_carta -> 'pontuam', '[]'::jsonb)) n) p
  where p.id is not null;
$$;

create or replace function public.partida_proximo(p_jogo jsonb, p_jogadores jsonb, p_formato text, p_inicio int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n int := jsonb_array_length(p_jogadores); k int; i int; vez text; cartas jsonb;
        quantas int := case when p_formato = 'trisal' then null else 3 end;
begin
  for k in 0 .. n - 1 loop
    i := (p_inicio + k) % n;
    vez := p_jogadores -> i ->> 'id';
    select jsonb_agg(to_jsonb(x)) into cartas from (
      select h.* from public.hot_games h
       where public.carta_serve(h, p_jogadores, p_formato, p_jogadores -> ((i + 1) % n))
         and not (p_jogo -> 'usadas') ? h.id::text
         -- ninguém escolhe carta que dá pontos só para si
         and (jsonb_array_length(h.pontuam) = 0
              or exists (select 1 from unnest(public.carta_pontuadores(to_jsonb(h), p_jogadores)) q where q <> vez))
       order by random() limit quantas) x;
    if cartas is not null then
      return p_jogo || jsonb_build_object('vez', vez, 'fase', 'escolhendo', 'opcoes', cartas, 'escolhida', null,
               'aceites', '[]'::jsonb, 'respondem', '[]'::jsonb, 'pontuam', '[]'::jsonb, 'envolvidos', '[]'::jsonb);
    end if;
  end loop;
  return p_jogo || jsonb_build_object('vez', p_jogadores -> (p_inicio % n) ->> 'id', 'fase', 'fim', 'opcoes', '[]'::jsonb,
           'escolhida', null, 'aceites', '[]'::jsonb, 'respondem', '[]'::jsonb, 'pontuam', '[]'::jsonb, 'envolvidos', '[]'::jsonb);
end;
$$;

create or replace function public.partida_escolher(p_sala uuid, p_carta text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; j jsonb; carta jsonb; pessoas text[]; ganham text[]; respondem text[]; envolvidos text[];
        eu text := auth.uid()::text;
begin
  s := public.partida_acesso(p_sala);
  j := s.jogo;
  if j ->> 'fase' is distinct from 'escolhendo' or j ->> 'vez' is distinct from eu then
    raise exception 'Não é a sua vez de escolher.';
  end if;
  select e into carta from jsonb_array_elements(j -> 'opcoes') e where e ->> 'id' = p_carta;
  if carta is null then raise exception 'Carta indisponível.'; end if;

  ganham := public.carta_pontuadores(carta, s.dados_jogadores);
  if cardinality(ganham) = 0 then -- cartas sem marcação: os outros respondem e pontuam
    select array_agg(e ->> 'id') into ganham from jsonb_array_elements(s.dados_jogadores) e where e ->> 'id' <> eu;
  end if;
  respondem := array_remove(ganham, eu); -- quem escolheu já concorda

  pessoas := public.carta_pessoas(carta -> 'papeis', s.dados_jogadores);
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

-- Só quem pontua aceita. Quem apenas aparece na carta pode se recusar a participar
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
  -- partida que já estava no meio de um desafio antes desta atualização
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
           'ultima', jsonb_build_object('jogador', eu, 'aceitou', p_aceitar, 'pontos', valor, 'pontuaram', ganham,
                     'titulo', carta ->> 'titulo', 'papeis', carta -> 'papeis'));
    j := public.partida_proximo(j, s.dados_jogadores, public.formato_sala(s.tipo), idx + 1);
  end if;
  update public.sex_rooms set jogo = j where id = p_sala;
  return j - 'usadas' - 'motor';
end;
$$;

revoke execute on function public.partida_proximo(jsonb, jsonb, text, int) from public, anon, authenticated;

commit;
notify pgrst, 'reload schema';
