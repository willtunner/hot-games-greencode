export type Genero = 'homem' | 'mulher';
export type Orientacao = 'hetero' | 'bi' | 'trans' | 'outro';

// Classe abstrata base para qualquer participante do jogo
export abstract class ParticipanteBase {
  constructor(
    public nome: string,
    public genero: Genero,
    public orientacao: Orientacao
  ) {}

  // Método abstrato que deverá ser implementado pelas classes filhas
  abstract podeInteragirCom(outro: ParticipanteBase): boolean;
}

// Classe para Homens (pode ser estendida para Trio, etc)
export class Homem extends ParticipanteBase {
  constructor(nome: string, orientacao: Orientacao) {
    super(nome, 'homem', orientacao);
  }

  // Regra: Hetero só interage com mulher. Bi interage com qualquer um.
  podeInteragirCom(outro: ParticipanteBase): boolean {
    if (this.orientacao === 'hetero') return outro.genero === 'mulher';
    return true; 
  }
}

// Classe para Mulheres
export class Mulher extends ParticipanteBase {
  constructor(nome: string, orientacao: Orientacao) {
    super(nome, 'mulher', orientacao);
  }

  // Regra: Hetero só interage com homem. Bi interage com qualquer um.
  podeInteragirCom(outro: ParticipanteBase): boolean {
    if (this.orientacao === 'hetero') return outro.genero === 'homem';
    return true;
  }
}