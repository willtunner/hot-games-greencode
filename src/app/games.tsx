import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, Platform, ActivityIndicator } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MinhaSala, SalaService } from '../services/SalaService';
import { ParticipanteService } from '../services/ParticipanteService';

export default function Games() {
  const router = useRouter();
  const [salas, setSalas] = useState<MinhaSala[]>([]);
  const [loading, setLoading] = useState(true);
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    try {
      setSalas(await SalaService.listar());
      setErro('');
    } catch (error: any) {
      setErro(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  const remover = async (sala: MinhaSala) => {
    setOcupada(sala.id);
    try {
      await (sala.sou_criador ? SalaService.excluir(sala.id) : SalaService.sair(sala.id));
      const atual = await ParticipanteService.obterSala();
      if (atual.salaId === sala.id) await ParticipanteService.limpar();
      setSalas(lista => lista.filter(s => s.id !== sala.id));
      setErro('');
    } catch (error: any) {
      setErro(error.message);
    } finally {
      setOcupada(null);
    }
  };

  // As duas telas de sala já levam para o jogo se a partida tiver começado
  const abrir = (sala: MinhaSala) => {
    if (sala.tipo === 'trisal' || sala.tipo === 'casais') {
      router.push({ pathname: '/grupo', params: { salaId: sala.id } });
    } else {
      router.push({ pathname: '/casal/participantes', params: { tipo: sala.tipo || 'hetero', salaId: sala.id } });
    }
  };

  const confirmar = (sala: MinhaSala) => {
    const acao = sala.sou_criador ? 'Excluir' : 'Sair';
    const pergunta = sala.sou_criador ? 'Excluir esta sala para todos?' : 'Sair desta sala?';
    if (Platform.OS === 'web') {
      if (window.confirm(pergunta)) remover(sala);
      return;
    }
    Alert.alert(acao, pergunta, [
      { text: 'Cancelar', style: 'cancel' },
      { text: acao, style: 'destructive', onPress: () => remover(sala) },
    ]);
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#e91e63" /></View>;

  return (
    <View style={styles.tela}>
      <Text style={styles.titulo}>Games</Text>
      {!!erro && <Text style={styles.erro}>{erro}</Text>}
      <FlatList
        data={salas}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.lista}
        ListEmptyComponent={<Text style={styles.vazio}>Você ainda não participa de nenhuma sala.</Text>}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.nomes}>
              {item.jogadores.map(j => j.nickname).filter(Boolean).join(', ') || 'Sala sem jogadores'}
            </Text>
            <Text style={styles.info}>
              {item.sou_criador ? 'Criada por você' : 'Você entrou'}
              {item.data ? ` • ${new Date(item.data).toLocaleDateString('pt-BR')}` : ''}
            </Text>
            <TouchableOpacity style={styles.abrir} onPress={() => abrir(item)}>
              <Text style={styles.txtBotao}>Abrir sala</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.midias}
              onPress={() => router.push({ pathname: '/midias', params: { salaId: item.id } })}
            >
              <Text style={styles.txtBotao}>📷 Mídias</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.botao, ocupada === item.id && { opacity: 0.5 }]}
              onPress={() => confirmar(item)}
              disabled={!!ocupada}
            >
              <Text style={styles.txtBotao}>{item.sou_criador ? 'Excluir sala' : 'Sair da sala'}</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#121212', padding: 20 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#121212' },
  titulo: { fontSize: 28, color: '#fff', fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  lista: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  card: { backgroundColor: '#1E1E1E', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#333' },
  nomes: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  info: { color: '#aaa', marginTop: 5 },
  botao: { backgroundColor: '#b71c1c', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 12 },
  abrir: { backgroundColor: '#e91e63', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 12 },
  midias: { backgroundColor: '#333', padding: 12, borderRadius: 8, alignItems: 'center', marginTop: 12, borderWidth: 1, borderColor: '#e91e63' },
  txtBotao: { color: '#fff', fontWeight: 'bold' },
  vazio: { color: '#aaa', textAlign: 'center', marginTop: 20 },
  erro: { color: '#ffb300', textAlign: 'center', marginBottom: 15 },
});
