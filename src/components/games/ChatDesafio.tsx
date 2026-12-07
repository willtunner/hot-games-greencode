import React, { useState } from 'react';
import {
  View, Text, Modal, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator,
  KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';

const LIMITE = 2000;

interface Props {
  visivel: boolean;
  titulo: string; // título do desafio, já com os nomes
  para: string; // para quem é a mensagem (ex.: "William" ou "o grupo")
  depoisFoto?: boolean; // o desafio também pede foto: o botão final leva à câmera
  onFechar: () => void; // desistiu antes de enviar
  onEnviar: (texto: string) => Promise<void>; // salva a mensagem
  onConcluir: () => void; // fechou a mensagem enviada
}

// Tela para escrever e enviar a mensagem do desafio
export function ChatDesafio({ visivel, titulo, para, depoisFoto, onFechar, onEnviar, onConcluir }: Props) {
  const [texto, setTexto] = useState('');
  const [enviada, setEnviada] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');

  const zerar = () => {
    setTexto('');
    setEnviada(null);
    setErro('');
  };

  const fechar = () => {
    if (ocupado) return;
    if (enviada !== null) return concluir();
    zerar();
    onFechar();
  };

  const concluir = () => {
    zerar();
    onConcluir();
  };

  const enviar = async () => {
    const mensagem = texto.trim();
    if (!mensagem) return setErro('Escreva a mensagem antes de enviar.');
    setOcupado(true);
    setErro('');
    try {
      await onEnviar(mensagem);
      setEnviada(mensagem);
    } catch (e: any) {
      setErro(e?.message || 'Não foi possível enviar a mensagem.');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Modal visible={visivel} animationType="slide" onRequestClose={fechar}>
      <KeyboardAvoidingView style={styles.fundo} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
          <View style={styles.largura}>
            {enviada === null ? (
              <>
                <Text style={styles.titulo}>💬 Mensagem do desafio</Text>
                <Text style={styles.desafio}>“{titulo}”</Text>
                <Text style={styles.label}>Escreva para {para}:</Text>
                <TextInput
                  style={styles.campo}
                  value={texto}
                  onChangeText={t => { setTexto(t.slice(0, LIMITE)); if (erro) setErro(''); }}
                  placeholder="Digite sua mensagem..."
                  placeholderTextColor="#777"
                  multiline
                  textAlignVertical="top"
                  autoFocus
                  editable={!ocupado}
                  maxLength={LIMITE}
                />
                <Text style={styles.contador}>{texto.length}/{LIMITE}</Text>
                {!!erro && <Text style={styles.erro}>{erro}</Text>}
                <View style={styles.barra}>
                  <TouchableOpacity style={styles.btnSecundario} onPress={fechar} disabled={ocupado}>
                    <Text style={styles.txtSecundario}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.btnPrimario, styles.flex, (ocupado || !texto.trim()) && { opacity: 0.5 }]}
                    onPress={enviar}
                    disabled={ocupado || !texto.trim()}
                  >
                    {ocupado ? <ActivityIndicator color="#fff" /> : <Text style={styles.txtBtn}>Enviar</Text>}
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.titulo}>Mensagem enviada! ✅</Text>
                <Text style={styles.desafio}>“{titulo}”</Text>
                <View style={styles.balao}>
                  <Text style={styles.textoBalao}>{enviada}</Text>
                </View>
                <Text style={styles.dica}>Ela fica salva em Mídias para ver depois.</Text>
                <TouchableOpacity style={styles.btnPrimario} onPress={concluir}>
                  <Text style={styles.txtBtn}>{depoisFoto ? 'Continuar para a foto 📷' : 'Fechar'}</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: '#121212' },
  conteudo: { flexGrow: 1, justifyContent: 'center', padding: 20, paddingTop: 48 },
  largura: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  titulo: { color: '#fff', fontSize: 24, fontWeight: 'bold', textAlign: 'center' },
  desafio: { color: '#e91e63', fontSize: 16, fontWeight: 'bold', textAlign: 'center', marginTop: 8, marginBottom: 20 },
  label: { color: '#aaa', fontSize: 14, marginBottom: 8 },
  campo: {
    minHeight: 160, backgroundColor: '#1E1E1E', color: '#fff', fontSize: 16, lineHeight: 22,
    borderRadius: 12, borderWidth: 1, borderColor: '#333', padding: 14,
  },
  contador: { color: '#666', fontSize: 12, textAlign: 'right', marginTop: 6 },
  erro: { color: '#ffb300', textAlign: 'center', marginTop: 10 },
  barra: { flexDirection: 'row', gap: 10, marginTop: 20 },
  flex: { flex: 1 },
  balao: { backgroundColor: '#7c4dff', borderRadius: 16, borderBottomRightRadius: 4, padding: 16, marginBottom: 12 },
  textoBalao: { color: '#fff', fontSize: 16, lineHeight: 23 },
  dica: { color: '#888', textAlign: 'center', marginBottom: 20 },
  btnPrimario: { backgroundColor: '#e91e63', paddingVertical: 14, paddingHorizontal: 20, borderRadius: 12, alignItems: 'center' },
  btnSecundario: { paddingVertical: 14, paddingHorizontal: 20, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: '#555' },
  txtBtn: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  txtSecundario: { color: '#ccc', fontSize: 16, fontWeight: 'bold' },
});
