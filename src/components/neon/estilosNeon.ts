import { Platform, StyleSheet } from 'react-native';

/**
 * Visual neon compartilhado (o mesmo dos botões da tela inicial).
 * Use estes estilos em qualquer botão novo para manter os 3 estados iguais:
 *  - normal   → vidro escuro translúcido, borda fina clara
 *  - destaque → borda rosa brilhante com glow (mouse por cima / segurando no celular)
 *  - ativo    → gradiente rosa choque → vermelho com glow (clicando / selecionado)
 */
export type VisualNeon = 'normal' | 'destaque' | 'ativo';

export const WEB = Platform.OS === 'web';

// Cores do gradiente do estado ativo (precisa de pelo menos 2 cores)
export const GRADIENTE_ATIVO = ['#FF0055', '#E11D48', '#C80E4B'] as const;
// Reflexo de vidro no topo do botão (normal e destaque)
export const REFLEXO_VIDRO = ['rgba(255,255,255,0.07)', 'rgba(255,255,255,0)'] as const;

export const ROSA_NEON = '#FF2E79';
export const SOMBRA_TITULO = 'rgba(255, 0, 85, 0.45)';

export const ESTILO_NEON = StyleSheet.create({
  normal: {
    backgroundColor: 'rgba(28, 22, 26, 0.78)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  destaque: {
    backgroundColor: 'rgba(30, 14, 22, 0.9)',
    borderColor: ROSA_NEON,
    boxShadow: '0 0 18px 1px rgba(255, 46, 121, 0.55), inset 0 0 14px rgba(255, 46, 121, 0.18)',
  },
  ativo: {
    backgroundColor: '#E11D48',
    borderColor: 'rgba(255, 170, 200, 0.75)',
    boxShadow: '0 0 24px 2px rgba(255, 0, 85, 0.55)',
  },
});

export const CURSOR_WEB = (WEB ? { cursor: 'pointer' } : {}) as any;
