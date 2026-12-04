import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';

export const rotuloGenero = (g?: string) =>
  g?.toLowerCase() === 'homem' ? 'Homem' : g?.toLowerCase() === 'mulher' ? 'Mulher' : g || '';

export function Avatar({ uri, nome, tamanho = 56 }: { uri?: string; nome?: string; tamanho?: number }) {
  const forma = { width: tamanho, height: tamanho, borderRadius: tamanho / 2 };
  if (uri) return <Image source={{ uri }} style={[styles.foto, forma]} />;
  return (
    <View style={[styles.foto, styles.vazio, forma]}>
      <Text style={[styles.inicial, { fontSize: tamanho * 0.4 }]}>{(nome || '?').charAt(0).toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  foto: { borderWidth: 2, borderColor: '#e91e63' },
  vazio: { backgroundColor: '#2A2A2A', alignItems: 'center', justifyContent: 'center' },
  inicial: { color: '#fff', fontWeight: 'bold' },
});