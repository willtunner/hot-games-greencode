import { supabase } from '../lib/supabase';
import { HotGame } from './GameService';
import type { Sala } from './ConviteService';
import { PresenceService } from './PresenceService';
import type { Papel } from './tags';

export interface EstadoJogo {
  versao: number;
  vez: string; // id de quem escolhe a carta
  fase: 'escolhendo' | 'respondendo' | 'fim';
  opcoes: HotGame[];
  escolhida: HotGame | null;
  aceites: string[]; // quem já aceitou o desafio atual
  respondem?: string[]; // quem precisa aceitar ou recusar
  pontuam?: string[]; // quem ganha os pontos
  envolvidos?: string[]; // quem aparece no texto da carta
  pontos: Record<string, number>;
  ultima: { jogador: string; aceitou: boolean; pontos: number; titulo: string; papeis?: Papel[]; elenco?: string[]; pontuaram?: string[] } | null;
}

const rpc = async (funcao: string, args: Record<string, unknown>): Promise<any> => {
  const { data, error } = await supabase.rpc(funcao, args);
  if (error) throw new Error(error.message);
  return data;
};

// As regras ficam no banco (ajustes-grupos.sql): todos os aparelhos veem a mesma partida
export const JogoService = {
  sala: (salaId: string): Promise<Sala> => rpc('partida_sala', { p_sala: salaId }),
  dado: async (salaId: string, ids: string[]) => {
    await rpc('partida_dado', { p_sala: salaId });
    ids.forEach(id => PresenceService.avisarConvite(id));
  },
  estado: (salaId: string): Promise<EstadoJogo | null> => rpc('partida_estado', { p_sala: salaId }),
  escolher: (salaId: string, cartaId: string): Promise<EstadoJogo> =>
    rpc('partida_escolher', { p_sala: salaId, p_carta: String(cartaId) }),
  responder: (salaId: string, aceitar: boolean): Promise<EstadoJogo> =>
    rpc('partida_responder', { p_sala: salaId, p_aceitar: aceitar }),
};
