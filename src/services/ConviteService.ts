import { supabase } from '../lib/supabase';
import { PresenceService } from './PresenceService';

export type TipoCasal = 'hetero' | 'gay' | 'lesbica';

export interface Convite {
  id: string;
  de: string;
  para: string;
  tipo: TipoCasal | 'trisal' | 'casais';
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  sala_id: string | null;
}

export interface Jogador {
  id?: string;
  nickname: string;
  idade: number;
  genero: string;
  orientacao: string;
  avatar_url?: string;
  dado?: number;
}

export interface Sala {
  id: string;
  criador_id: string;
  tipo: TipoCasal;
  dados_jogadores: Jogador[];
  iniciada_em: string | null;
  vencedor: number | null;
  cartas: any[] | null;
  /** Local de cada jogador (localizacao-desafios.sql): mesmo número = mesmo lugar */
  locais?: Record<string, number> | null;
  /** Só em Casais: [Casal 1, Casal 2] */
  pares?: string[][] | null;
}

const rpc = async (nome: string, args?: Record<string, unknown>): Promise<any> => {
  const { data, error } = await supabase.rpc(nome, args);
  if (error) throw new Error(error.message);
  return data;
};

// Convite que eu enviei e ainda espera resposta (vale em qualquer tela)
let enviado: string | null = null;
const ouvintesEnviado = new Set<() => void>();
const definirEnviado = (id: string | null) => {
  enviado = id;
  ouvintesEnviado.forEach(f => f());
};

export const ehGrupo = (tipo: string) => tipo === 'trisal' || tipo === 'casais';

// Convite de trio ou casais esperando a minha resposta
const grupoPendente = async (): Promise<Convite | null> => {
  try {
    const c = (await rpc('grupo_meus_convites'))?.[0];
    if (!c) return null;
    return { id: c.convite_id ?? c.sala_id, de: c.de_id, para: c.para, tipo: c.tipo, status: 'pending', sala_id: c.sala_id };
  } catch (error) {
    console.warn('Convites de grupo indisponíveis:', error);
    return null; // nunca atrapalha o convite de casal
  }
};

let sequencia = 0; // nome de canal único, mesmo com dois observadores ao mesmo tempo

// Escuta uma linha: banco em tempo real + aviso direto. Retorna a função que cancela
const observar = (tabela: string, id: string, aoMudar: () => void) => {
  const canal = supabase
    .channel(`${tabela}-${id}-${Date.now()}-${++sequencia}`)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: tabela, filter: `id=eq.${id}` }, aoMudar)
    .subscribe((status) => { if (status === 'SUBSCRIBED') aoMudar(); });
  const pararAviso = PresenceService.aoReceberConvite(aoMudar);
  const reserva = setInterval(aoMudar, 3000); // garante a atualização se o tempo real falhar
  return () => {
    clearInterval(reserva);
    pararAviso();
    supabase.removeChannel(canal);
  };
};

export const ConviteService = {
  obterEnviado: () => enviado,
  limparEnviado: () => definirEnviado(null),
  assinarEnviado: (f: () => void) => {
    ouvintesEnviado.add(f);
    return () => { ouvintesEnviado.delete(f); };
  },

  convidar: async (para: string, tipo: TipoCasal): Promise<string> => {
    const id = await rpc('convidar_partida', { p_para: para, p_tipo: tipo });
    definirEnviado(id);
    PresenceService.avisarConvite(para);
    return id;
  },

  pendenteParaMim: async (): Promise<Convite | null> => {
    const grupo = await grupoPendente();
    if (grupo) return grupo;
    const casal = (await rpc('meu_convite_pendente'))?.[0];
    return casal && !ehGrupo(casal.tipo) ? casal : null;
  },

  obter: async (id: string): Promise<Convite | null> => {
    const { data } = await supabase.from('convites_partida').select('*').eq('id', id).maybeSingle();
    return data;
  },

  responder: async (convite: Convite, aceitar: boolean): Promise<string | null> => {
    if (ehGrupo(convite.tipo)) {
      await rpc('grupo_responder', { p_sala: convite.sala_id, p_aceitar: aceitar });
      PresenceService.avisarConvite(convite.de);
      return aceitar ? convite.sala_id : null;
    }
    const salaId = await rpc('responder_convite', { p_convite: convite.id, p_aceitar: aceitar });
    PresenceService.avisarConvite(convite.de);
    return salaId;
  },

  cancelar: async (conviteId: string, para: string) => {
    await rpc('cancelar_convite', { p_convite: conviteId });
    if (enviado === conviteId) definirEnviado(null);
    PresenceService.avisarConvite(para);
  },

  obterSala: async (id: string): Promise<Sala | null> => {
    const { data, error } = await supabase.from('sex_rooms').select('*').eq('id', id).is('excluida_em', null).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },

  iniciar: async (sala: Sala) => {
    await rpc('iniciar_partida', { p_sala: sala.id });
    sala.dados_jogadores.forEach(j => j.id && PresenceService.avisarConvite(j.id));
  },

  jogarDado: async (salaId: string, jogadores: Jogador[]) => {
    await rpc('jogar_dado', { p_sala: salaId });
    jogadores.forEach(j => j.id && PresenceService.avisarConvite(j.id));
  },

  observarConvite: (id: string, aoMudar: () => void) => observar('convites_partida', id, aoMudar),
  observarSala: (id: string, aoMudar: () => void) => observar('sex_rooms', id, aoMudar),
};