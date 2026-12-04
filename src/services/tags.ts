export type Papel = 'homem' | 'mulher';
export type Formato = 'casal' | 'trisal' | 'casais';

export const VAGAS: Record<Formato, number> = { casal: 2, trisal: 3, casais: 4 };
export const PAPEIS_PADRAO: Papel[] = ['homem', 'mulher', 'mulher', 'homem'];

interface Participante {
  nickname: string;
  genero: string;
}

const TAG = /\[\s*P([1-4])\s*\]/gi;

// Maior número de tag usado no texto ([P3] => 3)
export const maiorTag = (texto: string) =>
  Math.max(0, ...Array.from(texto.matchAll(TAG), m => Number(m[1])));

// Troca [P1], [P2]... pelos nomes. Cada vaga pega a próxima pessoa da sala com o gênero pedido,
// na ordem da sala, então todos os aparelhos mostram os mesmos nomes.
// Nomes de quem ganha os pontos da carta
export const nomesQuePontuam = (jogadores: Participante[], papeis?: Papel[] | null, pontuam?: number[]) =>
  (pontuam ?? []).map(n => preencherTags(`[P${n}]`, jogadores, papeis)).join(', ');

export const preencherTags = (texto: string, jogadores: Participante[], papeis?: Papel[] | null) => {
  const livres = [...jogadores];
  const nomes = [0, 1, 2, 3].map(i => {
    const papel = papeis?.[i];
    // Cartas antigas, sem papéis definidos, seguem a ordem da sala
    if (!papeis?.length) return jogadores[i]?.nickname || 'outra pessoa';
    const posicao = livres.findIndex(j => j.genero?.toLowerCase() === papel);
    if (papel && posicao >= 0) return livres.splice(posicao, 1)[0].nickname;
    return papel === 'homem' ? 'outro homem' : papel === 'mulher' ? 'outra mulher' : 'outra pessoa';
  });
  return texto.replace(TAG, (_, n) => nomes[Number(n) - 1]);
};
