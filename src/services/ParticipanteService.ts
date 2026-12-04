import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';

const STORAGE_KEY = '@jogo_participantes';
const STORAGE_TIPO_KEY = '@jogo_tipo_casal';
const STORAGE_SALA_KEY = '@jogo_sala_id';
const STORAGE_OWNER_KEY = '@jogo_owner_id';

export const ParticipanteService = {
  // --- LOCAL STORAGE (Agora assíncrono) ---
  salvar: async (participantes: any[], tipoCasal: string) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(participantes));
      await AsyncStorage.setItem(STORAGE_TIPO_KEY, tipoCasal);
    } catch (error) {
      console.error("Erro ao salvar:", error);
    }
  },

  obterTodos: async (): Promise<any[]> => {
    try {
      const dadosString = await AsyncStorage.getItem(STORAGE_KEY);
      return dadosString ? JSON.parse(dadosString) : [];
    } catch (error) {
      return [];
    }
  },

  obterTipoCasal: async (): Promise<string> => {
    try {
      return (await AsyncStorage.getItem(STORAGE_TIPO_KEY)) || 'hetero';
    } catch (error) {
      return 'hetero';
    }
  },

  salvarSala: async (salaId: string, ownerId: string) => {
    try {
      await AsyncStorage.setItem(STORAGE_SALA_KEY, salaId);
      await AsyncStorage.setItem(STORAGE_OWNER_KEY, ownerId);
    } catch (error) {
      console.error("Erro ao salvar sala:", error);
    }
  },

  obterSala: async (): Promise<{ salaId: string | null, ownerId: string | null }> => {
    try {
      const salaId = await AsyncStorage.getItem(STORAGE_SALA_KEY);
      const ownerId = await AsyncStorage.getItem(STORAGE_OWNER_KEY);
      return { salaId, ownerId };
    } catch (error) {
      return { salaId: null, ownerId: null };
    }
  },

  limpar: async () => {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
      await AsyncStorage.removeItem(STORAGE_TIPO_KEY);
      await AsyncStorage.removeItem(STORAGE_SALA_KEY);
      await AsyncStorage.removeItem(STORAGE_OWNER_KEY);
    } catch (error) {
      console.error("Erro ao limpar:", error);
    }
  },

  // --- SUPABASE (Banco de Dados Remoto) ---

  criarSala: async (participantesIds: string[]): Promise<string> => {
    const { data, error } = await supabase
      .from('sex_rooms')
      .insert([{ participantes: participantesIds }])
      .select('id')
      .single();

    if (error) throw new Error(error.message);
    return data.id;
  },

  iniciarPartidaNoBanco: async (salaId: string, participantes: any[]) => {
    const { error } = await supabase
      .from('sex_rooms')
      .update({ dados_jogadores: participantes })
      .eq('id', salaId);

    if (error) throw new Error(error.message);
  },

  buscarSalaPorId: async (salaId: string) => {
    const { data, error } = await supabase
      .from('sex_rooms')
      .select('*')
      .eq('id', salaId)
      .single();

    if (error) return null;
    return data;
  },

  atualizarSalaAceite: async (salaId: string, participantes: any[]) => {
    const { error } = await supabase
      .from('sex_rooms')
      .update({ dados_jogadores: participantes })
      .eq('id', salaId);

    if (error) throw new Error(error.message);
  },

   atualizarResultadoDado: async (salaId: string, jogadorIndex: number, valorDado: number) => {
    // 1. Busca os dados atuais da sala
    const { data, error } = await supabase
      .from('sex_rooms')
      .select('dados_jogadores')
      .eq('id', salaId)
      .single();

    if (error) throw new Error(error.message);
    if (!data || !data.dados_jogadores) throw new Error("Dados não encontrados");

    // 2. Atualiza o valor do dado no array
    const novosJogadores = [...data.dados_jogadores];
    novosJogadores[jogadorIndex] = {
      ...novosJogadores[jogadorIndex],
      dado: valorDado
    };

    // 3. Salva de volta no Supabase
    const { error: updateError } = await supabase
      .from('sex_rooms')
      .update({ dados_jogadores: novosJogadores })
      .eq('id', salaId);

    if (updateError) throw new Error(updateError.message);
  },
};