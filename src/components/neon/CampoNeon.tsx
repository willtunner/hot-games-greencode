import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Platform, type TextInputProps, type StyleProp, type ViewStyle } from 'react-native';
import { ROSA_NEON } from './estilosNeon';

interface Props extends TextInputProps {
  rotulo: string;
  /** Estilo da caixa (rótulo + campo), ex.: { flex: 1 } para ficar lado a lado */
  estiloCaixa?: StyleProp<ViewStyle>;
}

/** Campo de texto escuro com rótulo, no padrão neon. Com editable={false} vira só leitura. */
export function CampoNeon({ rotulo, estiloCaixa, style, editable = true, onFocus, onBlur, ...rest }: Props) {
  const [foco, setFoco] = useState(false);
  return (
    <View style={[styles.caixa, estiloCaixa]}>
      <Text style={styles.rotulo}>{rotulo}</Text>
      <TextInput
        placeholderTextColor="#7D6F76"
        editable={editable}
        onFocus={(e) => { setFoco(true); onFocus?.(e); }}
        onBlur={(e) => { setFoco(false); onBlur?.(e); }}
        {...rest}
        style={[styles.campo, foco && styles.foco, SEM_CONTORNO_WEB, style]}
      />
    </View>
  );
}

const SEM_CONTORNO_WEB = (Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) as any;

const styles = StyleSheet.create({
  caixa: { marginBottom: 16 },
  rotulo: { color: '#B9A9B1', fontSize: 13.5, marginBottom: 7 },
  campo: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    color: '#fff',
    fontSize: 16,
    paddingHorizontal: 13,
  },
  foco: { borderColor: ROSA_NEON, boxShadow: '0 0 10px rgba(255, 46, 121, 0.35)' },
});
