import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ItemIcone } from './ItemIcone';
import type { ItemJogo } from '../../services/ItemService';

interface Props {
  itens: ItemJogo[];
  selecionados: Set<string> | string[];
  onAlternar: (item: ItemJogo) => void;
  desabilitado?: boolean;
  vazio?: string;
}

// Grade de botões quadrados (ícone + nome). Quebra linha sozinha conforme a largura da tela.
// O botão selecionado fica aceso (rosa).
export function GradeItens({ itens, selecionados, onAlternar, desabilitado, vazio }: Props) {
  const marcados = selecionados instanceof Set ? selecionados : new Set(selecionados);
  if (!itens.length) return <Text style={styles.vazio}>{vazio ?? 'Nenhum item cadastrado.'}</Text>;
  return (
    <View style={styles.grade}>
      {itens.map(item => {
        const ativo = marcados.has(item.id);
        return (
          <TouchableOpacity
            key={item.id}
            style={[styles.botao, ativo && styles.ativo]}
            onPress={() => onAlternar(item)}
            disabled={desabilitado}
            activeOpacity={0.75}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: ativo, disabled: desabilitado }}
            accessibilityLabel={item.nome}
          >
            <ItemIcone item={item} tamanho={34} cor={ativo ? '#fff' : '#bbb'} />
            <Text style={[styles.nome, ativo && styles.nomeAtivo]} numberOfLines={2}>{item.nome}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  botao: {
    width: 84, height: 84, borderRadius: 12, backgroundColor: '#1E1E1E', borderWidth: 1, borderColor: '#333',
    alignItems: 'center', justifyContent: 'center', padding: 6, gap: 4,
  },
  ativo: {
    backgroundColor: '#e91e63', borderColor: '#ff80ab',
    boxShadow: '0 0 10px 1px rgba(233,30,99,0.6)',
  },
  nome: { color: '#aaa', fontSize: 11, textAlign: 'center', lineHeight: 13 },
  nomeAtivo: { color: '#fff', fontWeight: 'bold' },
  vazio: { color: '#888', fontSize: 13 },
});
