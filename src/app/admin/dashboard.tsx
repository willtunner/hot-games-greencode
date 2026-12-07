import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Modal,
  Image,
  ScrollView,
  Platform,
  RefreshControl,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { GameService, HotGame } from '../../services/GameService';
import { useItensJogo } from '../../hooks/useItensJogo';
import { ItemIcone } from '../../components/itens/ItemIcone';

const TAMANHOS = [10, 30, 50, 100];
const MIN_BUSCA = 3;

export default function AdminDashboard() {
  const [games, setGames] = useState<HotGame[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(10);
  const [busca, setBusca] = useState(''); // o que está digitado
  const [buscaAplicada, setBuscaAplicada] = useState(''); // o que foi mandado ao banco
  const [selectedGame, setSelectedGame] = useState<HotGame | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const router = useRouter();
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  // Ref para controlar o timer do clique duplo (Tipagem correta para React Native)
  const clickTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Só a resposta do pedido mais recente vale (evita uma busca antiga sobrescrever a nova)
  const ultimoPedido = useRef(0);

  const carregarGames = useCallback(async () => {
    const pedido = ++ultimoPedido.current;
    setCarregando(true);
    try {
      const { itens, total: qtd } = await GameService.listarPagina(pagina, porPagina, buscaAplicada);
      if (pedido !== ultimoPedido.current) return;
      setGames(itens);
      setTotal(qtd);
      setErro('');
    } catch (error: any) {
      if (pedido !== ultimoPedido.current) return;
      setErro(error.message);
    } finally {
      if (pedido === ultimoPedido.current) setCarregando(false);
    }
  }, [pagina, porPagina, buscaAplicada]);

  // Carrega ao abrir a tela, ao voltar para ela e sempre que página, tamanho ou busca mudam
  useFocusEffect(
    useCallback(() => {
      carregarGames();
    }, [carregarGames])
  );

  // Busca pelo título a partir de 3 letras, esperando a pessoa parar de digitar
  useEffect(() => {
    const termo = busca.trim();
    const aplicar = termo.length >= MIN_BUSCA ? termo : '';
    const timer = setTimeout(() => {
      if (aplicar !== buscaAplicada) {
        setPagina(1);
        setBuscaAplicada(aplicar);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [busca, buscaAplicada]);

  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));

  // Se a página atual deixou de existir (ex.: excluiu o último item dela), volta para a última
  useEffect(() => {
    if (!carregando && pagina > totalPaginas) setPagina(totalPaginas);
  }, [carregando, pagina, totalPaginas]);

  const mudarTamanho = (tamanho: number) => {
    if (tamanho === porPagina) return;
    setPagina(1);
    setPorPagina(tamanho);
  };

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

  const termoDigitado = busca.trim();
  const buscaCurta = termoDigitado.length > 0 && termoDigitado.length < MIN_BUSCA;
  const primeiro = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const ultimo = Math.min(pagina * porPagina, total);

  const resumo = () => {
    if (carregando && games.length === 0) return 'Carregando...';
    const contagem = buscaAplicada
      ? `${total} jogo(s) encontrado(s) para "${buscaAplicada}"`
      : `${total} jogo(s) cadastrado(s)`;
    return total > 0 ? `${contagem} · mostrando ${primeiro}–${ultimo}` : contagem;
  };

  // Brinquedos e lugares, para mostrar os ícones ao lado do título
  const todosItens = useItensJogo();
  const itensDoJogo = (game: HotGame) =>
    todosItens
      .filter(i => game.itens_ids?.includes(i.id))
      .sort((a, b) => (a.tipo === b.tipo ? 0 : a.tipo === 'brinquedo' ? -1 : 1));

  const renderCard = (item: HotGame) => (
    <TouchableOpacity
      key={item.id}
      style={styles.card}
      onPress={() => handleCardPress(item)}
      activeOpacity={0.7}
    >
      <View style={styles.cardHeader}>
        <View style={styles.tituloLinha}>
          <Text style={styles.cardTitulo}>{item.titulo}</Text>
          {/* Ícones: foto, mensagem e os brinquedos/lugares que o jogo usa */}
          {(item.solicitar_camera || item.solicitar_chat || itensDoJogo(item).length > 0) && (
            <View style={styles.icones}>
              {item.solicitar_camera && (
                <View style={[styles.icone, styles.iconeCamera]} accessibilityLabel="Pede foto">
                  <Text style={styles.iconeTxt}>📷</Text>
                </View>
              )}
              {item.solicitar_chat && (
                <View style={[styles.icone, styles.iconeChat]} accessibilityLabel="Pede mensagem">
                  <Text style={styles.iconeTxt}>💬</Text>
                </View>
              )}
              {itensDoJogo(item).map(it => (
                <View key={it.id} style={[styles.icone, styles.iconeItem]} accessibilityLabel={it.nome}>
                  <ItemIcone item={it} tamanho={18} cor="#ff80ab" />
                </View>
              ))}
            </View>
          )}
        </View>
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
  );

  const renderPaginacao = () => (
    <View style={styles.paginacao}>
      <TouchableOpacity
        style={[styles.btnPagina, (pagina <= 1 || carregando) && styles.desativado]}
        onPress={() => setPagina(p => Math.max(1, p - 1))}
        disabled={pagina <= 1 || carregando}
      >
        <Text style={styles.txtPagina}>‹ Anterior</Text>
      </TouchableOpacity>
      <Text style={styles.infoPagina}>Página {Math.min(pagina, totalPaginas)} de {totalPaginas}</Text>
      <TouchableOpacity
        style={[styles.btnPagina, (pagina >= totalPaginas || carregando) && styles.desativado]}
        onPress={() => setPagina(p => Math.min(totalPaginas, p + 1))}
        disabled={pagina >= totalPaginas || carregando}
      >
        <Text style={styles.txtPagina}>Próxima ›</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.titulo}>Gerenciar Jogos</Text>
        <View style={styles.headerBotoes}>
          <TouchableOpacity style={styles.btnItens} onPress={() => router.push('/admin/itens')}>
            <Text style={styles.btnTexto}>🧸 Brinquedos e lugares</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnAdicionar} onPress={() => router.push('/admin/criar')}>
            <Text style={styles.btnTexto}>+ Novo</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Busca pelo título */}
      <View style={styles.buscaLinha}>
        <TextInput
          style={styles.buscaInput}
          placeholder="Buscar pelo título (mín. 3 letras)"
          placeholderTextColor="#777"
          value={busca}
          onChangeText={setBusca}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {!!busca && (
          <TouchableOpacity style={styles.btnLimpar} onPress={() => setBusca('')}>
            <Text style={styles.txtLimpar}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
      {buscaCurta && <Text style={styles.dica}>Digite pelo menos {MIN_BUSCA} letras para buscar.</Text>}

      {/* Itens por página */}
      <View style={styles.tamanhos}>
        <Text style={styles.labelTamanho}>Por página:</Text>
        {TAMANHOS.map(t => (
          <TouchableOpacity
            key={t}
            style={[styles.chip, t === porPagina && styles.chipAtivo]}
            onPress={() => mudarTamanho(t)}
          >
            <Text style={[styles.txtChip, t === porPagina && styles.txtChipAtivo]}>{t}</Text>
          </TouchableOpacity>
        ))}
        {carregando && games.length > 0 && <ActivityIndicator size="small" color="#e91e63" style={{ marginLeft: 8 }} />}
      </View>

      <Text style={styles.total}>{resumo()}</Text>
      {!!erro && <Text style={styles.erro}>Erro ao buscar os jogos: {erro}</Text>}

      <ScrollView
        style={styles.lista}
        contentContainerStyle={styles.listaConteudo}
        refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregarGames} tintColor="#e91e63" />}
      >
        {games.map(renderCard)}
        {!carregando && games.length === 0 && (
          <Text style={styles.vazio}>
            {buscaAplicada ? `Nenhum jogo encontrado com "${buscaAplicada}" no título.` : 'Nenhum jogo cadastrado ainda.'}
          </Text>
        )}
        {total > porPagina && renderPaginacao()}
      </ScrollView>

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
  headerBotoes: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, flexShrink: 1 },
  btnItens: { backgroundColor: '#333', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: '#e91e63' },
  btnAdicionar: { backgroundColor: '#e91e63', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
  btnTexto: { color: '#fff', fontWeight: 'bold' },

  // Busca
  buscaLinha: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1E1E1E', borderWidth: 1, borderColor: '#333', borderRadius: 8, marginBottom: 6 },
  buscaInput: { flex: 1, color: '#fff', paddingHorizontal: 14, paddingVertical: 12, fontSize: 16 },
  btnLimpar: { paddingHorizontal: 14, paddingVertical: 10 },
  txtLimpar: { color: '#aaa', fontSize: 16 },
  dica: { color: '#888', fontSize: 12, marginBottom: 6 },

  // Itens por página
  tamanhos: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 6, marginBottom: 12 },
  labelTamanho: { color: '#aaa', marginRight: 2 },
  chip: { borderWidth: 1, borderColor: '#444', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5 },
  chipAtivo: { backgroundColor: '#e91e63', borderColor: '#e91e63' },
  txtChip: { color: '#ccc', fontWeight: 'bold' },
  txtChipAtivo: { color: '#fff' },

  // Paginação
  paginacao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 5 },
  btnPagina: { backgroundColor: '#333', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8 },
  txtPagina: { color: '#fff', fontWeight: 'bold' },
  infoPagina: { color: '#aaa' },
  desativado: { opacity: 0.4 },

  // Estilos do Card na Lista
  card: { backgroundColor: '#1E1E1E', padding: 15, borderRadius: 12, marginBottom: 15, borderWidth: 1, borderColor: '#333' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 5 },
  tituloLinha: { flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginRight: 10 },
  cardTitulo: { fontSize: 18, color: '#fff', fontWeight: 'bold', flexShrink: 1 },
  icones: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  iconeItem: { backgroundColor: '#2A2A2A', borderWidth: 1, borderColor: '#444' },
  icone: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  iconeCamera: { backgroundColor: '#e91e63' },
  iconeChat: { backgroundColor: '#7c4dff' },
  iconeTxt: { fontSize: 15 },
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
