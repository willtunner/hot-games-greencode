export type Papel = 'homem' | 'mulher';
export type Formato = 'casal' | 'trisal' | 'casais';

export const VAGAS: Record<Formato, number> = { casal: 2, trisal: 3, casais: 4 };
export const PAPEIS_PADRAO: Papel[] = ['homem', 'mulher', 'mulher', 'homem'];

interface Participante {
  id?: string;
  nickname: string;
  genero: string;
}

const TAG = /\[\s*P([1-4])\s*\]/gi;

// Maior número de tag usado no texto ([P3] => 3)
export const maiorTag = (texto: string) =>
  Math.max(0, ...Array.from(texto.matchAll(TAG), m => Number(m[1])));

// Nomes de quem ganha os pontos da carta
export const nomesQuePontuam = (
  jogadores: Participante[], papeis?: Papel[] | null, pontuam?: number[], elenco?: string[] | null,
) => (pontuam ?? []).map(n => preencherTags(`[P${n}]`, jogadores, papeis, elenco)).join(', ');

// Troca [P1], [P2]... pelos nomes.
// Com "elenco" (sorteado pelo banco conforme gênero, casais e localização): P1 = elenco[0], P2 = elenco[1]...
// Sem elenco (cartas antigas): cada vaga pega a próxima pessoa da sala com o gênero pedido, na ordem da sala.
// Assim todos os aparelhos mostram os mesmos nomes.
export const preencherTags = (texto: string, jogadores: Participante[], papeis?: Papel[] | null, elenco?: string[] | null) => {
  if (elenco?.length) {
    return texto.replace(TAG, (_, n) => jogadores.find(j => j.id === elenco[Number(n) - 1])?.nickname || 'outra pessoa');
  }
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
