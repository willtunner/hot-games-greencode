import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';

export default function AdminLogin() {
  const [senha, setSenha] = useState('');
  const router = useRouter();

  const validarAcesso = () => {
    if (senha === '29011967LoG*') {
      router.replace('/admin/dashboard');
    } else {
      Alert.alert("Erro", "Senha incorreta.");
      setSenha('');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Acesso Restrito</Text>
      <Text style={styles.subtitulo}>Digite a senha para gerenciar os jogos.</Text>
      
      <TextInput
        style={styles.input}
        placeholder="Senha"
        placeholderTextColor="#999"
        secureTextEntry
        value={senha}
        onChangeText={setSenha}
      />
      
      <TouchableOpacity style={styles.botao} onPress={validarAcesso}>
        <Text style={styles.textoBotao}>Acessar Painel</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', justifyContent: 'center', padding: 20 },
  titulo: { fontSize: 32, color: '#fff', fontWeight: 'bold', textAlign: 'center', marginBottom: 10 },
  subtitulo: { fontSize: 16, color: '#aaa', textAlign: 'center', marginBottom: 30 },
  input: { backgroundColor: '#1E1E1E', color: '#fff', borderWidth: 1, borderColor: '#333', borderRadius: 8, padding: 15, fontSize: 18, marginBottom: 20 },
  botao: { backgroundColor: '#e91e63', padding: 18, borderRadius: 12, alignItems: 'center' },
  textoBotao: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
});