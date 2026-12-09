import React from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

interface Props {
  /** Endereço da imagem; null fecha o modal */
  uri: string | null;
  onFechar: () => void;
}

/** Mostra uma imagem em tamanho grande. Fecha no ✕, clicando fora ou no botão voltar do Android. */
export function ModalImagem({ uri, onFechar }: Props) {
  const { width, height } = useWindowDimensions();
  const largura = Math.min(width * 0.94, 1000);
  const altura = height * 0.82;

  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onFechar}>
      <View style={styles.fundo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onFechar} accessibilityLabel="Fechar imagem" />
        {!!uri && (
          <Image source={{ uri }} style={{ width: largura, height: altura }} resizeMode="contain" accessibilityLabel="Imagem ampliada" />
        )}
        <Pressable onPress={onFechar} hitSlop={12} style={styles.fechar} accessibilityRole="button" accessibilityLabel="Fechar">
          <Text style={styles.fecharTexto}>✕</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.92)', alignItems: 'center', justifyContent: 'center' },
  fechar: {
    position: 'absolute', top: 40, right: 20, width: 42, height: 42, borderRadius: 21,
    alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  fecharTexto: { color: '#fff', fontSize: 20 },
});
