import React from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ROSA_NEON } from './estilosNeon';

export const AMARELO_NEON = '#F5C518';

interface Props {
  children: React.ReactNode;
  /** Borda rosa com brilho (ex.: vaga esperando alguém) */
  destaque?: boolean;
  /** Borda e brilho amarelos (ex.: cartão de quem criou a partida) */
  dourado?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Cartão de vidro escuro no padrão neon (formulários, participantes, listas). */
export function CartaoNeon({ children, destaque, dourado, style }: Props) {
  return (
    <View style={[styles.cartao, destaque && styles.destaque, dourado && styles.dourado, style]}>
      {/* Reflexo rosado no canto superior esquerdo */}
      <LinearGradient
        colors={
          dourado ? ['rgba(250, 204, 21, 0.13)', 'rgba(250, 204, 21, 0)']
            : destaque ? ['rgba(255, 0, 85, 0.12)', 'rgba(255, 0, 85, 0)']
              : ['rgba(255, 255, 255, 0.04)', 'rgba(255, 255, 255, 0)']
        }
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
  dourado: {
    backgroundColor: 'rgba(30, 24, 14, 0.85)',
    borderWidth: 2,
    borderColor: AMARELO_NEON,
    boxShadow: '0 0 22px 2px rgba(250, 204, 21, 0.4)',
  },
});
