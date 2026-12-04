import React, { ReactNode } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { HotGame } from '../../services/GameService';
import type { Jogador } from '../../services/ConviteService';
import { nomesQuePontuam, preencherTags } from '../../services/tags';

export function CartaDesafio({ carta, jogadores, children }: { carta: HotGame; jogadores: Jogador[]; children?: ReactNode }) {
  const texto = (t: string) => preencherTags(t, jogadores, carta.papeis);
  const ganham = nomesQuePontuam(jogadores, carta.papeis, carta.pontuam);

  return (
    <View style={styles.carta}>
      {!!carta.imagem && <Image source={{ uri: carta.imagem }} style={styles.imagem} resizeMode="cover" />}
      <View style={styles.corpo}>
        <View style={styles.etiquetas}>
          <Text style={styles.nivel}>{carta.nivel?.toUpperCase()}</Text>
          <Text style={styles.pontos}>+{carta.pontos ?? 0} pts</Text>
        </View>
        <Text style={styles.titulo}>{texto(carta.titulo)}</Text>
        <Text style={styles.descricao}>{texto(carta.descricao)}</Text>
        {!!ganham && <Text style={styles.ganham}>Ganha os pontos: {ganham}</Text>}
        {!!carta.itens?.length && <Text style={styles.itens}>Você vai precisar de: {carta.itens.join(', ')}</Text>}
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  carta: { flexGrow: 1, flexBasis: 250, backgroundColor: '#1E1E1E', borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: '#333' },
  imagem: { width: '100%', height: 140 },
  corpo: { flex: 1, padding: 16 },
  etiquetas: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  nivel: { color: '#777', fontSize: 11, fontWeight: 'bold', letterSpacing: 1.5 },
  pontos: { color: '#e91e63', fontSize: 14, fontWeight: 'bold' },
  titulo: { color: '#fff', fontSize: 19, fontWeight: 'bold', marginBottom: 6 },
  descricao: { color: '#b5b5b5', fontSize: 14, lineHeight: 20, flexGrow: 1 },
  ganham: { color: '#e91e63', fontSize: 13, fontWeight: 'bold', marginTop: 10 },
  itens: { color: '#888', fontSize: 12, marginTop: 10 },
});