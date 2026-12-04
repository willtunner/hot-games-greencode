import { supabase } from '../lib/supabase';
import { User } from '@supabase/supabase-js';
import { removerDispositivo } from './notificacoes';

export class AuthService {
  static async login(email: string, senha: string): Promise<User> {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Usuário não encontrado.');
    return data.user;
  }

  static async cadastrar(
    nome: string, 
    nickname: string, 
    idade: number, 
    orientacao: string, 
    genero: 'homem' | 'mulher',
    email: string, 
    senha: string
  ): Promise<{ precisaConfirmar: boolean, user: User }> {
    
    const { data, error } = await supabase.auth.signUp({
      email,
      password: senha,
      options: {
        data: {
          nome_completo: nome,
          nickname: nickname,
          idade: idade,
          orientacao: orientacao,
          genero: genero,
        },
      },
    });

    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Erro ao criar usuário.');

    if (!data.session) {
      return { precisaConfirmar: true, user: data.user };
    }
    
    return { precisaConfirmar: false, user: data.user };
  }

  static async obterPerfil(userId: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
      
    if (error) return null;
    return data;
  }

  static async logout() {
    // Este aparelho deixa de receber push da conta que está saindo
    await removerDispositivo().catch(console.error);
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
  }

  static async obterUsuarioAtual(): Promise<User | null> {
    const { data: { user } } = await supabase.auth.getUser();
    return user;
  }
}