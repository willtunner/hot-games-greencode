import React from 'react';
import { View, Image, StyleSheet, useWindowDimensions } from 'react-native';
import { IMAGENS_HOME } from './imagensHome';

/**
 * Topo da tela inicial: corações neon à esquerda e o título "Jogo de Casais" à direita,
 * centralizados. O tamanho acompanha a largura da tela (até um limite).
 */
export function CabecalhoHome() {
  const { width } = useWindowDimensions();
  const largura = Math.min(width - 48, 360); // mesma largura máxima dos botões
  const coracoes = largura * 0.34;
  const titulo = largura * 0.6;

  return (
    <View style={styles.linha} accessibilityRole="header" accessibilityLabel="Jogo de Casais">
      <Image source={IMAGENS_HOME.coracoes} style={{ width: coracoes, height: coracoes }} resizeMode="contain" />
      {/* Altura calculada (na web o aspectRatio da imagem não é respeitado e sobrava espaço) */}
      <Image
        source={IMAGENS_HOME.titulo}
        style={{ width: titulo, height: titulo / IMAGENS_HOME.proporcaoTitulo }}
        resizeMode="contain"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 18 },
});
