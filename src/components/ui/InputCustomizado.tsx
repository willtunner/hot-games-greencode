import React from 'react';
import { View, Text, TextInput, StyleSheet, TextInputProps, Animated } from 'react-native';

const CORES = { erro: '#ff1744', ok: '#00e676' };

interface InputProps extends TextInputProps {
  label: string;
  // Opcional: borda vermelha (erro) ou verde (ok) com glow
  destaque?: 'erro' | 'ok';
  // Intensidade do glow (0 a 1), animada por quem usa o campo
  brilho?: Animated.Value;
}

export function InputCustomizado({ label, destaque, brilho, style, ...rest }: InputProps) {
  const cor = destaque ? CORES[destaque] : undefined;
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          style={[styles.input, cor && { borderColor: cor }, style]}
          placeholderTextColor="#999"
          {...rest}
        />
        {cor && (
          <Animated.View
            pointerEvents="none"
            style={[styles.glow, { borderColor: cor, boxShadow: `0 0 16px 3px ${cor}`, opacity: brilho ?? 1 }]}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', marginBottom: 15 },
  label: { fontSize: 14, fontWeight: 'bold', color: '#444', marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  glow: { ...StyleSheet.absoluteFillObject, borderRadius: 8, borderWidth: 2 },
});
