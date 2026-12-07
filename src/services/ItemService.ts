import { supabase } from '../lib/supabase';

export type TipoItem = 'brinquedo' | 'lugar';

export interface ItemJogo {
  id: string;
  tipo: TipoItem;
  nome: string;
  icone: string | null; // ícone que já vem no app (assets/icones)
  icone_url: string | null; // ou imagem enviada pelo admin
  ordem: number;
}

export type NovoItem = Pick<ItemJogo, 'tipo' | 'nome' | 'icone' | 'icone_url'> & { ordem?: number };

export const ItemService = {
  // Todos os brinquedos e lugares cadastrados
  listar: async (): Promise<ItemJogo[]> => {
    const { data, error } = await supabase
      .from('itens_jogo')
      .select('*')
      .order('tipo')
      .order('ordem')
      .order('nome');
    if (error) throw new Error(error.message);
    return (data || []) as ItemJogo[];
  },

  // --- Admin ---
  criar: async (item: NovoItem) => {
    const { error } = await supabase.from('itens_jogo').insert([item]);
    if (error?.code === '23505') throw new Error('Já existe um item com esse nome.');
    if (error) throw new Error(error.message);
  },

  atualizar: async (id: string, item: Partial<NovoItem>) => {
    const { error } = await supabase.from('itens_jogo').update(item).eq('id', id);
    if (error?.code === '23505') throw new Error('Já existe um item com esse nome.');
    if (error) throw new Error(error.message);
  },

  // Também tira o item dos jogos que usavam (trigger no banco)
  apagar: async (id: string) => {
    const { error } = await supabase.from('itens_jogo').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  // --- O que eu tenho em casa ---
  meus: async (userId: string): Promise<string[]> => {
    const { data, error } = await supabase.from('usuario_itens').select('item_id').eq('user_id', userId);
    if (error) throw new Error(error.message);
    return (data || []).map((r: { item_id: string }) => r.item_id);
  },

  marcar: async (userId: string, itemId: string, tenho: boolean) => {
    const { error } = tenho
      ? await supabase.from('usuario_itens').upsert([{ user_id: userId, item_id: itemId }], { ignoreDuplicates: true })
      : await supabase.from('usuario_itens').delete().eq('user_id', userId).eq('item_id', itemId);
    if (error) throw new Error(error.message);
  },
};
