-- Rodar no Supabase (SQL Editor). Pode rodar mais de uma vez.
-- Tela Games: diz quais salas ficaram INATIVAS porque algum participante saiu delas.
begin;

-- Recebe os ids das minhas salas e devolve os que têm alguém que saiu (tabela salas_saidas).
-- Só olha salas em que eu sou o criador ou um dos jogadores.
create or replace function public.salas_com_saida(p_salas text[]) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct x.sala_id), '{}'::text[])
    from public.salas_saidas x
    join public.sex_rooms s on s.id::text = x.sala_id
   where x.sala_id = any(p_salas)
     and (s.criador_id = auth.uid()
          or s.dados_jogadores @> jsonb_build_array(jsonb_build_object('id', auth.uid())));
$$;

revoke all on function public.salas_com_saida(text[]) from public, anon;
grant execute on function public.salas_com_saida(text[]) to authenticated;

commit;
notify pgrst, 'reload schema';
