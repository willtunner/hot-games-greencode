import React from 'react';
import { View, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * Fundo da tela inicial: preto profundo com halos suaves nos cantos
 * (vinho e rosa, com toques sutis de dourado e verde), como na referência.
 * Os halos são camadas de gradiente transparente, que funcionam igual na web e no celular.
 */
export function FundoHome() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Base escura */}
      <LinearGradient colors={['#0D080B', '#090608', '#0B0709']} style={StyleSheet.absoluteFill} />

      {/* Canto superior direito: vinho/rosa */}
      <LinearGradient
        colors={['rgba(255, 42, 122, 0.20)', 'rgba(61, 8, 28, 0.35)', 'rgba(9, 6, 8, 0)']}
        locations={[0, 0.25, 0.6]}
        start={{ x: 1, y: 0 }}
        end={{ x: 0.35, y: 0.55 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Canto inferior esquerdo: rosa vibrante */}
      <LinearGradient
        colors={['rgba(255, 0, 85, 0.22)', 'rgba(61, 8, 28, 0.30)', 'rgba(9, 6, 8, 0)']}
        locations={[0, 0.3, 0.65]}
        start={{ x: 0, y: 1 }}
        end={{ x: 0.6, y: 0.4 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Halos difusos (brilho suave) */}
      <View style={[styles.halo, styles.haloRosa]} />
      <View style={[styles.halo, styles.haloVinho]} />
      <View style={[styles.halo, styles.haloDourado]} />
      <View style={[styles.halo, styles.haloVerde]} />
    </View>
  );
}

// Pontos minúsculos com sombra enorme = brilho difuso
const styles = StyleSheet.create({
  halo: { position: 'absolute', width: 4, height: 4, borderRadius: 2 },
  haloRosa: { left: '6%', bottom: '8%', backgroundColor: 'rgba(255,0,85,0.25)', boxShadow: '0 0 180px 120px rgba(255, 0, 85, 0.10)' },
  haloVinho: { right: '8%', top: '6%', backgroundColor: 'rgba(61,8,28,0.4)', boxShadow: '0 0 200px 140px rgba(110, 14, 52, 0.22)' },
  haloDourado: { right: '14%', bottom: '18%', backgroundColor: 'rgba(255,184,0,0.15)', boxShadow: '0 0 140px 70px rgba(255, 184, 0, 0.04)' },
  haloVerde: { left: '14%', top: '22%', backgroundColor: 'rgba(16,185,129,0.15)', boxShadow: '0 0 140px 60px rgba(16, 185, 129, 0.03)' },
});
