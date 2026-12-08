import React from 'react';
import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GRADIENTE_ATIVO, REFLEXO_VIDRO, type VisualNeon } from './estilosNeon';

/** Camada de fundo do botão neon: gradiente vibrante (ativo) ou reflexo de vidro (normal/destaque). */
export function FundoBotaoNeon({ visual, raio }: { visual: VisualNeon; raio: number }) {
  const ativo = visual === 'ativo';
  return (
    <LinearGradient
      colors={ativo ? GRADIENTE_ATIVO : REFLEXO_VIDRO}
      start={{ x: 0, y: 0 }}
      end={ativo ? { x: 1, y: 1 } : { x: 0, y: 1 }}
      style={[StyleSheet.absoluteFill, { borderRadius: raio }]}
      pointerEvents="none"
    />
  );
}
