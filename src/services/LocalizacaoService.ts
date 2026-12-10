import { supabase } from '../lib/supabase';
import { PresenceService } from './PresenceService';

/** Onde cada jogador está: mesmo número = mesmo lugar físico (Local 1, Local 2...). */
export type Locais = Record<string, number>;
/** Só em Casais: [Casal 1, Casal 2], cada um com os ids das duas pessoas. */
export type Pares = string[][];

export interface OrganizacaoSala {
  locais: Locais | null;
  pares: Pares | null;
  organizada: boolean;
}

/** Deixa os locais numerados 1, 2, 3... na ordem dos jogadores (sem buracos). */
export const compactarLocais = (ids: string[], locais: Locais): Locais => {
  const mapa = new Map<number, number>();
  const resultado: Locais = {};
  ids.forEach(id => {
    const atual = locais[id];
    if (!atual) return;
    if (!mapa.has(atual)) mapa.set(atual, mapa.size + 1);
    resultado[id] = mapa.get(atual)!;
  });
  return resultado;
};

/** Mesma regra do banco (sala_organizada): todos com local e, em Casais, 2 pares completos. */
export const salaOrganizada = (ids: string[], locais?: Locais | null, pares?: Pares | null, casais?: boolean) => {
  if (!ids.length || !locais || ids.some(id => !(Number(locais[id]) >= 1))) return false;
  if (!casais) return true;
  if (!pares || pares.length !== 2 || pares.some(p => p?.length !== 2)) return false;
  const nosPares = pares.flat();
  return new Set(nosPares).size === 4 && ids.every(id => nosPares.includes(id));
};

export const LocalizacaoService = {
  /** Só quem criou a sala, antes de a partida começar (partida_configurar, em localizacao-desafios.sql). */
  configurar: async (salaId: string, locais: Locais, pares: Pares | null, avisar: string[] = []) => {
    const { data, error } = await supabase.rpc('partida_configurar', {
      p_sala: salaId, p_locais: locais, p_pares: pares,
    });
    if (error) throw new Error(error.message);
    // Os outros aparelhos atualizam na hora
    avisar.forEach(id => PresenceService.avisarConvite(id));
    return data as OrganizacaoSala;
  },
};
