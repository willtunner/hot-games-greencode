-- =====================================================================================
-- SEMPRE 2 CARTAS NA VEZ DE ESCOLHER (Casal, Trio e Casais)
-- Rodar no SQL Editor do Supabase depois de localizacao-desafios.sql. Pode rodar mais de uma vez.
-- Antes o Trio mostrava todas as cartas possíveis; agora todo jogo mostra só 2 opções.
-- =====================================================================================
begin;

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

revoke execute on function public.partida_proximo(jsonb, jsonb, text, int) from public, anon, authenticated;

-- Partidas em andamento que estão com mais de 2 opções na tela: ficam só as 2 primeiras
update public.sex_rooms
   set jogo = jogo || jsonb_build_object(
         'opcoes', (select jsonb_agg(o order by n) from jsonb_array_elements(jogo -> 'opcoes') with ordinality t(o, n) where n <= 2),
         'versao', coalesce((jogo ->> 'versao')::int, 0) + 1)
 where jogo ->> 'fase' = 'escolhendo'
   and jsonb_typeof(jogo -> 'opcoes') = 'array'
   and jsonb_array_length(jogo -> 'opcoes') > 2;

commit;
notify pgrst, 'reload schema';
