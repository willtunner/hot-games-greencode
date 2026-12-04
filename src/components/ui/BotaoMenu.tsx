import React from 'react';
import { TouchableOpacity, Text, StyleSheet, TouchableOpacityProps } from 'react-native';

interface BotaoMenuProps extends TouchableOpacityProps {
  titulo: string;
  icone?: string; // Futuramente podemos usar ícones reais
}

export function BotaoMenu({ titulo, icone, ...rest }: BotaoMenuProps) {
  return (
    <TouchableOpacity style={styles.container} {...rest}>
      <Text style={styles.texto}>{titulo}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    marginBottom: 15,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  texto: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
});