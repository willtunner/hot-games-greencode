import React from 'react';
import { Image, ImageStyle, StyleProp, Text, View } from 'react-native';
import { ICONES_ITENS } from '../../constants/iconesItens';
import type { ItemJogo } from '../../services/ItemService';

interface Props {
  item: Pick<ItemJogo, 'icone' | 'icone_url' | 'nome'>;
  tamanho?: number;
  cor?: string; // cor do traço do ícone (vale para os do app e para os enviados pelo admin)
  style?: StyleProp<ImageStyle>;
}

// Mostra o ícone do brinquedo/lugar, do app ou enviado pelo admin, sempre pintado na cor pedida,
// para todos ficarem iguais (traço colorido sobre fundo transparente)
export function ItemIcone({ item, tamanho = 36, cor = '#fff', style }: Props) {
  const local = item.icone ? ICONES_ITENS[item.icone] : undefined;
  if (local) {
    return <Image source={local} style={[{ width: tamanho, height: tamanho, tintColor: cor }, style]} resizeMode="contain" />;
  }
  if (item.icone_url) {
    return <Image source={{ uri: item.icone_url }} style={[{ width: tamanho, height: tamanho, tintColor: cor }, style]} resizeMode="contain" />;
  }
  // Sem ícone: primeira letra do nome
  return (
    <View style={{ width: tamanho, height: tamanho, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: cor, fontSize: tamanho * 0.55, fontWeight: 'bold' }}>{item.nome?.[0]?.toUpperCase() || '?'}</Text>
    </View>
  );
}
