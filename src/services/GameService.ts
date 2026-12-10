import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../lib/supabase';
import type { Formato, Papel } from './tags';

const DRAFT_KEY = '@hot_games_draft';

export type TipoInteracao = 'local' | 'distancia';

export interface HotGame {
  id?: string;
  titulo: string;
  descricao: string;
  imagem?: string | null;
  data: string;
  hora: string;
  itens: string[];
  nivel: 'leve' | 'moderado' | 'picante';
  pontos: number;
  indicado: 'homem' | 'mulher' | 'ambos';
  formato: Formato;
  papeis: Papel[];
  pontuam?: number[]; // tags que ganham pontos: [3] = só o P3
  imagem_ele?: string | null; // foto de exemplo de pose para ele
  imagem_ela?: string | null; // foto de exemplo de pose para ela
  solicitar_camera?: boolean; // quem responde precisa tirar uma foto
  solicitar_chat?: boolean; // quem responde precisa escrever uma mensagem para o parceiro
  itens_ids?: string[]; // brinquedos e lugares que o jogo usa (tabela itens_jogo)
  /** local = todos os envolvidos ([P1]..[P4]) no mesmo lugar; distancia = sem exigência de proximidade */
  tipo_interacao?: TipoInteracao;
  /** Classificação definida automaticamente na migração: o admin precisa conferir */
  interacao_revisar?: boolean;
  /** Só nas cartas sorteadas: id de quem faz P1, P2... nesta partida */
  elenco?: string[] | null;
  /** Só nas cartas sorteadas: para quem é o desafio (uma pessoa, um casal ou todos) */
  alvo?: { tipo: 'pessoa' | 'casal' | 'grupo'; ids: string[] } | null;
  created_at?: string;
}

export const GameService = {
  // Busca a tabela inteira, em blocos: o Supabase limita quantas linhas vêm por consulta
  listarTodos: async (): Promise<HotGame[]> => {
    const todos: HotGame[] = [];
    for (;;) {
      const { data, error, count } = await supabase
        .from('hot_games')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .order('id')
        .range(todos.length, todos.length + 999);
      if (error) throw new Error(error.message);
      todos.push(...(data || []));
      if (!data?.length || todos.length >= (count ?? 0)) return todos;
    }
  },

  // Uma página da lista do admin, já filtrada pelo título no banco
  listarPagina: async (pagina: number, porPagina: number, busca = ''): Promise<{ itens: HotGame[]; total: number }> => {
    const inicio = (pagina - 1) * porPagina;
    let consulta = supabase.from('hot_games').select('*', { count: 'exact' });
    const termo = busca.trim();
    if (termo) {
      // % e _ digitados contam como texto, não como curinga
      consulta = consulta.ilike('titulo', `%${termo.replace(/[\\%_]/g, c => `\\${c}`)}%`);
    }
    const { data, error, count } = await consulta
      .order('created_at', { ascending: false })
      .order('id')
      .range(inicio, inicio + porPagina - 1);
    if (error) {
      // Página além do fim (ex.: depois de excluir o último item dela)
      if (error.code === 'PGRST103') return { itens: [], total: count ?? 0 };
      throw new Error(error.message);
    }
    return { itens: data || [], total: count ?? 0 };
  },

  criar: async (game: HotGame) => {
    const { error } = await supabase
      .from('hot_games')
      .insert([game]);
    if (error) throw new Error(error.message);
  },

  atualizar: async (id: string, game: HotGame) => {
    const { error } = await supabase
      .from('hot_games')
      .update(game)
      .eq('id', id);
    if (error) throw new Error(error.message);
  },

  deletar: async (id: string) => {
    const { error } = await supabase
      .from('hot_games')
      .delete()
      .eq('id', id);
    if (error) throw new Error(error.message);
  },

  uploadImagem: async (file: File): Promise<string> => {
    // Gera um nome único baseado no timestamp e no nome original
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
    
    // Faz o upload
    const { data, error } = await supabase.storage
      .from('hot-games')
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (error) {
      console.error("Erro no upload:", error);
      throw new Error(`Erro no upload: ${error.message}`);
    }

    // Pega a URL pública
    const { data: publicUrlData } = supabase.storage
      .from('hot-games')
      .getPublicUrl(fileName);

    return publicUrlData.publicUrl;
  },

  // Envio a partir do celular (bytes lidos da galeria)
  uploadBytes: async (bytes: ArrayBuffer, ext: string, contentType: string): Promise<string> => {
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`;
    const { error } = await supabase.storage
      .from('hot-games')
      .upload(fileName, bytes, { cacheControl: '3600', upsert: false, contentType });
    if (error) throw new Error(`Erro no upload: ${error.message}`);
    return supabase.storage.from('hot-games').getPublicUrl(fileName).data.publicUrl;
  },

    salvarRascunho: async (game: Partial<HotGame>) => {
    try {
      await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(game));
    } catch (error) {
      console.error("Erro ao salvar rascunho", error);
    }
  },

  obterRascunho: async (): Promise<Partial<HotGame> | null> => {
    try {
      const draft = await AsyncStorage.getItem(DRAFT_KEY);
      return draft ? JSON.parse(draft) : null;
    } catch (error) {
      return null;
    }
  },

  limparRascunho: async () => {
    try {
      await AsyncStorage.removeItem(DRAFT_KEY);
    } catch (error) {
      console.error("Erro ao limpar rascunho", error);
    }
  }

  
};