import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, StatusBar } from 'react-native';
import { usePathname, useRouter } from 'expo-router';

// Telas sem o botão: a principal e a de criar jogo (que já tem o próprio "Voltar")
const SEM_BOTAO = ['/', '/admin/criar'];
// Telas em que o Voltar vai para um lugar fixo (e não para a tela anterior)
const DESTINO_FIXO: Record<string, string> = {
  '/admin/dashboard': '/', // painel admin → tela inicial (sem passar pela senha de novo)
};

export function BotaoVoltar() {
  const router = useRouter();
  const caminho = usePathname();
  if (SEM_BOTAO.includes(caminho)) return null;

  const voltar = () => {
    const destino = DESTINO_FIXO[caminho];
    if (destino) return router.replace(destino as any);
    return router.canGoBack() ? router.back() : router.replace('/');
  };

  return (
    <View style={styles.barra}>
      <TouchableOpacity style={styles.botao} onPress={voltar}>
        <Text style={styles.texto}>← Voltar</Text>
      </TouchableOpacity>
    </View>
  );
}

const topo = Platform.OS === 'ios' ? 50 : Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 8 : 10;

const styles = StyleSheet.create({
  barra: { backgroundColor: '#121212', paddingTop: topo, paddingHorizontal: 12, alignItems: 'flex-start' },
  botao: { padding: 10 },
  texto: { color: '#e91e63', fontSize: 16, fontWeight: 'bold' },
});
