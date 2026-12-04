-- Instalação única de trio e casais. Pode rodar mais de uma vez.
-- Rodar no Supabase DEPOIS de ajustes.sql e ajustes-tags.sql
-- Cria funções novas (partida_* e grupo_*). As funções antigas do jogo não são alteradas.
begin;

-- Maiores de 18 anos (vale para cadastros e edições a partir de agora)
alter table public.profiles drop constraint if exists profiles_maior_idade;
alter table public.profiles add constraint profiles_maior_idade check (idade >= 18) not valid;

create table if not exists public.convites_grupo (
  sala_id uuid not null references public.sex_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  criado_em timestamptz not null default now(),
  primary key (sala_id, user_id)
);
alter table public.convites_grupo enable row level security; -- acesso só pelas funções

-- ---------- Apoio ----------
create or replace function public.vagas_sala(p_tipo text) returns int language sql immutable as $$
  select case p_tipo when 'trisal' then 3 when 'casais' then 4 else 2 end;
$$;

create or replace function public.jogador_de_perfil(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'nickname', coalesce(nickname, nome), 'idade', idade,
           'genero', lower(genero), 'orientacao', lower(orientacao), 'avatar_url', avatar_url)
  from public.profiles where id = p_id;
$$;

create or replace function public.exigir_adulto(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = p_id and idade >= 18) then
    raise exception 'O jogo é só para maiores de 18 anos. Confira a idade no perfil.';
  end if;
end;
$$;

-- Sala do usuário logado, travada até o fim da operação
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

-- A carta pode cair nesta sala?
create or replace function public.carta_serve(c public.hot_games, p_jogadores jsonb, p_formato text, p_alvo jsonb)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare g text; pedidos int; presentes int;
begin
  if c.formato <> p_formato then return false; end if;
  if p_formato <> 'casal' and jsonb_array_length(c.papeis) <> public.vagas_sala(p_formato) then return false; end if;
  foreach g in array array['homem', 'mulher'] loop
    select count(*) into pedidos
      from jsonb_array_elements_text(c.papeis) with ordinality t(papel, n)
     where papel = g
       -- no casal só contam as tags que aparecem no texto
       and (p_formato <> 'casal' or (c.titulo || ' ' || c.descricao) ~* ('\[\s*P' || n || '\s*\]'));
    select count(*) into presentes from jsonb_array_elements(p_jogadores) e where lower(e ->> 'genero') = g;
    if pedidos > presentes or (p_formato <> 'casal' and pedidos <> presentes) then return false; end if;
  end loop;
  return p_formato <> 'casal' or public.carta_permitida(c.indicado, p_alvo ->> 'genero', p_alvo ->> 'orientacao');
end;
$$;

-- Passa a vez para o primeiro jogador (a partir de p_inicio) que ainda tenha cartas
create or replace function public.partida_proximo(p_jogo jsonb, p_jogadores jsonb, p_formato text, p_inicio int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n int := jsonb_array_length(p_jogadores); k int; i int; cartas jsonb;
begin
  for k in 0 .. n - 1 loop
    i := (p_inicio + k) % n;
    select jsonb_agg(to_jsonb(x)) into cartas from (
      select h.* from public.hot_games h
       where public.carta_serve(h, p_jogadores, p_formato, p_jogadores -> ((i + 1) % n))
         and not (p_jogo -> 'usadas') ? h.id::text
       order by random() limit 3) x;
    if cartas is not null then
      return p_jogo || jsonb_build_object('vez', p_jogadores -> i ->> 'id', 'fase', 'escolhendo',
               'opcoes', cartas, 'escolhida', null, 'aceites', '[]'::jsonb);
    end if;
  end loop;
  return p_jogo || jsonb_build_object('vez', p_jogadores -> (p_inicio % n) ->> 'id', 'fase', 'fim',
           'opcoes', '[]'::jsonb, 'escolhida', null, 'aceites', '[]'::jsonb);
end;
$$;

create or replace function public.formato_sala(p_tipo text) returns text language sql immutable as $$
  select case when p_tipo in ('trisal', 'casais') then p_tipo else 'casal' end;
$$;

-- ---------- Partida (2, 3 ou 4 pessoas) ----------
create or replace function public.partida_sala(p_sala uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms;
begin
  s := public.partida_acesso(p_sala);
  return to_jsonb(s) - 'jogo';
end;
$$;

create or replace function public.partida_dado(p_sala uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; js jsonb; maior int; empatados int; venc int;
begin
  s := public.partida_acesso(p_sala);
  if s.vencedor is not null then return; end if;
  if jsonb_array_length(s.dados_jogadores) <> public.vagas_sala(s.tipo) or s.iniciada_em is null then
    raise exception 'A partida ainda não começou.';
  end if;
  select jsonb_agg(case when e ->> 'id' = auth.uid()::text and coalesce((e ->> 'dado')::int, 0) = 0
                        then e || jsonb_build_object('dado', 1 + floor(random() * 6)::int) else e end order by n)
    into js from jsonb_array_elements(s.dados_jogadores) with ordinality t(e, n);
  if not exists (select 1 from jsonb_array_elements(js) e where coalesce((e ->> 'dado')::int, 0) = 0) then
    select max((e ->> 'dado')::int) into maior from jsonb_array_elements(js) e;
    select count(*), min(n) - 1 into empatados, venc
      from jsonb_array_elements(js) with ordinality t(e, n) where (e ->> 'dado')::int = maior;
    if empatados > 1 then -- empate no maior número: todos jogam de novo
      select jsonb_agg(e - 'dado' order by n) into js from jsonb_array_elements(js) with ordinality t(e, n);
      venc := null;
    end if;
  end if;
  update public.sex_rooms set dados_jogadores = js, vencedor = venc,
         jogo = case when venc is null then jogo else null end
   where id = p_sala;
end;
$$;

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
           'usadas', '[]'::jsonb, 'ultima', null), s.dados_jogadores, public.formato_sala(s.tipo), inicio);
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

create or replace function public.partida_escolher(p_sala uuid, p_carta text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; j jsonb; carta jsonb;
begin
  s := public.partida_acesso(p_sala);
  j := s.jogo;
  if j ->> 'fase' is distinct from 'escolhendo' or j ->> 'vez' is distinct from auth.uid()::text then
    raise exception 'Não é a sua vez de escolher.';
  end if;
  select e into carta from jsonb_array_elements(j -> 'opcoes') e where e ->> 'id' = p_carta;
  if carta is null then raise exception 'Carta indisponível.'; end if;
  j := j || jsonb_build_object('fase', 'respondendo', 'escolhida', carta, 'opcoes', '[]'::jsonb,
         'aceites', '[]'::jsonb, 'versao', (j ->> 'versao')::int + 1);
  update public.sex_rooms set jogo = j where id = p_sala;
  return j - 'usadas' - 'motor';
end;
$$;

-- Todos os outros precisam aceitar; basta uma recusa para a carta ser descartada
create or replace function public.partida_responder(p_sala uuid, p_aceitar boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; j jsonb; carta jsonb; aceites jsonb; pontos jsonb; quem text;
        n int; idx int; valor int; eu text := auth.uid()::text;
begin
  s := public.partida_acesso(p_sala);
  j := s.jogo;
  if j ->> 'fase' is distinct from 'respondendo' or j ->> 'vez' = eu or (j -> 'aceites') ? eu then
    raise exception 'Não há desafio esperando a sua resposta.';
  end if;
  n := jsonb_array_length(s.dados_jogadores);
  carta := j -> 'escolhida';
  valor := coalesce((carta ->> 'pontos')::int, 0);
  aceites := (j -> 'aceites') || case when p_aceitar then jsonb_build_array(eu) else '[]'::jsonb end;
  j := j || jsonb_build_object('aceites', aceites, 'versao', (j ->> 'versao')::int + 1);
  if not p_aceitar or jsonb_array_length(aceites) = n - 1 then
    pontos := j -> 'pontos';
    if p_aceitar then
      for quem in select jsonb_array_elements_text(aceites) loop
        pontos := pontos || jsonb_build_object(quem, coalesce((pontos ->> quem)::int, 0) + valor);
      end loop;
    end if;
    select t.n - 1 into idx from jsonb_array_elements(s.dados_jogadores) with ordinality t(e, n)
     where e ->> 'id' = j ->> 'vez';
    j := j || jsonb_build_object('pontos', pontos,
           'usadas', (j -> 'usadas') || jsonb_build_array(carta ->> 'id'),
           'ultima', jsonb_build_object('jogador', eu, 'aceitou', p_aceitar, 'pontos', valor,
                     'titulo', carta ->> 'titulo', 'papeis', carta -> 'papeis'));
    j := public.partida_proximo(j, s.dados_jogadores, public.formato_sala(s.tipo), idx + 1);
  end if;
  update public.sex_rooms set jogo = j where id = p_sala;
  return j - 'usadas' - 'motor';
end;
$$;

-- ---------- Salas de trisal e casais ----------
create or replace function public.grupo_criar(p_tipo text) returns uuid
language plpgsql security definer set search_path = public as $$
declare nova uuid; base public.sex_rooms;
begin
  if p_tipo not in ('trisal', 'casais') then raise exception 'Formato inválido.'; end if;
  perform public.exigir_adulto(auth.uid());
  base := jsonb_populate_record(null::public.sex_rooms,
            jsonb_build_object('participantes', jsonb_build_array(auth.uid())));
  insert into public.sex_rooms (participantes, criador_id, tipo, dados_jogadores)
  values (base.participantes, auth.uid(), p_tipo, jsonb_build_array(public.jogador_de_perfil(auth.uid())))
  returning id into nova;
  return nova;
end;
$$;

-- Há lugar para esta pessoa? (casais = 2 homens e 2 mulheres)
create or replace function public.grupo_validar_vaga(s public.sex_rooms, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g text; ocupadas int; mesmo int;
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
  if s.tipo = 'casais' and mesmo >= 2 then raise exception 'Já há duas vagas ocupadas para esse gênero.'; end if;
end;
$$;

create or replace function public.grupo_convidar(p_sala uuid, p_amigo uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms;
begin
  s := public.partida_acesso(p_sala);
  if s.criador_id <> auth.uid() or s.iniciada_em is not null or s.tipo not in ('trisal', 'casais') then
    raise exception 'Não é possível convidar para esta sala.';
  end if;
  if not exists (select 1 from public.friendships f where f.status = 'accepted'
       and ((f.user_id = auth.uid() and f.friend_id = p_amigo) or (f.friend_id = auth.uid() and f.user_id = p_amigo))) then
    raise exception 'Só é possível convidar amigos.';
  end if;
  if s.dados_jogadores @> jsonb_build_array(jsonb_build_object('id', p_amigo)) then
    raise exception 'Essa pessoa já está na sala.';
  end if;
  perform public.grupo_validar_vaga(s, p_amigo);
  insert into public.convites_grupo (sala_id, user_id) values (p_sala, p_amigo)
  on conflict (sala_id, user_id) do update set status = 'pending', criado_em = now();
end;
$$;

create or replace function public.grupo_cancelar_convite(p_sala uuid, p_amigo uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.convites_grupo c using public.sex_rooms s
   where c.sala_id = p_sala and c.user_id = p_amigo and c.status <> 'accepted'
     and s.id = c.sala_id and s.criador_id = auth.uid();
end;
$$;

create or replace function public.grupo_meus_convites() returns jsonb
language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('sala_id', s.id, 'tipo', s.tipo,
           'de', coalesce(p.nickname, p.nome)) order by c.criado_em), '[]'::jsonb)
    from public.convites_grupo c
    join public.sex_rooms s on s.id = c.sala_id
    join public.profiles p on p.id = s.criador_id
   where c.user_id = auth.uid() and c.status = 'pending'
     and s.excluida_em is null and s.iniciada_em is null;
$$;

create or replace function public.grupo_responder(p_sala uuid, p_aceitar boolean) returns void
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; novos jsonb; base public.sex_rooms;
begin
  select * into s from public.sex_rooms where id = p_sala for update;
  if s.excluida_em is not null or s.iniciada_em is not null or not exists (
       select 1 from public.convites_grupo where sala_id = p_sala and user_id = auth.uid() and status = 'pending') then
    raise exception 'Esse convite não está mais disponível.';
  end if;
  if p_aceitar then
    perform public.grupo_validar_vaga(s, auth.uid());
    novos := s.dados_jogadores || jsonb_build_array(public.jogador_de_perfil(auth.uid()));
    base := jsonb_populate_record(s, jsonb_build_object('participantes',
              (select jsonb_agg(e ->> 'id') from jsonb_array_elements(novos) e)));
    update public.sex_rooms set dados_jogadores = novos, participantes = base.participantes where id = p_sala;
    delete from public.salas_saidas where sala_id = p_sala::text and user_id = auth.uid();
  end if;
  update public.convites_grupo set status = case when p_aceitar then 'accepted' else 'rejected' end
   where sala_id = p_sala and user_id = auth.uid();
end;
$$;

create or replace function public.grupo_sala(p_sala uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms;
begin
  s := public.partida_acesso(p_sala);
  return jsonb_build_object('sala', to_jsonb(s) - 'jogo', 'convites', coalesce((
    select jsonb_agg(jsonb_build_object('user_id', c.user_id, 'nickname', coalesce(p.nickname, p.nome),
             'status', c.status) order by c.criado_em)
      from public.convites_grupo c join public.profiles p on p.id = c.user_id
     where c.sala_id = p_sala and c.status <> 'accepted'), '[]'::jsonb));
end;
$$;

create or replace function public.grupo_iniciar(p_sala uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms;
begin
  s := public.partida_acesso(p_sala);
  if s.criador_id <> auth.uid() then raise exception 'Só quem criou a sala pode começar.'; end if;
  if jsonb_array_length(s.dados_jogadores) <> public.vagas_sala(s.tipo) then
    raise exception 'A sala ainda não está completa.';
  end if;
  update public.sex_rooms set iniciada_em = coalesce(iniciada_em, now()) where id = p_sala;
end;
$$;

-- Sair antes do início libera a vaga
create or replace function public.sair_sala(p_sala text) returns void
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; novos jsonb; base public.sex_rooms;
begin
  select * into s from public.sex_rooms where id::text = p_sala for update;
  if s.id is null or s.criador_id is not distinct from auth.uid()
     or not (coalesce(s.dados_jogadores @> jsonb_build_array(jsonb_build_object('id', auth.uid())), false)
             or coalesce(to_jsonb(s) -> 'participantes' @> jsonb_build_array(auth.uid()), false)) then
    raise exception 'Você não pode sair desta sala.';
  end if;
  if s.tipo in ('trisal', 'casais') and s.iniciada_em is null then
    select coalesce(jsonb_agg(e), '[]'::jsonb) into novos
      from jsonb_array_elements(s.dados_jogadores) e where e ->> 'id' <> auth.uid()::text;
    base := jsonb_populate_record(s, jsonb_build_object('participantes',
              (select coalesce(jsonb_agg(e ->> 'id'), '[]'::jsonb) from jsonb_array_elements(novos) e)));
    update public.sex_rooms set dados_jogadores = novos, participantes = base.participantes where id = s.id;
    delete from public.convites_grupo where sala_id = s.id and user_id = auth.uid();
  else
    insert into public.salas_saidas (sala_id, user_id) values (p_sala, auth.uid()) on conflict do nothing;
  end if;
end;
$$;

-- Permissões: funções internas ficam fechadas
revoke execute on function
  public.jogador_de_perfil(uuid), public.exigir_adulto(uuid), public.partida_acesso(uuid),
  public.carta_serve(public.hot_games, jsonb, text, jsonb), public.partida_proximo(jsonb, jsonb, text, int),
  public.grupo_validar_vaga(public.sex_rooms, uuid)
  from public, anon, authenticated;

revoke execute on function
  public.partida_sala(uuid), public.partida_dado(uuid), public.partida_estado(uuid),
  public.partida_escolher(uuid, text), public.partida_responder(uuid, boolean),
  public.grupo_criar(text), public.grupo_convidar(uuid, uuid), public.grupo_cancelar_convite(uuid, uuid),
  public.grupo_meus_convites(), public.grupo_responder(uuid, boolean), public.grupo_sala(uuid), public.grupo_iniciar(uuid)
  from public, anon;

grant execute on function
  public.partida_sala(uuid), public.partida_dado(uuid), public.partida_estado(uuid),
  public.partida_escolher(uuid, text), public.partida_responder(uuid, boolean),
  public.grupo_criar(text), public.grupo_convidar(uuid, uuid), public.grupo_cancelar_convite(uuid, uuid),
  public.grupo_meus_convites(), public.grupo_responder(uuid, boolean), public.grupo_sala(uuid), public.grupo_iniciar(uuid)
  to authenticated;

commit;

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

-- Conferência: as três colunas devem aparecer como true
select to_regprocedure('public.trio_criar(jsonb)') is not null as trio,
       to_regprocedure('public.grupo_meus_convites()') is not null as convites,
       to_regprocedure('public.partida_estado(uuid)') is not null as partida;
