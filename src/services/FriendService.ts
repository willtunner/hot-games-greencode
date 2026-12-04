import { supabase } from '../lib/supabase';
import type { Perfil } from './ProfileService';

export type UsuarioBusca = Pick<Perfil, 'id' | 'nome' | 'nickname' | 'genero' | 'avatar_url'>;

export interface Amizade {
  id: string;
  user_id: string;   // quem enviou o pedido
  friend_id: string; // quem recebeu
  status: 'pending' | 'accepted' | 'blocked';
  outro: Perfil;     // o perfil da outra pessoa
}

export const FriendService = {
  buscarUsuario: async (termo: string): Promise<UsuarioBusca[]> => {
    const { data, error } = await supabase.rpc('buscar_usuario', { termo: termo.trim() });
    if (error) throw new Error(error.message);
    return (data || []) as UsuarioBusca[];
  },

  // Todas as relações em que sou remetente OU destinatário
  listar: async (userId: string): Promise<Amizade[]> => {
    const { data, error } = await supabase
      .from('friendships')
      .select(`
        id, user_id, friend_id, status,
        remetente:profiles!friendships_user_id_fkey(*),
        destinatario:profiles!friendships_friend_id_fkey(*)
      `)
      .or(`user_id.eq.${userId},friend_id.eq.${userId}`)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);

    return (data || [])
      .map((r: any) => ({
        id: r.id,
        user_id: r.user_id,
        friend_id: r.friend_id,
        status: r.status,
        outro: r.user_id === userId ? r.destinatario : r.remetente,
      }))
      .filter((a: Amizade) => !!a.outro);
  },

  enviarPedido: async (userId: string, friendId: string) => {
    const { error } = await supabase
      .from('friendships')
      .insert([{ user_id: userId, friend_id: friendId, status: 'pending' }]);

    // 23505 = já existe uma linha para esse par de usuários
    if (error?.code === '23505') {
      throw new Error('Já existe um pedido ou uma amizade com essa pessoa.');
    }
    if (error) throw new Error(error.message);
  },

  aceitarPedido: async (amizadeId: string) => {
    const { data, error } = await supabase
      .from('friendships')
      .update({ status: 'accepted' })
      .eq('id', amizadeId)
      .select('id');
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Error('Esse pedido não está mais disponível.');
  },

  // Serve para recusar, cancelar um pedido enviado ou remover um amigo
  apagar: async (amizadeId: string) => {
    const { error } = await supabase.from('friendships').delete().eq('id', amizadeId);
    if (error) throw new Error(error.message);
  },
};