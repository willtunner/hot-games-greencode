-- Edições de um jogo no admin passam a valer também nas partidas em andamento.
-- Antes: a carta sorteada era uma cópia fixa dentro de sex_rooms.jogo, então marcar
-- "Solicitar chat"/"Solicitar câmera" (ou trocar texto, foto de pose...) depois do sorteio
-- não aparecia na partida.
-- Rodar no SQL Editor do Supabase DEPOIS de chat-desafio.sql. Pode rodar mais de uma vez.
begin;

-- Troca a cópia da carta (escolhida e opções) pela versão atual do jogo
create or replace function public.partida_trocar_carta(p_jogo jsonb, h public.hot_games) returns jsonb
language sql stable as $$
  select case
    when p_jogo is null then null
    else p_jogo
      || case when p_jogo -> 'escolhida' ->> 'id' = h.id::text
              then jsonb_build_object('escolhida', to_jsonb(h)) else '{}'::jsonb end
      || case when jsonb_typeof(p_jogo -> 'opcoes') = 'array'
              then jsonb_build_object('opcoes', coalesce((
                     select jsonb_agg(case when o ->> 'id' = h.id::text then to_jsonb(h) else o end order by i)
                       from jsonb_array_elements(p_jogo -> 'opcoes') with ordinality as t(o, i)
                   ), '[]'::jsonb))
              else '{}'::jsonb end
  end;
$$;

-- Atualiza as partidas que estão com essa carta na mesa (e avisa os aparelhos com versao + 1)
create or replace function public.propagar_carta(h public.hot_games) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.sex_rooms s
     set jogo = public.partida_trocar_carta(s.jogo, h)
               || jsonb_build_object('versao', coalesce((s.jogo ->> 'versao')::int, 0) + 1)
   where s.jogo is not null
     and (s.jogo -> 'escolhida' ->> 'id' = h.id::text
          or coalesce(s.jogo -> 'opcoes' @> jsonb_build_array(jsonb_build_object('id', h.id::text)), false));
end;
$$;
revoke execute on function public.propagar_carta(public.hot_games) from public, anon, authenticated;

-- Sempre que um jogo for editado no admin
create or replace function public.hot_games_propagar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.propagar_carta(new);
  return new;
end;
$$;

drop trigger if exists hot_games_propagar on public.hot_games;
create trigger hot_games_propagar
  after update on public.hot_games
  for each row when (old is distinct from new)
  execute function public.hot_games_propagar();

-- Atualiza agora as partidas que já estão em andamento
do $$
declare h public.hot_games;
begin
  for h in select * from public.hot_games loop
    perform public.propagar_carta(h);
  end loop;
end;
$$;

commit;
