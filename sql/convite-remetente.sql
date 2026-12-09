-- Rodar no Supabase (SQL Editor). Pode rodar mais de uma vez.
-- Mostra para quem recebe o convite a foto, o nome e os dados de quem convidou
-- (casal, trio e casais), sem abrir a tabela profiles para todo mundo.
begin;

-- Dados públicos de quem me convidou: só funciona se existir um convite pendente dessa pessoa para mim
create or replace function public.perfil_de_quem_convidou(p_de uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(x) from (
    select p.id, p.nome, p.nickname, p.idade, p.genero, p.orientacao, p.avatar_url
      from public.profiles p
     where p.id = p_de
       and (
         exists (select 1 from public.convites_partida c
                  where c.de = p_de and c.para = auth.uid() and c.status = 'pending')
         or exists (select 1 from public.convites_grupo g
                      join public.sex_rooms s on s.id = g.sala_id
                     where s.criador_id = p_de and g.user_id = auth.uid() and g.status = 'pending')
       )
  ) x;
$$;

revoke all on function public.perfil_de_quem_convidou(uuid) from public, anon;
grant execute on function public.perfil_de_quem_convidou(uuid) to authenticated;

-- Convites de trio/casais: garante que vem o id de quem convidou (de_id), usado para buscar os dados acima
create or replace function public.grupo_meus_convites() returns jsonb
language sql security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('sala_id', s.id, 'tipo', s.tipo,
           'de', coalesce(p.nickname, p.nome), 'de_id', s.criador_id, 'para', c.user_id,
           'convite_id', (select cp.id from public.convites_partida cp
                           where cp.sala_id = s.id and cp.para = c.user_id and cp.status = 'pending' limit 1)
         ) order by c.criado_em desc), '[]'::jsonb)
    from public.convites_grupo c
    join public.sex_rooms s on s.id = c.sala_id
    join public.profiles p on p.id = s.criador_id
   where c.user_id = auth.uid() and c.status = 'pending'
     and s.excluida_em is null and s.iniciada_em is null;
$$;

revoke all on function public.grupo_meus_convites() from public, anon;
grant execute on function public.grupo_meus_convites() to authenticated;

commit;
notify pgrst, 'reload schema';
