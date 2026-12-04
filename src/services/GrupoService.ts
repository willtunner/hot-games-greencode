import { supabase } from '../lib/supabase';
import type { Sala } from './ConviteService';
import { PresenceService } from './PresenceService';
import type { Papel } from './tags';

export type TipoGrupo = 'trisal' | 'casais';

export interface ConviteDeGrupo {
  sala_id: string;
  tipo: TipoGrupo;
  de: string;
}

export interface SalaGrupo {
  sala: Omit<Sala, 'tipo'> & { tipo: TipoGrupo; formacao?: Papel[] | null };
  convites: { user_id: string; nickname: string; genero?: string; status: 'pending' | 'rejected' }[];
}

const rpc = async (nome: string, args?: Record<string, unknown>): Promise<any> => {
  const { data, error } = await supabase.rpc(nome, args);
  if (error) throw new Error(error.message);
  return data;
};

export const GrupoService = {
  criar: (tipo: TipoGrupo): Promise<string> => rpc('grupo_criar', { p_tipo: tipo }),
  criarTrio: (formacao: Papel[]): Promise<string> => rpc('trio_criar', { p_formacao: formacao }),
  obter: (salaId: string): Promise<SalaGrupo> => rpc('grupo_sala', { p_sala: salaId }),
  convidar: async (salaId: string, amigoId: string) => {
    await rpc('grupo_convidar', { p_sala: salaId, p_amigo: amigoId });
    PresenceService.avisarConvite(amigoId);
  },
  cancelarConvite: (salaId: string, amigoId: string) =>
    rpc('grupo_cancelar_convite', { p_sala: salaId, p_amigo: amigoId }),
  meusConvites: async (): Promise<ConviteDeGrupo[]> => (await rpc('grupo_meus_convites')) ?? [],
  responder: (salaId: string, aceitar: boolean) => rpc('grupo_responder', { p_sala: salaId, p_aceitar: aceitar }),
  iniciar: (salaId: string) => rpc('grupo_iniciar', { p_sala: salaId }),
};
