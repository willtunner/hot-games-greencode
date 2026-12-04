import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function ConfigTab() {
  return (
    <View style={styles.container}>
      <Text style={styles.texto}>Aba de Configurações (Em breve)</Text>
    </View>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  texto: { color: '#fff', fontSize: 18 }
});