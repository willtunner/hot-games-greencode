import { supabase } from '../lib/supabase';
import { FriendService } from './FriendService';

export interface Perfil {
  id: string;
  nome: string;
  nickname: string;
  idade: number;
  genero: string;
  orientacao: string;
  avatar_url?: string;
  role?: 'user' | 'admin'; // definido só pelo banco (sql/admin-role.sql)
}

export const ProfileService = {
  // --- PERFIL ---
  obterPerfilCompleto: async (userId: string): Promise<Perfil | null> => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (error) return null;
    return data;
  },

  /**
   * Foto, nome e dados de quem me convidou para uma partida.
   * Usa a função do banco (sql/convite-remetente.sql), que só libera se existir um convite pendente dessa pessoa para mim.
   */
  perfilDeQuemConvidou: async (deId: string): Promise<Perfil | null> => {
    const { data, error } = await supabase.rpc('perfil_de_quem_convidou', { p_de: deId });
    if (!error && data) return data as Perfil;
    if (error) console.warn('perfil_de_quem_convidou indisponível (rode sql/convite-remetente.sql):', error.message);
    return ProfileService.obterPerfilCompleto(deId);
  },

  atualizarPerfil: async (userId: string, dados: Partial<Perfil>) => {
    const { error } = await supabase
      .from('profiles')
      .update({ ...dados, atualizado_em: new Date().toISOString() })
      .eq('id', userId);
    if (error) throw new Error(error.message);
  },

   uploadAvatar: async (userId: string, fileBody: any, fileExt: string = 'jpg'): Promise<string> => {
    const fileName = `${userId}-${Date.now()}.${fileExt}`;
    
    // Garante que o tipo MIME seja de imagem
    const contentType = `image/${fileExt === 'png' ? 'png' : 'jpeg'}`;

    const { error } = await supabase.storage
      .from('avatars')
      .upload(fileName, fileBody, { 
        cacheControl: '3600', 
        upsert: true,
        contentType: contentType // Envia o tipo correto
      });
      
    if (error) throw new Error(error.message);

    const { data } = supabase.storage.from('avatars').getPublicUrl(fileName);
    return data.publicUrl;
  },

  // --- AMIGOS --- (mantidos para as outras telas; a lógica está no FriendService)
  buscarUsuarioPorNickOuEmail: (termo: string) => FriendService.buscarUsuario(termo),

  adicionarAmigo: (userId: string, friendId: string) => FriendService.enviarPedido(userId, friendId),

  removerAmigo: async (userId: string, friendId: string) => {
    const relacao = (await FriendService.listar(userId)).find(r => r.outro.id === friendId);
    if (relacao) await FriendService.apagar(relacao.id);
  },

  // Somente pedidos aceitos, nos dois sentidos
  listarAmigos: async (userId: string): Promise<Perfil[]> => {
    const relacoes = await FriendService.listar(userId);
    return relacoes.filter(r => r.status === 'accepted').map(r => r.outro);
  }
};