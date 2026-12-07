import React, { ReactNode } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { HotGame } from '../../services/GameService';
import type { Jogador } from '../../services/ConviteService';
import { nomesQuePontuam, preencherTags } from '../../services/tags';
import { useItensJogo } from '../../hooks/useItensJogo';
import { ItemIcone } from '../itens/ItemIcone';

export function CartaDesafio({ carta, jogadores, children }: { carta: HotGame; jogadores: Jogador[]; children?: ReactNode }) {
  const texto = (t: string) => preencherTags(t, jogadores, carta.papeis);
  const ganham = nomesQuePontuam(jogadores, carta.papeis, carta.pontuam);
  // Brinquedos e lugares que o desafio usa (brinquedos primeiro)
  const todosItens = useItensJogo(carta.itens_ids);
  const usados = todosItens
    .filter(i => carta.itens_ids?.includes(i.id))
    .sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'brinquedo' ? -1 : 1));

  return (
    <View style={styles.carta}>
      {!!carta.imagem && <Image source={{ uri: carta.imagem }} style={styles.imagem} resizeMode="cover" />}
      <View style={styles.corpo}>
        <View style={styles.etiquetas}>
          <View style={styles.esquerda}>
            <Text style={styles.nivel}>{carta.nivel?.toUpperCase()}</Text>
            {!!carta.solicitar_camera && <Text style={styles.pedeFoto}>📷 PEDE FOTO</Text>}
            {!!carta.solicitar_chat && <Text style={[styles.pedeFoto, styles.pedeChat]}>💬 PEDE MENSAGEM</Text>}
          </View>
          <Text style={styles.pontos}>+{carta.pontos ?? 0} pts</Text>
        </View>
        <Text style={styles.titulo}>{texto(carta.titulo)}</Text>
        <Text style={styles.descricao}>{texto(carta.descricao)}</Text>
        {!!ganham && <Text style={styles.ganham}>Ganha os pontos: {ganham}</Text>}
        {usados.length > 0 && (
          <View style={styles.usados}>
            <Text style={styles.usadosTitulo}>ITENS/LUGARES USADOS</Text>
            <View style={styles.usadosLista}>
              {usados.map(item => (
                <View key={item.id} style={styles.usado} accessibilityLabel={item.nome}>
                  <ItemIcone item={item} tamanho={26} cor="#ff80ab" />
                  <Text style={styles.usadoNome} numberOfLines={2}>{item.nome}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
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
  esquerda: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, flexWrap: 'wrap' },
  pedeFoto: {
    color: '#fff', backgroundColor: '#e91e63', fontSize: 11, fontWeight: 'bold',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden',
  },
  pedeChat: { backgroundColor: '#7c4dff' },
  nivel: { color: '#777', fontSize: 11, fontWeight: 'bold', letterSpacing: 1.5 },
  pontos: { color: '#e91e63', fontSize: 14, fontWeight: 'bold' },
  titulo: { color: '#fff', fontSize: 19, fontWeight: 'bold', marginBottom: 6 },
  descricao: { color: '#b5b5b5', fontSize: 14, lineHeight: 20, flexGrow: 1 },
  ganham: { color: '#e91e63', fontSize: 13, fontWeight: 'bold', marginTop: 10 },
  itens: { color: '#888', fontSize: 12, marginTop: 10 },
  usados: { marginTop: 12, backgroundColor: '#161616', borderRadius: 12, borderWidth: 1, borderColor: '#2c2c2c', padding: 10 },
  usadosTitulo: { color: '#888', fontSize: 11, fontWeight: 'bold', letterSpacing: 1.2, marginBottom: 8 },
  usadosLista: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  usado: { width: 64, alignItems: 'center', gap: 4 },
  usadoNome: { color: '#ccc', fontSize: 10, textAlign: 'center', lineHeight: 12 },
});