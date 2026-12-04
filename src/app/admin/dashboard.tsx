import React, { useState, useCallback, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  Alert, 
  Modal, 
  Image, 
  ScrollView, 
  Platform,
  RefreshControl
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { GameService, HotGame } from '../../services/GameService';

export default function AdminDashboard() {
  const [games, setGames] = useState<HotGame[]>([]);
  const [selectedGame, setSelectedGame] = useState<HotGame | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const router = useRouter();
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  // Ref para controlar o timer do clique duplo (Tipagem correta para React Native)
  const clickTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const carregarGames = async () => {
    try {
      const data = await GameService.listarTodos();
      setGames(data);
      setErro('');
    } catch (error: any) {
      setErro(error.message);
    } finally {
      setCarregando(false);
    }
  };

  // Recarrega sempre que a tela volta a aparecer
  useFocusEffect(
    useCallback(() => {
      carregarGames();
    }, [])
  );

  const handleDeletar = async (id: string) => {
    // Lógica de confirmação compatível com Web e Mobile
    if (Platform.OS === 'web') {
      const confirm = window.confirm("Tem certeza que deseja excluir este jogo?");
      if (confirm) {
        try {
          await GameService.deletar(id);
          carregarGames();
          setModalVisible(false);
        } catch (error: any) {
          window.alert("Erro ao excluir: " + error.message);
        }
      }
    } else {
      Alert.alert("Excluir", "Tem certeza que deseja excluir este jogo?", [
        { text: "Cancelar", style: "cancel" },
        { text: "Excluir", style: "destructive", onPress: async () => {
          try {
            await GameService.deletar(id);
            carregarGames();
            setModalVisible(false);
          } catch (error: any) {
            Alert.alert("Erro", error.message);
          }
        }}
      ]);
    }
  };

  // Lógica de Duplo Clique para Abrir o Modal
  const handleCardPress = (game: HotGame) => {
    if (clickTimer.current) {
      clearTimeout(clickTimer.current);
      clickTimer.current = null;
      setSelectedGame(game);
      setModalVisible(true);
    } else {
      clickTimer.current = setTimeout(() => {
        clickTimer.current = null;
      }, 300);
    }
  };

  const formatarDataHora = (dataISO: string, hora: string) => {
    try {
      const data = new Date(dataISO).toLocaleDateString('pt-BR');
      return `${data} às ${hora}`;
    } catch {
      return `${dataISO} ${hora}`;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.titulo}>Gerenciar Jogos</Text>
        <TouchableOpacity style={styles.btnAdicionar} onPress={() => router.push('/admin/criar')}>
          <Text style={styles.btnTexto}>+ Novo</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.total}>{carregando ? 'Carregando...' : `${games.length} jogo(s) cadastrado(s)`}</Text>
      {!!erro && <Text style={styles.erro}>Erro ao buscar os jogos: {erro}</Text>}

      <FlatList
        style={styles.lista}
        contentContainerStyle={styles.listaConteudo}
        refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregarGames} tintColor="#e91e63" />}
        data={games}
        keyExtractor={(item) => item.id!}
        renderItem={({ item }) => (
          <TouchableOpacity 
            style={styles.card} 
            onPress={() => handleCardPress(item)}
            activeOpacity={0.7}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitulo}>{item.titulo}</Text>
              {item.imagem && (
                <Image source={{ uri: item.imagem }} style={styles.cardThumb} />
              )}
            </View>
            <Text style={styles.cardDesc} numberOfLines={2}>{item.descricao}</Text>
            <Text style={styles.cardNivel}>
              Nível: {item.nivel} | {item.pontos} pts | Indicado: {item.indicado || 'ambos'} | {item.formato || 'casal'}
            </Text>
            
            <View style={styles.acoes}>
              <TouchableOpacity 
                style={styles.btnEditar} 
                onPress={() => router.push({ pathname: '/admin/criar', params: { id: item.id } })}
              >
                <Text style={styles.txtAcao}>Editar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnExcluir} onPress={() => handleDeletar(item.id!)}>
                <Text style={styles.txtAcao}>Excluir</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={<Text style={styles.vazio}>Nenhum jogo cadastrado ainda.</Text>}
      />

      {/* MODAL DE DETALHES DO JOGO */}
      <Modal visible={modalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {selectedGame?.imagem && (
                <Image source={{ uri: selectedGame.imagem }} style={styles.modalImagem} />
              )}
              
              <Text style={styles.modalTitulo}>{selectedGame?.titulo}</Text>
              
              <View style={styles.badgeContainer}>
                <View style={[styles.badge, { backgroundColor: selectedGame?.nivel === 'picante' ? '#e91e63' : selectedGame?.nivel === 'moderado' ? '#ff9800' : '#4caf50' }]}>
                  <Text style={styles.badgeTexto}>{selectedGame?.nivel.toUpperCase()}</Text>
                </View>
                <Text style={styles.modalPontos}>{selectedGame?.pontos} Pontos</Text>
              </View>

              <Text style={styles.modalDescricao}>{selectedGame?.descricao}</Text>
              
              <View style={styles.modalInfoRow}>
                <Text style={styles.modalLabel}>Criado em:</Text>
                <Text style={styles.modalValor}>
                  {selectedGame ? formatarDataHora(selectedGame.data, selectedGame.hora) : ''}
                </Text>
              </View>

              {selectedGame?.itens && selectedGame.itens.length > 0 && (
                <View style={styles.modalInfoRow}>
                  <Text style={styles.modalLabel}>Itens:</Text>
                  <Text style={styles.modalValor}>{selectedGame.itens.join(', ')}</Text>
                </View>
              )}

              <TouchableOpacity 
                style={styles.btnFecharModal} 
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.txtBtnFechar}>Fechar</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212', padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, marginTop: 40 },
  titulo: { fontSize: 24, color: '#fff', fontWeight: 'bold' },
  btnAdicionar: { backgroundColor: '#e91e63', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
  btnTexto: { color: '#fff', fontWeight: 'bold' },
  
  // Estilos do Card na Lista
  card: { backgroundColor: '#1E1E1E', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#333' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 5 },
  cardTitulo: { fontSize: 18, color: '#fff', fontWeight: 'bold', flex: 1, marginRight: 10 },
  cardThumb: { width: 50, height: 50, borderRadius: 8 },
  cardDesc: { color: '#ccc', marginVertical: 5 },
  cardNivel: { color: '#e91e63', fontSize: 12, fontWeight: 'bold' },
  acoes: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 10 },
  btnEditar: { backgroundColor: '#333', padding: 8, borderRadius: 6 },
  btnExcluir: { backgroundColor: '#b71c1c', padding: 8, borderRadius: 6 },
  txtAcao: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  vazio: { color: '#aaa', textAlign: 'center', marginTop: 20 },
  total: { color: '#aaa', marginBottom: 12 },
  erro: { color: '#ffb300', marginBottom: 12 },
  lista: { flex: 1, minHeight: 0 },
  listaConteudo: { paddingBottom: 40 },

  // Estilos do Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { backgroundColor: '#1E1E1E', borderRadius: 16, width: '100%', maxWidth: 500, maxHeight: '80%', padding: 20, borderWidth: 1, borderColor: '#333' },
  modalImagem: { width: '100%', height: 200, borderRadius: 12, marginBottom: 15, resizeMode: 'cover' },
  modalTitulo: { fontSize: 24, color: '#fff', fontWeight: 'bold', marginBottom: 10 },
  badgeContainer: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeTexto: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  modalPontos: { color: '#e91e63', fontSize: 16, fontWeight: 'bold' },
  modalDescricao: { color: '#ddd', fontSize: 16, lineHeight: 24, marginBottom: 20 },
  modalInfoRow: { flexDirection: 'row', marginBottom: 10, alignItems: 'flex-start' },
  modalLabel: { color: '#888', fontWeight: 'bold', width: 90 },
  modalValor: { color: '#fff', flex: 1 },
  btnFecharModal: { backgroundColor: '#333', padding: 15, borderRadius: 8, alignItems: 'center', marginTop: 10 },
  txtBtnFechar: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
});