import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { CURSOR_WEB, ROSA_NEON } from './estilosNeon';

export interface Aba<T extends string> {
  chave: T;
  titulo: string;
  /** Bolinha colorida antes do título (ex.: verde para "Online") */
  corPonto?: string;
}

interface Props<T extends string> {
  abas: Aba<T>[];
  atual: T;
  onChange: (chave: T) => void;
}

/** Abas com sublinhado rosa brilhante na aba ativa. */
export function AbasNeon<T extends string>({ abas, atual, onChange }: Props<T>) {
  return (
    <View style={styles.barra} accessibilityRole="tablist">
      {abas.map((aba) => {
        const ativa = aba.chave === atual;
        return (
          <Pressable
            key={aba.chave}
            onPress={() => onChange(aba.chave)}
            accessibilityRole="tab"
            accessibilityState={{ selected: ativa }}
            style={[styles.aba, CURSOR_WEB]}
          >
            {({ hovered }: any) => (
              <>
                <View style={styles.linha}>
                  {!!aba.corPonto && <View style={[styles.ponto, { backgroundColor: aba.corPonto }]} />}
                  <Text style={[styles.texto, (ativa || hovered) && styles.textoAtivo]}>{aba.titulo}</Text>
                </View>
                {ativa && <View style={styles.sublinhado} />}
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  barra: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: 'rgba(255, 255, 255, 0.12)', gap: 30 },
  aba: { paddingTop: 6, paddingBottom: 12 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ponto: { width: 9, height: 9, borderRadius: 5 },
  texto: { color: '#8A7A82', fontSize: 16.5, fontWeight: '500' },
  textoAtivo: { color: '#fff' },
  sublinhado: {
    position: 'absolute', left: 0, right: 0, bottom: -1.5, height: 3, borderRadius: 2,
    backgroundColor: ROSA_NEON, boxShadow: '0 0 8px rgba(255, 46, 121, 0.8)',
  },
});
