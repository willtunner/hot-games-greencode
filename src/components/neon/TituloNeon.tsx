import React from 'react';
import { View, Text, Image, StyleSheet, type ImageSourcePropType, type StyleProp, type ViewStyle } from 'react-native';
import { SOMBRA_TITULO } from './estilosNeon';

interface Props {
  titulo: string;
  /** Ícone neon acima do título (opcional) */
  icone?: ImageSourcePropType;
  proporcaoIcone?: number;
  alturaIcone?: number;
  subtitulo?: string;
  style?: StyleProp<ViewStyle>;
}

/** Cabeçalho das telas neon: ícone centralizado + título branco com brilho rosa. */
export function TituloNeon({ titulo, icone, proporcaoIcone = 1, alturaIcone = 80, subtitulo, style }: Props) {
  return (
    <View style={[styles.caixa, style]}>
      {icone && (
        <Image
          source={icone}
          style={{ width: alturaIcone * proporcaoIcone, height: alturaIcone, marginBottom: 14 }}
          resizeMode="contain"
        />
      )}
      <Text style={styles.titulo} accessibilityRole="header">{titulo}</Text>
      {!!subtitulo && <Text style={styles.subtitulo}>{subtitulo}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: { alignItems: 'center', marginBottom: 32 },
  titulo: {
    color: '#fff',
    fontSize: 28,
    fontWeight: 'bold',
    textAlign: 'center',
    textShadowColor: SOMBRA_TITULO,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 14,
  },
  subtitulo: { color: '#B9A9B1', fontSize: 15, textAlign: 'center', marginTop: 8 },
});
