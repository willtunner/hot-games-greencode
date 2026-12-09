import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { CURSOR_WEB, ROSA_NEON } from './estilosNeon';

interface Opcao {
  label: string;
  valor: string;
}

interface Props {
  opcoes: Opcao[];
  valor: string;
  onChange?: (valor: string) => void;
  /** Só mostra a escolha (não deixa mudar) */
  somenteLeitura?: boolean;
  /** Pílulas menores (cartões estreitos) */
  compacto?: boolean;
}

/** Escolha única em pílulas com bolinha (radio), no padrão neon. */
export function OpcoesPilula({ opcoes, valor, onChange, somenteLeitura, compacto }: Props) {
  return (
    <View style={[styles.grupo, compacto && { gap: 7 }]} accessibilityRole="radiogroup">
      {opcoes.map((op) => (
        <Pilula
          key={op.valor}
          label={op.label}
          marcado={op.valor === valor}
          somenteLeitura={somenteLeitura || !onChange}
          compacto={compacto}
          onPress={() => onChange?.(op.valor)}
        />
      ))}
    </View>
  );
}

function Pilula({ label, marcado, somenteLeitura, compacto, onPress }: { label: string; marcado: boolean; somenteLeitura?: boolean; compacto?: boolean; onPress: () => void }) {
  const [mouseEmCima, setMouseEmCima] = useState(false);
  const realce = !somenteLeitura && mouseEmCima && !marcado;

  return (
    <Pressable
      onPress={onPress}
      disabled={somenteLeitura}
      onHoverIn={() => setMouseEmCima(true)}
      onHoverOut={() => setMouseEmCima(false)}
      accessibilityRole="radio"
      accessibilityState={{ checked: marcado, disabled: !!somenteLeitura }}
      accessibilityLabel={label}
      style={[styles.pilula, compacto && styles.pilulaCompacta, marcado && styles.pilulaMarcada, realce && styles.pilulaRealce, !somenteLeitura && CURSOR_WEB]}
    >
      <View style={[styles.bolinha, marcado && styles.bolinhaMarcada]}>
        {marcado && <View style={styles.miolo} />}
      </View>
      <Text style={[styles.texto, compacto && { fontSize: 13 }, marcado && styles.textoMarcado]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grupo: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  pilula: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    height: 34, paddingHorizontal: 13, borderRadius: 17,
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.14)', backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  pilulaCompacta: { height: 30, paddingHorizontal: 10, gap: 6, borderRadius: 15 },
  pilulaMarcada: {
    borderColor: ROSA_NEON, backgroundColor: 'rgba(255, 0, 85, 0.14)',
    boxShadow: '0 0 12px rgba(255, 46, 121, 0.45)',
  },
  pilulaRealce: { borderColor: 'rgba(255, 46, 121, 0.6)' },
  bolinha: {
    width: 15, height: 15, borderRadius: 8, borderWidth: 1.5, borderColor: 'rgba(255, 46, 121, 0.75)',
    alignItems: 'center', justifyContent: 'center',
  },
  bolinhaMarcada: { borderColor: ROSA_NEON },
  miolo: { width: 8, height: 8, borderRadius: 4, backgroundColor: ROSA_NEON },
  texto: { color: '#D9CDD3', fontSize: 14.5 },
  textoMarcado: { color: '#fff', fontWeight: '600' },
});
