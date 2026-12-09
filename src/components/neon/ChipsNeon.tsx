import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { CURSOR_WEB, GRADIENTE_ATIVO } from './estilosNeon';

interface Props<T extends string | number> {
  opcoes: readonly T[];
  valor: T;
  onChange: (valor: T) => void;
  /** Texto antes das opções (ex.: "Por página:") */
  rotulo?: string;
  desabilitado?: boolean;
}

/** Escolha única em bolinhas/pílulas curtas (ex.: 10 | 30 | 50 | 100), com a ativa em rosa brilhante. */
export function ChipsNeon<T extends string | number>({ opcoes, valor, onChange, rotulo, desabilitado }: Props<T>) {
  return (
    <View style={styles.linha} accessibilityRole="radiogroup">
      {!!rotulo && <Text style={styles.rotulo}>{rotulo}</Text>}
      {opcoes.map((op) => {
        const ativo = op === valor;
        return (
          <Pressable
            key={String(op)}
            onPress={() => onChange(op)}
            disabled={desabilitado}
            accessibilityRole="radio"
            accessibilityState={{ checked: ativo }}
            style={[CURSOR_WEB]}
          >
            {({ hovered, pressed }: any) => (
              <View style={[styles.chip, ativo ? styles.ativo : (hovered || pressed) && styles.realce]}>
                {ativo && (
                  <LinearGradient
                    colors={GRADIENTE_ATIVO}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[StyleSheet.absoluteFill, { borderRadius: 22 }]}
                  />
                )}
                <Text style={[styles.texto, ativo && styles.textoAtivo]}>{op}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  rotulo: { color: '#E6DADF', fontSize: 16, marginRight: 2 },
  chip: {
    minWidth: 52, height: 42, paddingHorizontal: 14, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.16)', backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  realce: { borderColor: 'rgba(255, 46, 121, 0.7)' },
  ativo: { borderColor: 'rgba(255, 170, 200, 0.6)', boxShadow: '0 0 14px 1px rgba(255, 0, 85, 0.55)' },
  texto: { color: '#E6DADF', fontSize: 16, fontWeight: '500' },
  textoAtivo: { color: '#fff', fontWeight: '600' },
});
