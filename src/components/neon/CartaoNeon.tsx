import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ROSA_NEON } from './estilosNeon';

interface Props {
  children: React.ReactNode;
  /** Borda rosa com brilho (ex.: vaga esperando alguém) */
  destaque?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Cartão de vidro escuro no padrão neon (formulários, participantes, listas). */
export function CartaoNeon({ children, destaque, style }: Props) {
  return (
    <View style={[styles.cartao, destaque && styles.destaque, style]}>
      {/* Reflexo rosado no canto superior esquerdo */}
      <LinearGradient
        colors={destaque ? ['rgba(255, 0, 85, 0.12)', 'rgba(255, 0, 85, 0)'] : ['rgba(255, 255, 255, 0.04)', 'rgba(255, 255, 255, 0)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 0.7 }}
        style={[StyleSheet.absoluteFill, { borderRadius: 16 }]}
        pointerEvents="none"
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  cartao: {
    backgroundColor: 'rgba(22, 16, 20, 0.78)',
    borderRadius: 17,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    padding: 22,
    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.35)',
  },
  destaque: {
    borderWidth: 1.5,
    borderColor: ROSA_NEON,
    boxShadow: '0 0 22px 2px rgba(255, 46, 121, 0.35)',
  },
});
