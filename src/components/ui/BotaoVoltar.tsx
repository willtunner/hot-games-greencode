import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Pressable, StyleSheet, Platform, StatusBar } from 'react-native';
import { usePathname, useRouter } from 'expo-router';

// Telas sem o botão: a principal e a de criar jogo (que já tem o próprio "Voltar")
const SEM_BOTAO = ['/', '/admin/criar'];
// Telas em que o Voltar vai para um lugar fixo (e não para a tela anterior)
const DESTINO_FIXO: Record<string, string> = {
  '/admin/dashboard': '/', // painel admin → tela inicial (sem passar pela senha de novo)
};
// Telas já no visual neon (usam <TelaNeon>, que desenha o próprio Voltar neon).
// Nelas a barra antiga some. Ao migrar uma tela, adicione a rota aqui.
export const TELAS_NEON = ['/casal/tipo', '/casal/participantes', '/admin/dashboard', '/trio/tipo', '/trio/participantes', '/grupo', '/configuracoes', '/game/HotGame', '/games'];

interface Props {
  /** Visual neon (rosa brilhante, sem barra de fundo) — usado pela TelaNeon */
  neon?: boolean;
}

export function BotaoVoltar({ neon = false }: Props) {
  const router = useRouter();
  const caminho = usePathname();
  const [mouseEmCima, setMouseEmCima] = useState(false);

  if (SEM_BOTAO.includes(caminho)) return null;
  if (!neon && TELAS_NEON.includes(caminho)) return null;

  const voltar = () => {
    const destino = DESTINO_FIXO[caminho];
    if (destino) return router.replace(destino as any);
    return router.canGoBack() ? router.back() : router.replace('/');
  };

  if (neon) {
    return (
      <View style={styles.barraNeon}>
        <Pressable
          style={[styles.botao, Platform.OS === 'web' && ({ cursor: 'pointer' } as any)]}
          onPress={voltar}
          onHoverIn={() => setMouseEmCima(true)}
          onHoverOut={() => setMouseEmCima(false)}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          {({ pressed }) => (
            <Text style={[styles.textoNeon, (pressed || mouseEmCima) && styles.textoNeonForte]}>← Voltar</Text>
          )}
        </Pressable>
      </View>
    );
  }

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
  barraNeon: { paddingTop: topo, paddingHorizontal: 12, alignItems: 'flex-start', zIndex: 2 },
  botao: { padding: 10 },
  texto: { color: '#e91e63', fontSize: 16, fontWeight: 'bold' },
  textoNeon: {
    color: '#FF2E79',
    fontSize: 17,
    fontWeight: 'bold',
    textShadowColor: 'rgba(255, 46, 121, 0.75)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  textoNeonForte: { color: '#FF5C98', textShadowColor: 'rgba(255, 46, 121, 1)', textShadowRadius: 16 },
});
