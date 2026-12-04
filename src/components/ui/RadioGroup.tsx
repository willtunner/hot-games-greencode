import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

interface Opcao {
  label: string;
  valor: string;
}

interface RadioGroupProps {
  opcoes: Opcao[];
  valorSelecionado: string;
  onChange: (valor: string) => void;
}

export function RadioGroup({ opcoes, valorSelecionado, onChange }: RadioGroupProps) {
  return (
    <View style={styles.container}>
      {opcoes.map((opcao) => {
        const isSelected = valorSelecionado === opcao.valor;
        return (
          <TouchableOpacity
            key={opcao.valor}
            style={styles.opcao}
            onPress={() => onChange(opcao.valor)}
          >
            <View style={[styles.radio, isSelected && styles.radioSelected]}>
              {isSelected && <View style={styles.radioInner} />}
            </View>
            <Text style={styles.label}>{opcao.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 15,
    marginTop: 5,
    marginBottom: 15,
  },
  opcao: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#e91e63',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  radioSelected: {
    borderColor: '#e91e63',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#e91e63',
  },
  label: {
    color: '#fff',
    fontSize: 16,
  },
});