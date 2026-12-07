// Ícones de brinquedos e lugares que já vêm dentro do app (assets/icones).
// A tabela itens_jogo guarda o nome do ícone (ex.: 'algema') na coluna 'icone'.
/* eslint-disable @typescript-eslint/no-require-imports */
export const ICONES_ITENS: Record<string, number> = {
  'algema': require('../../assets/icones/itens/algema.png'),
  'anel': require('../../assets/icones/itens/anel.png'),
  'capa-peniana': require('../../assets/icones/itens/capa-peniana.png'),
  'chicote': require('../../assets/icones/itens/chicote.png'),
  'cubos-de-gelo': require('../../assets/icones/itens/cubos-de-gelo.png'),
  'dildo': require('../../assets/icones/itens/dildo.png'),
  'dildo-duplo': require('../../assets/icones/itens/dildo-duplo.png'),
  'lubrificante': require('../../assets/icones/itens/lubrificante.png'),
  'mandibula': require('../../assets/icones/itens/mandibula.png'),
  'mascarar': require('../../assets/icones/itens/mascarar.png'),
  'micangas': require('../../assets/icones/itens/micangas.png'),
  'ovo': require('../../assets/icones/itens/ovo.png'),
  'pena': require('../../assets/icones/itens/pena.png'),
  'plug-anal': require('../../assets/icones/itens/plug-anal.png'),
  'roupa-de-baixo': require('../../assets/icones/itens/roupa-de-baixo.png'),
  'velas': require('../../assets/icones/itens/velas.png'),
  'venda': require('../../assets/icones/itens/venda.png'),
  'vibrador': require('../../assets/icones/itens/vibrador.png'),
  'vibrador2': require('../../assets/icones/itens/vibrador2.png'),
  'cadeira-de-madeira': require('../../assets/icones/lugares/cadeira-de-madeira.png'),
  'cadeira-mesa': require('../../assets/icones/lugares/cadeira-mesa.png'),
  'cama': require('../../assets/icones/lugares/cama.png'),
  'colchao-de-ar': require('../../assets/icones/lugares/colchao-de-ar.png'),
  'lava-jato': require('../../assets/icones/lugares/lava-jato.png'),
  'mesa': require('../../assets/icones/lugares/mesa.png'),
  'sofa': require('../../assets/icones/lugares/sofa.png'),
};

export const NOMES_ICONES = Object.keys(ICONES_ITENS);
