import { supabase } from '../lib/supabase';

export type TipoRelacionamento = 'namoro' | 'casamento' | 'amizade_colorida';

export interface PessoaRelacionamento {
  id: string;
  nome: string | null;
  nickname: string | null;
  genero: string | null;
  avatar_url?: string | null;
}

export interface Relacionamento {
  id: string;
  tipo: TipoRelacionamento;
  outro: PessoaRelacionamento;
}

export interface SituacaoRelacionamento {
  atual: Relacionamento | null; // cônjuge confirmado
  enviado: Relacionamento | null; // pedido que eu enviei, aguardando
  recebidos: Relacionamento[]; // pedidos que eu preciso aceitar ou recusar
}

export const nomeDaPessoa = (p?: { nome?: string | null; nickname?: string | null } | null) =>
  p?.nome || p?.nickname || 'Alguém';

const ehMulher = (genero?: string | null) => (genero ?? '').toLowerCase() === 'mulher';
const ehHomem = (genero?: string | null) => (genero ?? '').toLowerCase() === 'homem';

// "marido", "esposa", "namorado"... conforme o tipo e o gênero da pessoa
export const papelNoRelacionamento = (tipo: TipoRelacionamento, genero?: string | null) => {
  const m = ehMulher(genero);
  const h = ehHomem(genero);
  switch (tipo) {
    case 'casamento': return m ? 'esposa' : h ? 'marido' : 'cônjuge';
    case 'namoro': return m ? 'namorada' : h ? 'namorado' : 'namorado(a)';
    case 'amizade_colorida': return m ? 'amiga colorida' : h ? 'amigo colorido' : 'color friend';
  }
};

// Nome do tipo para mostrar (ex.: "Casados")
export const rotuloTipo = (tipo: TipoRelacionamento) =>
  tipo === 'casamento' ? 'Casados' : tipo === 'namoro' ? 'Namorando' : 'Color friends';

// "William, marido de Rachel"
export const descreverRelacionamento = (
  eu: { nome?: string | null; nickname?: string | null; genero?: string | null },
  rel: Relacionamento,
) => `${nomeDaPessoa(eu)}, ${papelNoRelacionamento(rel.tipo, eu.genero)} de ${nomeDaPessoa(rel.outro)}`;

export const RelacionamentoService = {
  minhaSituacao: async (): Promise<SituacaoRelacionamento> => {
    const { data, error } = await supabase.rpc('relacionamento_meu');
    if (error) throw new Error(error.message);
    const d = (data || {}) as Partial<SituacaoRelacionamento>;
    return { atual: d.atual ?? null, enviado: d.enviado ?? null, recebidos: d.recebidos ?? [] };
  },

  solicitar: async (emailOuNickname: string, tipo: TipoRelacionamento) => {
    const { error } = await supabase.rpc('relacionamento_solicitar', { p_alvo: emailOuNickname.trim(), p_tipo: tipo });
    if (error) throw new Error(error.message);
  },

  responder: async (id: string, aceitar: boolean) => {
    const { error } = await supabase.rpc('relacionamento_responder', { p_id: id, p_aceitar: aceitar });
    if (error) throw new Error(error.message);
  },

  // Cancela o pedido enviado ou remove o cônjuge
  remover: async (id: string) => {
    const { error } = await supabase.rpc('relacionamento_remover', { p_id: id });
    if (error) throw new Error(error.message);
  },
};
