import React, { useState } from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

interface Props {
  children: React.ReactNode;
  /** Largura mínima de cada item; abaixo disso, quebra para a linha de baixo */
  larguraMinima?: number;
  /** Espaço entre os itens */
  espaco?: number;
  /** Limite de colunas (padrão: quantidade de itens) */
  maxColunas?: number;
  /** Alinhamento dos itens que sobram na última linha (padrão: centro) */
  alinhar?: 'centro' | 'inicio';
  style?: StyleProp<ViewStyle>;
}

/**
 * Grade responsiva com itens do MESMO tamanho:
 * lado a lado quando cabe (web/tablet) e um embaixo do outro no celular estreito.
 */
export function GradeNeon({ children, larguraMinima = 220, espaco = 16, maxColunas, alinhar = 'centro', style }: Props) {
  const [largura, setLargura] = useState(0);
  const itens = React.Children.toArray(children).filter(Boolean);

  const limite = Math.max(1, Math.min(maxColunas ?? itens.length, itens.length));
  const cabem = Math.floor((largura + espaco) / (larguraMinima + espaco));
  const colunas = largura ? Math.max(1, Math.min(limite, cabem)) : 1;
  const larguraItem = largura ? Math.floor((largura - espaco * (colunas - 1)) / colunas) : undefined;

  return (
    <View
      onLayout={(e) => setLargura(e.nativeEvent.layout.width)}
      style={[styles.grade, { gap: espaco, justifyContent: alinhar === 'inicio' ? 'flex-start' : 'center' }, style]}
    >
      {itens.map((item, i) => (
        <View key={(item as React.ReactElement).key ?? i} style={{ width: larguraItem ?? '100%', flexDirection: 'row' }}>
          {item}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grade: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
});
