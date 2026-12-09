import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { ItemIcone } from './ItemIcone';
import type { ItemJogo } from '../../services/ItemService';

interface Props {
  itens: ItemJogo[];
  selecionados: Set<string> | string[];
  onAlternar: (item: ItemJogo) => void;
  desabilitado?: boolean;
  vazio?: string;
  /** quadrado = ícone em cima e nome embaixo (padrão) | pilula = ícone e nome lado a lado (ex.: lugares) */
  formato?: 'quadrado' | 'pilula';
}

const TAMANHO = 84; // cada botão é sempre 84 x 84
const ESPACO = 8;
const COR_ICONE = '#FF8FB5'; // ícones em rosa neon (marcados ou não)
const CURSOR = (Platform.OS === 'web' ? { cursor: 'pointer' } : {}) as any;

// Grade de botões quadrados (ícone + nome), sempre do mesmo tamanho.
// Cabem quantas colunas a largura permitir (3, 4, ...) e o bloco fica centralizado na tela.
// O botão selecionado fica aceso (rosa).
export function GradeItens({ itens, selecionados, onAlternar, desabilitado, vazio, formato = 'quadrado' }: Props) {
  const marcados = selecionados instanceof Set ? selecionados : new Set(selecionados);
  const [largura, setLargura] = useState(0);
  if (!itens.length) return <Text style={styles.vazio}>{vazio ?? 'Nenhum item cadastrado.'}</Text>;

  // Pílulas: quebram linha naturalmente, alinhadas à esquerda
  if (formato === 'pilula') {
    return (
      <View style={styles.pilulas}>
        {itens.map(item => {
          const ativo = marcados.has(item.id);
          return (
            <Pressable
              key={item.id}
              onPress={() => onAlternar(item)}
              disabled={desabilitado}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: ativo, disabled: desabilitado }}
              accessibilityLabel={item.nome}
              style={({ hovered, pressed }: any) => [styles.pilula, ativo && styles.ativo, !ativo && (hovered || pressed) && styles.realce, CURSOR]}
            >
              <ItemIcone item={item} tamanho={20} cor={COR_ICONE} />
              <Text style={[styles.nomePilula, ativo && styles.nomeAtivo]}>{item.nome}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  // Largura exata das colunas que cabem; o bloco é centralizado e a última linha começa à esquerda
  const colunas = Math.max(1, Math.floor((largura + ESPACO) / (TAMANHO + ESPACO)));
  const larguraGrade = largura ? colunas * TAMANHO + (colunas - 1) * ESPACO : undefined;

  return (
    <View style={styles.area} onLayout={e => setLargura(e.nativeEvent.layout.width)}>
    <View style={[styles.grade, larguraGrade ? { width: larguraGrade } : null]}>
      {itens.map(item => {
        const ativo = marcados.has(item.id);
        return (
          <Pressable
            key={item.id}
            style={({ hovered, pressed }: any) => [styles.botao, ativo && styles.ativo, !ativo && (hovered || pressed) && styles.realce, CURSOR]}
            onPress={() => onAlternar(item)}
            disabled={desabilitado}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: ativo, disabled: desabilitado }}
            accessibilityLabel={item.nome}
          >
            <ItemIcone item={item} tamanho={34} cor={COR_ICONE} />
            <Text style={[styles.nome, ativo && styles.nomeAtivo]} numberOfLines={2}>{item.nome}</Text>
          </Pressable>
        );
      })}
    </View>
    </View>
  );
}

// Visual neon: vidro escuro; marcado = borda rosa com brilho
const styles = StyleSheet.create({
  area: { width: '100%', alignItems: 'center' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: ESPACO },
  botao: {
    width: TAMANHO, height: TAMANHO, borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.03)', borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.10)',
    alignItems: 'center', justifyContent: 'center', padding: 6, gap: 4,
  },
  ativo: {
    backgroundColor: 'rgba(255, 0, 85, 0.10)', borderColor: '#FF2E79',
    boxShadow: '0 0 12px 1px rgba(255, 46, 121, 0.55), inset 0 0 10px rgba(255, 46, 121, 0.18)',
  },
  realce: { borderColor: 'rgba(255, 46, 121, 0.5)' },
  nome: { color: '#D9CDD3', fontSize: 11.5, textAlign: 'center', lineHeight: 13 },
  nomeAtivo: { color: '#fff', fontWeight: '600' },
  pilulas: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pilula: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingHorizontal: 12, borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.03)', borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  nomePilula: { color: '#E6DADF', fontSize: 15 },
  vazio: { color: '#888', fontSize: 13 },
});
