import React from 'react';
import { View, StyleSheet } from 'react-native';

// Ícone de olho desenhado com Views (funciona igual no celular e na web, sem biblioteca).
// aberto = senha à mostra; fechado = olho riscado (senha escondida)
export function OlhoSenha({ aberto, cor = '#888', tamanho = 22 }: { aberto: boolean; cor?: string; tamanho?: number }) {
  const altura = tamanho * 0.62;
  const pupila = tamanho * 0.32;
  return (
    <View style={{ width: tamanho, height: tamanho, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={[
          styles.olho,
          { width: tamanho, height: altura, borderRadius: tamanho / 2, borderColor: cor, borderWidth: Math.max(1.5, tamanho / 12) },
        ]}
      >
        <View style={{ width: pupila, height: pupila, borderRadius: pupila / 2, backgroundColor: cor }} />
      </View>
      {!aberto && (
        <View
          style={[
            styles.risco,
            { width: tamanho * 1.15, height: Math.max(2, tamanho / 10), backgroundColor: cor, borderRadius: tamanho / 10 },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  olho: { alignItems: 'center', justifyContent: 'center' },
  risco: { position: 'absolute', transform: [{ rotate: '-35deg' }] },
});
