import React, { ReactNode } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { HotGame } from '../../services/GameService';
import type { Jogador } from '../../services/ConviteService';
import { nomesQuePontuam, preencherTags } from '../../services/tags';
import { useItensJogo } from '../../hooks/useItensJogo';
import { ItemIcone } from '../itens/ItemIcone';

export function CartaDesafio({ carta, jogadores, meuId, children }: { carta: HotGame; jogadores: Jogador[]; meuId?: string | null; children?: ReactNode }) {
  const texto = (t: string) => preencherTags(t, jogadores, carta.papeis, carta.elenco);
  // Para quem é o desafio: uma pessoa ("Indicado para Rachel"), o casal ou todos
  const nome = (id: string) => (id === meuId ? 'você' : jogadores.find(j => j.id === id)?.nickname || 'alguém');
  const alvo = carta.alvo;
  const paraQuem = !alvo ? null
    : alvo.tipo === 'pessoa' ? `Indicado para ${nome(alvo.ids[0])}`
      : alvo.tipo === 'casal' ? `Indicado para o casal: ${alvo.ids.map(nome).join(' e ')}`
        : 'Para todos';
  const ganham = alvo && alvo.tipo !== 'grupo'
    ? alvo.ids.map(nome).join(', ')
    : nomesQuePontuam(jogadores, carta.papeis, carta.pontuam, carta.elenco);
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
        {!!paraQuem && (
          <View style={styles.paraQuem}>
            <Text style={styles.paraQuemTexto} numberOfLines={2}>🎯 {paraQuem}</Text>
          </View>
        )}
        <Text style={styles.titulo}>{texto(carta.titulo)}</Text>
        <Text style={styles.descricao}>{texto(carta.descricao)}</Text>
        {!!ganham && <Text style={styles.ganham}>Ganha os pontos: {ganham}</Text>}
        {usados.length > 0 && (
          <View style={styles.usados}>
            <Text style={styles.usadosTitulo}>ITENS/LUGARES USADOS</Text>
            <View style={styles.usadosLista}>
              {usados.map(item => (
                <View key={item.id} style={styles.usado} accessibilityLabel={item.nome}>
                  <ItemIcone item={item} tamanho={26} cor="#FF8FB5" />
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

// Visual neon: vidro escuro com borda rosa suave
const styles = StyleSheet.create({
  carta: {
    flexGrow: 1, flexBasis: 250, backgroundColor: 'rgba(28, 18, 24, 0.85)', borderRadius: 18, overflow: 'hidden',
    borderWidth: 1.5, borderColor: 'rgba(255, 46, 121, 0.55)', boxShadow: '0 0 18px rgba(255, 46, 121, 0.2)',
  },
  imagem: { width: '100%', height: 140 },
  corpo: { flex: 1, padding: 18 },
  etiquetas: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  esquerda: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1, flexWrap: 'wrap' },
  pedeFoto: {
    color: '#fff', backgroundColor: 'rgba(255, 0, 85, 0.85)', fontSize: 11, fontWeight: 'bold',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden',
  },
  pedeChat: { backgroundColor: 'rgba(124, 77, 255, 0.9)' },
  nivel: { color: '#9A8A92', fontSize: 13, fontWeight: 'bold', letterSpacing: 2 },
  pontos: { color: '#FF2E79', fontSize: 17, fontWeight: 'bold' },
  titulo: { color: '#fff', fontSize: 22, fontWeight: 'bold', marginBottom: 8 },
  paraQuem: {
    alignSelf: 'flex-start', marginBottom: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12,
    backgroundColor: 'rgba(255, 46, 121, 0.14)', borderWidth: 1, borderColor: 'rgba(255, 46, 121, 0.55)',
  },
  paraQuemTexto: { color: '#FFB3CF', fontSize: 13.5, fontWeight: 'bold' },
  descricao: { color: '#C8B8C0', fontSize: 16, lineHeight: 23, flexGrow: 1 },
  ganham: { color: '#FF2E79', fontSize: 14, fontWeight: 'bold', marginTop: 12 },
  itens: { color: '#9A8A92', fontSize: 12, marginTop: 10 },
  usados: {
    marginTop: 14, backgroundColor: 'rgba(255, 255, 255, 0.03)', borderRadius: 12,
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.10)', padding: 10,
  },
  usadosTitulo: { color: '#9A8A92', fontSize: 11, fontWeight: 'bold', letterSpacing: 1.2, marginBottom: 8 },
  usadosLista: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  usado: { width: 64, alignItems: 'center', gap: 4 },
  usadoNome: { color: '#D9CDD3', fontSize: 10, textAlign: 'center', lineHeight: 12 },
});
