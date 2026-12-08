// Identidade visual do app (mesma da tela inicial): fundo preto profundo,
// vidro escuro translúcido e rosa neon com brilho.
export const CORES = {
  fundo: '#090608',
  fundoEscuro: '#0D080B',

  // Vidro (cards, botões no estado normal)
  vidro: 'rgba(28, 22, 26, 0.78)',
  vidroForte: 'rgba(24, 16, 21, 0.96)', // modais
  vidroClaro: 'rgba(255, 255, 255, 0.06)', // botões secundários
  bordaVidro: 'rgba(255, 255, 255, 0.14)',
  campo: 'rgba(10, 6, 9, 0.65)', // fundo de inputs

  // Rosa neon
  rosa: '#FF0055',
  rosaTexto: '#FF4F8B', // rosa legível em textos
  rosaBorda: '#FF2E79',
  rosaBotao: '#E8174F',
  gradienteAtivo: ['#FF0055', '#E11D48', '#C80E4B'] as const,
  bordaAtiva: 'rgba(255, 170, 200, 0.6)',

  vinho: '#3D081C',
  dourado: '#FFB800',
  verde: '#10B981',
  perigo: '#BE123C',
  overlay: 'rgba(9, 6, 8, 0.88)',

  texto: '#FFFFFF',
  textoSuave: '#B9A9B1',
  textoApagado: '#8A7A82',
};

// Brilhos (boxShadow funciona na web e no Android/iOS com a nova arquitetura)
export const BRILHO = {
  rosa: '0 0 18px rgba(255, 0, 85, 0.45)',
  rosaForte: '0 0 26px 2px rgba(255, 0, 85, 0.6)',
  borda: '0 0 18px 1px rgba(255, 46, 121, 0.55), inset 0 0 14px rgba(255, 46, 121, 0.18)',
  verde: '0 0 8px 2px rgba(16, 185, 129, 0.7)',
};

// Pedaços de estilo prontos
export const VIDRO = {
  backgroundColor: CORES.vidro,
  borderWidth: 1,
  borderColor: CORES.bordaVidro,
} as const;
