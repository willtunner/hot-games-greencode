import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { useRouter } from 'expo-router';

type Estado = 'normal' | 'erro' | 'ok';
const CORES: Record<Estado, string> = { normal: '#333', erro: '#ff1744', ok: '#00e676' };

export default function AdminLogin() {
  const [senha, setSenha] = useState('');
  const [estado, setEstado] = useState<Estado>('normal');
  const brilho = useRef(new Animated.Value(0)).current; // intensidade do glow em volta do input
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const router = useRouter();

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  // Senha errada: o glow vermelho pisca 3 vezes e fica aceso
  const piscarErro = () => {
    brilho.stopAnimation();
    brilho.setValue(0);
    Animated.sequence([
      Animated.loop(
        Animated.sequence([
          Animated.timing(brilho, { toValue: 1, duration: 180, useNativeDriver: true }),
          Animated.timing(brilho, { toValue: 0.15, duration: 180, useNativeDriver: true }),
        ]),
        { iterations: 3 }
      ),
      Animated.timing(brilho, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
  };

  const validarAcesso = () => {
    if (estado === 'ok') return;
    if (senha === '29011967LoG*') {
      // Senha certa: glow verde e entra no painel logo depois
      setEstado('ok');
      brilho.stopAnimation();
      Animated.timing(brilho, { toValue: 1, duration: 250, useNativeDriver: true }).start();
      timer.current = setTimeout(() => router.replace('/admin/dashboard'), 800);
    } else {
      setEstado('erro');
      setSenha('');
      piscarErro();
    }
  };

  // Ao digitar de novo, some o aviso de erro
  const digitar = (texto: string) => {
    setSenha(texto);
    if (estado === 'erro') {
      setEstado('normal');
      brilho.stopAnimation();
      brilho.setValue(0);
    }
  };

  const cor = CORES[estado];

  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Acesso Restrito</Text>
      <Text style={styles.subtitulo}>Digite a senha para gerenciar os jogos.</Text>

      <View style={styles.campo}>
        <TextInput
          style={[styles.input, estado !== 'normal' && { borderColor: cor }]}
          placeholder="Senha"
          placeholderTextColor="#999"
          secureTextEntry
          value={senha}
          onChangeText={digitar}
          onSubmitEditing={validarAcesso}
          editable={estado !== 'ok'}
        />
        {estado !== 'normal' && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.glow,
              { borderColor: cor, boxShadow: `0 0 16px 3px ${cor}`, opacity: brilho },
            ]}
          />
        )}
      </View>

      {estado === 'erro' && <Text style={styles.avisoErro}>Senha incorreta. Tente novamente.</Text>}
      {estado === 'ok' && <Text style={styles.avisoOk}>Acesso liberado!</Text>}

      <TouchableOpacity style={[styles.botao, estado === 'ok' && styles.botaoOk]} onPress={validarAcesso} disabled={estado === 'ok'}>
        <Text style={styles.textoBotao}>{estado === 'ok' ? 'Entrando...' : 'Acessar Painel'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', justifyContent: 'center', padding: 20 },
  titulo: { fontSize: 32, color: '#fff', fontWeight: 'bold', textAlign: 'center', marginBottom: 10 },
  subtitulo: { fontSize: 16, color: '#aaa', textAlign: 'center', marginBottom: 30 },
  campo: { marginBottom: 10 },
  input: { backgroundColor: '#1E1E1E', color: '#fff', borderWidth: 1, borderColor: '#333', borderRadius: 8, padding: 15, fontSize: 18 },
  glow: { ...StyleSheet.absoluteFillObject, borderRadius: 8, borderWidth: 2 },
  avisoErro: { color: '#ff1744', textAlign: 'center', fontWeight: 'bold', marginTop: 4 },
  avisoOk: { color: '#00e676', textAlign: 'center', fontWeight: 'bold', marginTop: 4 },
  botao: { backgroundColor: '#e91e63', padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 20 },
  botaoOk: { backgroundColor: '#00a152' },
  textoBotao: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
});
