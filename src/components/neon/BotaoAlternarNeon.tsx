import React from 'react';
import { Pressable, StyleSheet, type AccessibilityRole, type AccessibilityState, type StyleProp, type ViewStyle } from 'react-native';
import { CURSOR_WEB, ESTILO_NEON } from './estilosNeon';
import { FundoBotaoNeon } from './FundoBotaoNeon';
import { useInteracaoNeon } from './useInteracaoNeon';

interface Props {
  children: React.ReactNode;
  onPress: () => void;
  /** Opção escolhida: degradê rosa com brilho */
  ativo?: boolean;
  desabilitado?: boolean;
  raio?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  /** Ex.: 'checkbox' para opções que marcam/desmarcam */
  accessibilityRole?: AccessibilityRole;
  accessibilityState?: AccessibilityState;
}

/**
 * Botão de opção retangular no padrão neon (seleções de formulário: nível, formato, ELE/ELA...).
 * Normal = vidro escuro | mouse por cima/segurando = borda rosa com brilho | escolhido = degradê rosa.
 */
export function BotaoAlternarNeon({ children, onPress, ativo, desabilitado, raio = 12, style, accessibilityLabel, accessibilityRole = 'button', accessibilityState }: Props) {
  const { visual, props } = useInteracaoNeon(onPress, { selecionado: ativo, desabilitado });
  return (
    <Pressable
      {...props}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState ?? { selected: !!ativo, disabled: !!desabilitado }}
      style={[styles.base, { borderRadius: raio }, ESTILO_NEON[visual], CURSOR_WEB, style]}
    >
      <FundoBotaoNeon visual={visual} raio={raio} />
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
