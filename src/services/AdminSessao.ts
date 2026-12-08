import AsyncStorage from '@react-native-async-storage/async-storage';

// Sessão do painel admin: depois da senha certa, vale por 1 hora neste aparelho
// e só para a conta que digitou a senha.
const CHAVE = 'admin_sessao';
export const DURACAO_SESSAO_ADMIN = 60 * 60 * 1000; // 1 hora

interface SessaoAdmin { userId: string; expira: number }

export const AdminSessao = {
  iniciar: async (userId: string) => {
    const sessao: SessaoAdmin = { userId, expira: Date.now() + DURACAO_SESSAO_ADMIN };
    await AsyncStorage.setItem(CHAVE, JSON.stringify(sessao));
    return sessao.expira;
  },

  // Quando expira (ms) se a sessão desta conta ainda vale; senão null
  expiraEm: async (userId: string): Promise<number | null> => {
    try {
      const salvo = await AsyncStorage.getItem(CHAVE);
      if (!salvo) return null;
      const sessao = JSON.parse(salvo) as SessaoAdmin;
      if (sessao.userId !== userId || sessao.expira <= Date.now()) return null;
      return sessao.expira;
    } catch {
      return null;
    }
  },

  encerrar: async () => {
    await AsyncStorage.removeItem(CHAVE).catch(() => {});
  },
};
