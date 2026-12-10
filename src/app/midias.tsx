import React, { useCallback, useState } from 'react';
import {
  View, Text, Image, FlatList, Modal, TouchableOpacity, TouchableWithoutFeedback,
  StyleSheet, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Midia, MidiaService } from '../services/MidiaService';
import { SalaService } from '../services/SalaService';
import type { Jogador } from '../services/ConviteService';
import { preencherTags } from '../services/tags';

// Histórico das fotos tiradas nos desafios de uma sala
export default function Midias() {
  const { salaId } = useLocalSearchParams<{ salaId: string }>();
  const [midias, setMidias] = useState<Midia[]>([]);
  const [jogadores, setJogadores] = useState<Jogador[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [aberta, setAberta] = useState<Midia | null>(null);

  const carregar = useCallback(async () => {
    if (!salaId) return;
    setCarregando(true);
    try {
      const [lista, salas] = await Promise.all([MidiaService.listar(salaId), SalaService.listar()]);
      setMidias(lista);
      setJogadores(salas.find(s => s.id === salaId)?.jogadores ?? []);
      setErro('');
    } catch (error: any) {
      setErro(error.message);
    } finally {
      setCarregando(false);
    }
  }, [salaId]);

  // Recarrega ao abrir a tela (os links das fotos valem por 1 hora)
  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  // Troca [P1], [P2]... do título pelos nomes da sala
  const tituloDe = (m: Midia) => (jogadores.length ? preencherTags(m.titulo, jogadores, m.papeis, m.elenco) : m.titulo);

  if (carregando && midias.length === 0) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#e91e63" /></View>;
  }

  return (
    <View style={styles.tela}>
      <Text style={styles.titulo}>Mídias da partida</Text>
      {!!erro && <Text style={styles.erro}>{erro}</Text>}

      <FlatList
        data={midias}
        keyExtractor={m => m.id}
        contentContainerStyle={styles.lista}
        refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregar} tintColor="#e91e63" />}
        ListEmptyComponent={<Text style={styles.vazio}>Nenhuma foto ou mensagem nesta partida ainda.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.item}
            onPress={() => (item.tipo === 'texto' || item.url) && setAberta(item)}
            activeOpacity={0.7}
          >
            <View style={styles.textoItem}>
              <Text style={styles.linha}>
                <Text style={styles.nome}>{item.nickname || 'Alguém'}</Text>
                {item.tipo === 'texto' ? ' enviou a mensagem do desafio: ' : ' completou desafio: '}
                <Text style={styles.desafio}>“{tituloDe(item)}”</Text>
                {` - ${item.pontos} pontos`}
              </Text>
              <Text style={styles.data}>{new Date(item.created_at).toLocaleString('pt-BR')}</Text>
            </View>
            {item.tipo === 'texto' ? (
              <View style={[styles.miniatura, styles.iconeTexto]}><Text style={styles.iconeTextoTxt}>💬</Text></View>
            ) : item.url ? (
              <Image source={{ uri: item.url }} style={styles.miniatura} />
            ) : (
              <View style={[styles.miniatura, styles.semFoto]}><Text style={styles.semFotoTxt}>?</Text></View>
            )}
          </TouchableOpacity>
        )}
      />

      {/* Foto em tamanho grande */}
      <Modal visible={!!aberta} transparent animationType="fade" onRequestClose={() => setAberta(null)}>
        <TouchableWithoutFeedback onPress={() => setAberta(null)}>
          <View style={styles.overlay}>
            {aberta?.tipo === 'texto' ? (
              <TouchableWithoutFeedback onPress={() => {}}>
                <View style={styles.balao}>
                  <Text style={styles.textoBalao}>{aberta.texto}</Text>
                </View>
              </TouchableWithoutFeedback>
            ) : (
              aberta?.url && <Image source={{ uri: aberta.url }} style={styles.fotoGrande} resizeMode="contain" />
            )}
            {aberta && (
              <Text style={styles.legenda}>
                {aberta.nickname || 'Alguém'} · “{tituloDe(aberta)}” · {aberta.pontos} pontos
              </Text>
            )}
            <TouchableOpacity style={styles.btnFechar} onPress={() => setAberta(null)}>
              <Text style={styles.txtFechar}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#121212', padding: 20, paddingTop: 60 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#121212' },
  titulo: { fontSize: 26, color: '#fff', fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  iconeTexto: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#7c4dff' },
  iconeTextoTxt: { fontSize: 24 },
  balao: { width: '100%', maxWidth: 560, backgroundColor: '#7c4dff', borderRadius: 16, borderBottomLeftRadius: 4, padding: 18 },
  textoBalao: { color: '#fff', fontSize: 18, lineHeight: 26 },
  lista: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingBottom: 40 },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#1E1E1E',
    padding: 12, borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: '#333',
  },
  textoItem: { flex: 1 },
  linha: { color: '#ccc', fontSize: 15, lineHeight: 21 },
  nome: { color: '#fff', fontWeight: 'bold' },
  desafio: { color: '#e91e63', fontWeight: 'bold' },
  data: { color: '#777', fontSize: 12, marginTop: 4 },
  miniatura: { width: 52, height: 52, borderRadius: 8, backgroundColor: '#333' },
  semFoto: { alignItems: 'center', justifyContent: 'center' },
  semFotoTxt: { color: '#777', fontWeight: 'bold' },
  vazio: { color: '#aaa', textAlign: 'center', marginTop: 20 },
  erro: { color: '#ffb300', textAlign: 'center', marginBottom: 15 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  fotoGrande: { width: '100%', height: '75%' },
  legenda: { color: '#fff', textAlign: 'center', marginTop: 12, fontSize: 15 },
  btnFechar: { marginTop: 16, backgroundColor: '#333', paddingVertical: 12, paddingHorizontal: 28, borderRadius: 10 },
  txtFechar: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});
