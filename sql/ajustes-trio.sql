-- Rodar no Supabase DEPOIS de ajustes-grupos.sql
begin;

alter table public.sex_rooms add column if not exists formacao jsonb;

create or replace function public.trio_criar(p_formacao jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare nova uuid;
begin
  if p_formacao is null or p_formacao not in ('["homem","mulher","mulher"]'::jsonb, '["homem","homem","mulher"]'::jsonb) then
    raise exception 'Formação inválida.';
  end if;
  if not exists (select 1 from public.profiles where id = auth.uid() and p_formacao ? lower(genero)) then
    raise exception 'Seu gênero não combina com essa formação.';
  end if;
  nova := public.grupo_criar('trisal');
  update public.sex_rooms set formacao = p_formacao where id = nova;
  return nova;
end;
$$;
revoke execute on function public.trio_criar(jsonb) from public, anon;
grant execute on function public.trio_criar(jsonb) to authenticated;

create or replace function public.grupo_validar_vaga(s public.sex_rooms, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g text; ocupadas int; mesmo int; limite int;
begin
  perform public.exigir_adulto(p_user);
  select lower(genero) into g from public.profiles where id = p_user;
  if g is null or g not in ('homem', 'mulher') then raise exception 'Perfil sem gênero definido.'; end if;
  select count(*), count(*) filter (where genero = g) into ocupadas, mesmo from (
    select lower(e ->> 'genero') as genero from jsonb_array_elements(s.dados_jogadores) e
     where e ->> 'id' <> p_user::text
    union all
    select lower(p.genero) from public.convites_grupo c join public.profiles p on p.id = c.user_id
     where c.sala_id = s.id and c.status = 'pending' and c.user_id <> p_user) t;
  if ocupadas >= public.vagas_sala(s.tipo) then raise exception 'A sala já está completa.'; end if;
  if s.tipo = 'casais' then limite := 2;
  elsif s.formacao is not null then
    select count(*) into limite from jsonb_array_elements_text(s.formacao) f where f = g;
  end if;
  if mesmo >= limite then raise exception 'Não há mais vaga para esse gênero nesta formação.'; end if;
end;
$$;

-- Ao começar, os jogadores ficam na ordem Participante 1, 2 e 3 da formação
create or replace function public.grupo_iniciar(p_sala uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; ordenados jsonb;
begin
  s := public.partida_acesso(p_sala);
  if s.criador_id <> auth.uid() then raise exception 'Só quem criou a sala pode começar.'; end if;
  if jsonb_array_length(s.dados_jogadores) <> public.vagas_sala(s.tipo) then
    raise exception 'A sala ainda não está completa.';
  end if;
  if s.iniciada_em is not null then return; end if;
  if s.formacao is not null then
    select jsonb_agg(j.e order by f.vaga) into ordenados
      from (select genero, vaga, row_number() over (partition by genero order by vaga) as k
              from jsonb_array_elements_text(s.formacao) with ordinality t(genero, vaga)) f
      join (select e, lower(e ->> 'genero') as genero,
                   row_number() over (partition by lower(e ->> 'genero') order by n) as k
              from jsonb_array_elements(s.dados_jogadores) with ordinality t(e, n)) j
        on j.genero = f.genero and j.k = f.k;
    if coalesce(jsonb_array_length(ordenados), 0) <> jsonb_array_length(s.dados_jogadores) then
      raise exception 'Os participantes não combinam com a formação.';
    end if;
    s.dados_jogadores := ordenados;
  end if;
  update public.sex_rooms set iniciada_em = now(), dados_jogadores = s.dados_jogadores where id = p_sala;
end;
$$;

create or replace function public.grupo_sala(p_sala uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms;
begin
  s := public.partida_acesso(p_sala);
  return jsonb_build_object('sala', to_jsonb(s) - 'jogo', 'convites', coalesce((
    select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'nickname', coalesce(p.nickname, p.nome),
             'genero', lower(p.genero), 'status', c.status) order by c.criado_em)
      from public.convites_grupo c join public.profiles p on p.id = c.user_id
     where c.sala_id = p_sala and c.status <> 'accepted'), '[]'::jsonb));
end;
$$;

-- No trisal quem tem a vez vê todas as cartas disponíveis; nos outros modos, 3
create or replace function public.partida_proximo(p_jogo jsonb, p_jogadores jsonb, p_formato text, p_inicio int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n int := jsonb_array_length(p_jogadores); k int; i int; cartas jsonb;
        quantas int := case when p_formato = 'trisal' then null else 3 end;
begin
  for k in 0 .. n - 1 loop
    i := (p_inicio + k) % n;
    select jsonb_agg(to_jsonb(x)) into cartas from (
      select h.* from public.hot_games h
       where public.carta_serve(h, p_jogadores, p_formato, p_jogadores -> ((i + 1) % n))
         and not (p_jogo -> 'usadas') ? h.id::text
       order by random() limit quantas) x;
    if cartas is not null then
      return p_jogo || jsonb_build_object('vez', p_jogadores -> i ->> 'id', 'fase', 'escolhendo',
               'opcoes', cartas, 'escolhida', null, 'aceites', '[]'::jsonb);
    end if;
  end loop;
  return p_jogo || jsonb_build_object('vez', p_jogadores -> (p_inicio % n) ->> 'id', 'fase', 'fim',
           'opcoes', '[]'::jsonb, 'escolhida', null, 'aceites', '[]'::jsonb);
end;
$$;
revoke execute on function public.partida_proximo(jsonb, jsonb, text, int), public.grupo_validar_vaga(public.sex_rooms, uuid)
  from public, anon, authenticated;

commit;
notify pgrst, 'reload schema';
