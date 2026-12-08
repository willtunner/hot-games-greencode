import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, TextInputProps, Animated, TouchableOpacity } from 'react-native';
import { OlhoSenha } from './OlhoSenha';

const CORES = { erro: '#ff1744', ok: '#00e676' };

interface InputProps extends TextInputProps {
  label: string;
  // Opcional: borda vermelha (erro) ou verde (ok) com glow
  destaque?: 'erro' | 'ok';
  // Intensidade do glow (0 a 1), animada por quem usa o campo
  brilho?: Animated.Value;
  // Campo de senha: esconde o texto e mostra o olho para exibir/ocultar
  senha?: boolean;
}

export function InputCustomizado({ label, destaque, brilho, senha, style, secureTextEntry, ...rest }: InputProps) {
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const cor = destaque ? CORES[destaque] : undefined;
  const escondido = senha ? !mostrarSenha : secureTextEntry;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          style={[styles.input, senha && styles.inputComOlho, cor && { borderColor: cor }, style]}
          placeholderTextColor="#999"
          secureTextEntry={escondido}
          autoCapitalize={senha ? 'none' : rest.autoCapitalize}
          autoCorrect={senha ? false : rest.autoCorrect}
          {...rest}
        />
        {cor && (
          <Animated.View
            pointerEvents="none"
            style={[styles.glow, { borderColor: cor, boxShadow: `0 0 16px 3px ${cor}`, opacity: brilho ?? 1 }]}
          />
        )}
        {senha && (
          <TouchableOpacity
            style={styles.olho}
            onPress={() => setMostrarSenha(v => !v)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
          >
            <OlhoSenha aberto={mostrarSenha} cor={mostrarSenha ? '#e91e63' : '#888'} />
          </TouchableOpacity>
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
  inputComOlho: { paddingRight: 48 }, // espaço para o olho
  glow: { ...StyleSheet.absoluteFillObject, borderRadius: 8, borderWidth: 2 },
  olho: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 46, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
});
