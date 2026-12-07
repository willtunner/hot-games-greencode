-- Correção: a foto do desafio era recusada com "Não há desafio esperando a sua foto."
-- quando a lista de quem responde ficava vazia. Rodar no SQL Editor do Supabase.
begin;

-- 4. Registra a foto do desafio atual. Título e pontos vêm da carta no banco, não do app
create or replace function public.partida_registrar_midia(p_sala uuid, p_caminho text) returns void
language plpgsql security definer set search_path = public as $$
declare s public.sex_rooms; j jsonb; carta jsonb; respondem jsonb; nick text; eu text := auth.uid()::text;
begin
  s := public.partida_acesso(p_sala);
  j := s.jogo;
  carta := j -> 'escolhida';
  if j ->> 'fase' is distinct from 'respondendo' or carta is null then
    raise exception 'Não há desafio em andamento.';
  end if;
  if not coalesce((carta ->> 'solicitar_camera')::boolean, false) then
    raise exception 'Este desafio não pede foto.';
  end if;
  -- Mesma regra de public.partida_responder: lista vazia = todos menos quem escolheu respondem
  respondem := j -> 'respondem';
  if coalesce(jsonb_array_length(respondem), 0) = 0 then
    select jsonb_agg(e ->> 'id') into respondem
      from jsonb_array_elements(s.dados_jogadores) e where e ->> 'id' <> j ->> 'vez';
  end if;
  if j ->> 'vez' = eu or not coalesce(respondem ? eu, false) or coalesce((j -> 'aceites') ? eu, false) then
    raise exception 'Não há desafio esperando a sua foto.';
  end if;
  if split_part(p_caminho, '/', 1) <> p_sala::text or split_part(p_caminho, '/', 2) <> eu then
    raise exception 'Caminho da foto inválido.';
  end if;

  select e ->> 'nickname' into nick from jsonb_array_elements(s.dados_jogadores) e where e ->> 'id' = eu;
  insert into public.partida_midias (sala_id, user_id, nickname, carta_id, titulo, papeis, pontos, caminho)
  values (p_sala, auth.uid(), nick, nullif(carta ->> 'id', '')::uuid, carta ->> 'titulo',
          coalesce(carta -> 'papeis', '[]'::jsonb), coalesce((carta ->> 'pontos')::int, 0), p_caminho);
end;
$$;
revoke execute on function public.partida_registrar_midia(uuid, text) from public, anon;
grant execute on function public.partida_registrar_midia(uuid, text) to authenticated;

commit;
