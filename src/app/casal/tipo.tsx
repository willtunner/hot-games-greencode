import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { AuthService } from '../../services/AuthService';

export default function TipoCasal() {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    const checkUser = async () => {
      const user = await AuthService.obterUsuarioAtual();
      if (!user) {
        Alert.alert("Atenção", "Você precisa estar logado.", [
          { text: "Fazer Login", onPress: () => router.replace('/online/login') }
        ]);
        setIsLoggedIn(false);
      } else {
        setIsLoggedIn(true);
      }
    };
    checkUser();
  }, []);

  if (isLoggedIn === null) {
    return <View style={styles.container}><Text style={{ color: '#fff' }}>Carregando...</Text></View>;
  }

  const opcoes = [
    { label: 'Ele / Ela', param: 'hetero' },
    { label: 'Ele / Ele', param: 'gay' },
    { label: 'Ela / Ela', param: 'lesbica' },
  ];

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Qual a formação do casal?</Text>
      {opcoes.map((op) => (
        <TouchableOpacity
          key={op.param}
          style={styles.card}
          onPress={() => router.push({ pathname: '/casal/participantes', params: { tipo: op.param } })}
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
  card: {
    backgroundColor: '#1E1E1E',
    padding: 30,
    borderRadius: 12,
    marginBottom: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  cardTexto: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
});