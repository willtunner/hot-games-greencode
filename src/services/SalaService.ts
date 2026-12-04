import { supabase } from '../lib/supabase';
import type { Jogador } from './ConviteService';

export interface MinhaSala {
  id: string;
  sou_criador: boolean;
  tipo: string | null;
  data: string | null;
  jogadores: Jogador[];
}

const rpc = async (nome: string, args?: Record<string, unknown>): Promise<any> => {
  const { data, error } = await supabase.rpc(nome, args);
  if (error) throw new Error(error.message);
  return data;
};

export const SalaService = {
  listar: async (): Promise<MinhaSala[]> => (await rpc('minhas_salas')) ?? [],
  excluir: (salaId: string) => rpc('excluir_sala', { p_sala: salaId }),
  sair: (salaId: string) => rpc('sair_sala', { p_sala: salaId }),
};
