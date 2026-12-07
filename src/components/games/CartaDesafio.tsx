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
      {/* Desafio que pede foto: ícone de câmera no canto do card */}
      {!!carta.solicitar_camera && (
        <View style={styles.selo} accessibilityLabel="Este desafio pede foto">
          <Text style={styles.seloIcone}>📷</Text>
        </View>
      )}
      <View style={styles.corpo}>
        <View style={styles.etiquetas}>
          <View style={styles.esquerda}>
            <Text style={styles.nivel}>{carta.nivel?.toUpperCase()}</Text>
            {!!carta.solicitar_camera && <Text style={styles.pedeFoto}>📷 PEDE FOTO</Text>}
          </View>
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
  etiquetas: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  esquerda: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  pedeFoto: {
    color: '#fff', backgroundColor: '#e91e63', fontSize: 11, fontWeight: 'bold',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden',
  },
  selo: {
    position: 'absolute', top: 10, right: 10, zIndex: 2, width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(233,30,99,0.95)', alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: '#fff',
  },
  seloIcone: { fontSize: 20 },
  nivel: { color: '#777', fontSize: 11, fontWeight: 'bold', letterSpacing: 1.5 },
  pontos: { color: '#e91e63', fontSize: 14, fontWeight: 'bold' },
  titulo: { color: '#fff', fontSize: 19, fontWeight: 'bold', marginBottom: 6 },
  descricao: { color: '#b5b5b5', fontSize: 14, lineHeight: 20, flexGrow: 1 },
  ganham: { color: '#e91e63', fontSize: 13, fontWeight: 'bold', marginTop: 10 },
  itens: { color: '#888', fontSize: 12, marginTop: 10 },
});