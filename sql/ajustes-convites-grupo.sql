-- Rodar no Supabase DEPOIS de instalar-trio-e-casais.sql
-- Faz o convite de trio e casais usar a mesma tabela do convite de casal
begin;

alter table public.convites_partida drop constraint if exists convites_partida_tipo_check;
alter table public.convites_partida add constraint convites_partida_tipo_check
  check (tipo in ('hetero', 'gay', 'lesbica', 'trisal', 'casais'));

create or replace function public.espelhar_convite_grupo() returns trigger
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; linha public.convites_grupo;
begin
  if tg_op = 'DELETE' then linha := old; else linha := new; end if;
  if tg_op <> 'DELETE' and linha.status = 'pending' then
    select * into s from public.sex_rooms where id = linha.sala_id;
    update public.convites_partida set status = 'cancelled'
     where sala_id = linha.sala_id and para = linha.user_id and status = 'pending';
    insert into public.convites_partida (de, para, tipo, status, sala_id)
    values (s.criador_id, linha.user_id, s.tipo, 'pending', s.id);
  else
    update public.convites_partida
       set status = case when tg_op = 'DELETE' then 'cancelled' else linha.status end
     where sala_id = linha.sala_id and para = linha.user_id and status = 'pending';
  end if;
  return null;
end;
$$;

drop trigger if exists espelhar_convite_grupo on public.convites_grupo;
create trigger espelhar_convite_grupo
  after insert or update or delete on public.convites_grupo
  for each row execute function public.espelhar_convite_grupo();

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

-- Convites de grupo que já estavam esperando resposta
update public.convites_grupo set status = status where status = 'pending';

commit;
notify pgrst, 'reload schema';
