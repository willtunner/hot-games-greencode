import { AMARELO_NEON, AZUL_NEON, ROSA_NEON } from '../neon';

/** Cor do jogador na partida: amarelo para quem criou, azul para homem, rosa para mulher. */
export const corDoJogador = (dono: boolean, genero?: string | null) =>
  dono ? AMARELO_NEON : genero?.toLowerCase() === 'homem' ? AZUL_NEON : ROSA_NEON;
