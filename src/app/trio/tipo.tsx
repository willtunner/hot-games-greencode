import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';

const OPCOES = [
  { label: 'Ele / Ela / Ela', formacao: 'hmm' },
  { label: 'Ele / Ele / Ela', formacao: 'hhm' },
];

export default function TipoTrio() {
  const router = useRouter();
  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Qual a formação do trio?</Text>
      {OPCOES.map(op => (
        <TouchableOpacity
          key={op.formacao}
          style={styles.card}
          onPress={() => router.push({ pathname: '/trio/participantes', params: { formacao: op.formacao } })}
        >
          <Text style={styles.cardTexto}>{op.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', padding: 20, justifyContent: 'center' },
  titulo: { fontSize: 24, color: '#fff', fontWeight: 'bold', textAlign: 'center', marginBottom: 30 },
  card: { backgroundColor: '#1E1E1E', padding: 30, borderRadius: 12, marginBottom: 15, alignItems: 'center', borderWidth: 1, borderColor: '#333' },
  cardTexto: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
});
