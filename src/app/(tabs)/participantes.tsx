import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function ParticipantesTab() {
  return (
    <View style={styles.container}>
      <Text style={styles.texto}>Aba de Participantes (Em breve)</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  texto: { color: '#fff', fontSize: 18 }
});