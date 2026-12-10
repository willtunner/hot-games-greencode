import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Alert,
  Modal,
  Image,
  ScrollView,
  Platform,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { GameService, HotGame } from '../../services/GameService';
import { useItensJogo } from '../../hooks/useItensJogo';
import { ItemIcone } from '../../components/itens/ItemIcone';

// Tipo de interação no rodapé do cartão: casa = local, globo = à distância
const ICONE_LOCAL = require('../../../assets/icons/app/local.png');
const ICONE_DISTANCIA = require('../../../assets/icons/app/distancia.png');
import {
  TelaNeon, GradeNeon, BotaoPrincipalNeon, BuscaNeon, ChipsNeon, CURSOR_WEB, ROSA_NEON,
} from '../../components/neon';

const TAMANHOS = [10, 30, 50, 100] as const;
const MIN_BUSCA = 3;

export default function AdminDashboard() {
  const [games, setGames] = useState<HotGame[]>([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState<(typeof TAMANHOS)[number]>(30); // começa mostrando 30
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

  const mudarTamanho = (tamanho: (typeof TAMANHOS)[number]) => {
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

  const { width } = useWindowDimensions();
  const larga = width >= 700;

  const renderCard = (item: HotGame) => {
    const itens = itensDoJogo(item);
    const temIcones = item.solicitar_camera || item.solicitar_chat || itens.length > 0;
    return (
      <Pressable
        key={item.id}
        onPress={() => handleCardPress(item)}
        style={({ hovered }: any) => [styles.card, hovered && styles.cardRealce, CURSOR_WEB]}
      >
        <View style={styles.cardTopo}>
          <View style={styles.cardTextos}>
            <Text style={styles.cardTitulo}>{item.titulo}</Text>
            {/* Ícones: foto, mensagem e os brinquedos/lugares que o jogo usa */}
            {temIcones && (
              <View style={styles.icones}>
                {item.solicitar_camera && (
                  <View style={styles.icone} accessibilityLabel="Pede foto">
                    <Text style={styles.iconeTxt}>📸</Text>
                  </View>
                )}
                {item.solicitar_chat && (
                  <View style={styles.icone} accessibilityLabel="Pede mensagem">
                    <Text style={styles.iconeTxt}>💬</Text>
                  </View>
                )}
                {itens.map(it => (
                  <View key={it.id} style={styles.icone} accessibilityLabel={it.nome}>
                    <ItemIcone item={it} tamanho={18} cor="#FF8FB5" />
                  </View>
                ))}
              </View>
            )}
          </View>
          {item.imagem && <Image source={{ uri: item.imagem }} style={styles.cardThumb} />}
        </View>

        <Text style={styles.cardDesc} numberOfLines={2}>{item.descricao}</Text>
        <Text style={styles.cardMeta}>
          Nível: {item.nivel}<Text style={styles.separador}> | </Text>
          {item.pontos} pts<Text style={styles.separador}> | </Text>
          Indicado: {!item.indicado || item.indicado === 'ambos' ? 'casal' : item.indicado}<Text style={styles.separador}> | </Text>
          {item.formato || 'casal'}<Text style={styles.separador}> | </Text>
          {/* Classificação automática ainda não conferida: sem tipo, só o aviso */}
          {item.interacao_revisar
            ? <Text style={styles.revisar}>⚠ Revisar</Text>
            : item.tipo_interacao === 'distancia' ? 'À distância' : 'Local'}
        </Text>

        <View style={styles.acoes}>
          <View style={styles.tipoInteracao}>
            {item.interacao_revisar ? null : item.tipo_interacao === 'distancia' ? (
              <Image source={ICONE_DISTANCIA} style={styles.iconeTipo} accessibilityLabel="Desafio à distância" />
            ) : (
              <Image source={ICONE_LOCAL} style={styles.iconeTipo} accessibilityLabel="Desafio local" />
            )}
          </View>
          <BotaoPrincipalNeon
            titulo="Editar"
            variante="contorno"
            tamanho="xs"
            raio={10}
            onPress={() => router.push({ pathname: '/admin/criar', params: { id: item.id } })}
          />
          <BotaoPrincipalNeon titulo="Excluir" variante="perigo" tamanho="xs" raio={10} onPress={() => handleDeletar(item.id!)} />
        </View>
      </Pressable>
    );
  };

  const renderPaginacao = () => (
    <View style={styles.paginacao}>
      <BotaoPrincipalNeon
        titulo="‹ Anterior"
        variante="contorno"
        tamanho="sm"
        raio={12}
        desabilitado={pagina <= 1 || carregando}
        onPress={() => setPagina(p => Math.max(1, p - 1))}
      />
      <Text style={styles.infoPagina}>Página {Math.min(pagina, totalPaginas)} de {totalPaginas}</Text>
      <BotaoPrincipalNeon
        titulo="Próxima ›"
        variante="contorno"
        tamanho="sm"
        raio={12}
        desabilitado={pagina >= totalPaginas || carregando}
        onPress={() => setPagina(p => Math.min(totalPaginas, p + 1))}
      />
    </View>
  );

  // Engrenagem no topo: abre as configurações
  const engrenagem = (
    <Pressable
      onPress={() => router.push('/configuracoes')}
      style={({ hovered, pressed }: any) => [styles.engrenagem, (hovered || pressed) && styles.engrenagemRealce, CURSOR_WEB]}
      accessibilityRole="button"
      accessibilityLabel="Configurações"
    >
      <Text style={styles.engrenagemTxt}>{'⚙︎'}</Text>
    </Pressable>
  );

  return (
    <TelaNeon
      larguraMaxima={1200}
      centralizar={false}
      divisor
      acaoTopo={engrenagem}
      refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregarGames} tintColor={ROSA_NEON} colors={[ROSA_NEON]} />}
    >
      <View style={styles.cabecalho}>
        <Text style={styles.titulo}>Gerenciar Jogos</Text>
        <View style={styles.cabecalhoBotoes}>
          <BotaoPrincipalNeon
            titulo="Add itens"
            variante="secundario"
            raio={12}
            tamanho="sm"
            onPress={() => router.push('/admin/itens')}
            style={styles.botaoTopo}
          />
          <BotaoPrincipalNeon
            titulo="Novo game"
            iconeEsquerda="+"
            raio={12}
            tamanho="sm"
            onPress={() => router.push('/admin/criar')}
            style={styles.botaoTopo}
          />
        </View>
      </View>

      <View style={[styles.filtros, larga && styles.filtrosLargos]}>
        <View style={[styles.buscaCaixa, larga && { flex: 1, maxWidth: 520 }]}>
          <BuscaNeon
            valor={busca}
            onChange={setBusca}
            placeholder="Buscar pelo título (mín. 3 letras)"
            corIcone="#9A8A92"
            limpavel
            style={styles.busca}
          />
          {buscaCurta && <Text style={styles.dica}>Digite pelo menos {MIN_BUSCA} letras para buscar.</Text>}
        </View>

        <View style={styles.tamanhos}>
          <ChipsNeon rotulo="Por página:" opcoes={TAMANHOS} valor={porPagina} onChange={mudarTamanho} />
          {carregando && games.length > 0 && <ActivityIndicator size="small" color={ROSA_NEON} />}
        </View>
      </View>

      <Text style={styles.total}>{resumo()}</Text>
      {!!erro && <Text style={styles.erro}>Erro ao buscar os jogos: {erro}</Text>}

      {carregando && games.length === 0 && <ActivityIndicator size="large" color={ROSA_NEON} style={{ marginTop: 30 }} />}

      <GradeNeon larguraMinima={340} espaco={16} maxColunas={3} alinhar="inicio">
        {games.map(renderCard)}
      </GradeNeon>

      {!carregando && games.length === 0 && (
        <Text style={styles.vazio}>
          {buscaAplicada ? `Nenhum jogo encontrado com "${buscaAplicada}" no título.` : 'Nenhum jogo cadastrado ainda.'}
        </Text>
      )}
      {total > porPagina && renderPaginacao()}

      {/* MODAL DE DETALHES DO JOGO (duplo clique no cartão) */}
      <Modal visible={modalVisible} animationType="fade" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalVisible(false)} accessibilityLabel="Fechar" />
          <View style={styles.modalContent}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {selectedGame?.imagem && (
                <Image source={{ uri: selectedGame.imagem }} style={styles.modalImagem} />
              )}

              <Text style={styles.modalTitulo}>{selectedGame?.titulo}</Text>

              <View style={styles.badgeContainer}>
                <View style={[styles.badge, { backgroundColor: selectedGame?.nivel === 'picante' ? '#E11D48' : selectedGame?.nivel === 'moderado' ? '#F59E0B' : '#16A34A' }]}>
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

              <BotaoPrincipalNeon titulo="Fechar" variante="contorno" raio={12} onPress={() => setModalVisible(false)} style={{ marginTop: 10 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </TelaNeon>
  );
}

const ROSA_TEXTO = '#FF5C98';

const styles = StyleSheet.create({
  // Cabeçalho
  cabecalho: { marginTop: 18, marginBottom: 22, gap: 16 },
  titulo: {
    fontSize: 30, fontWeight: 'bold', color: ROSA_TEXTO,
    textShadowColor: 'rgba(255, 46, 121, 0.65)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 14,
  },
  // "Add itens" à esquerda e "+ Novo game" à direita, na largura toda
  cabecalhoBotoes: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  botaoTopo: { flexShrink: 1 },

  // Busca e itens por página
  filtros: { gap: 18, marginBottom: 18 },
  filtrosLargos: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' },
  buscaCaixa: {},
  busca: { borderRadius: 12, height: 52, backgroundColor: 'rgba(28, 22, 26, 0.78)' },
  dica: { color: '#9A8A92', fontSize: 12, marginTop: 6 },
  tamanhos: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  total: { color: '#9A8A92', fontSize: 15, marginBottom: 16 },
  erro: { color: '#FFB800', marginBottom: 12 },
  vazio: { color: '#9A8A92', textAlign: 'center', marginTop: 20 },

  // Cartão de cada jogo
  card: {
    flex: 1,
    backgroundColor: 'rgba(28, 20, 25, 0.78)',
    borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.10)',
    padding: 18,
  },
  cardRealce: { borderColor: 'rgba(255, 46, 121, 0.55)', boxShadow: '0 0 16px rgba(255, 46, 121, 0.25)' },
  cardTopo: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  cardTextos: { flex: 1, gap: 10, minHeight: 70, justifyContent: 'center' },
  cardTitulo: { fontSize: 20, color: '#fff', fontWeight: '600' },
  icones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  icone: {
    width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255, 46, 121, 0.14)', borderWidth: 1, borderColor: 'rgba(255, 46, 121, 0.22)',
  },
  iconeTxt: { fontSize: 15 },
  cardThumb: { width: 70, height: 70, borderRadius: 12 },
  cardDesc: { color: '#C8B8C0', fontSize: 15, lineHeight: 22 },
  cardMeta: { color: ROSA_TEXTO, fontSize: 15, marginTop: 10 },
  separador: { color: '#7E7077' },
  revisar: { color: '#FFB800', fontWeight: 'bold' },
  acoes: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 12, marginTop: 'auto', paddingTop: 16 },
  tipoInteracao: { flexDirection: 'row', alignItems: 'center', gap: 6, marginRight: 'auto' },
  iconeTipo: { width: 34, height: 34 },

  // Engrenagem do topo
  engrenagem: {
    width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(28, 22, 26, 0.85)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  engrenagemRealce: { borderColor: ROSA_NEON, boxShadow: '0 0 12px rgba(255, 46, 121, 0.5)' },
  engrenagemTxt: { color: '#fff', fontSize: 24, marginTop: -2 },

  // Paginação
  paginacao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 22 },
  infoPagina: { color: '#B9A9B1' },

  // Modal de detalhes
  modalOverlay: { flex: 1, backgroundColor: 'rgba(5, 3, 4, 0.8)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: {
    backgroundColor: 'rgba(26, 19, 23, 0.97)', borderRadius: 22, width: '100%', maxWidth: 520, maxHeight: '85%', padding: 22,
    borderWidth: 1.5, borderColor: 'rgba(255, 46, 121, 0.85)', boxShadow: '0 0 30px 3px rgba(255, 46, 121, 0.3)',
  },
  modalImagem: { width: '100%', height: 220, borderRadius: 14, marginBottom: 16, resizeMode: 'cover' },
  modalTitulo: { fontSize: 24, color: '#fff', fontWeight: 'bold', marginBottom: 12 },
  badgeContainer: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeTexto: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  modalPontos: { color: ROSA_TEXTO, fontSize: 16, fontWeight: 'bold' },
  modalDescricao: { color: '#E6DADF', fontSize: 16, lineHeight: 24, marginBottom: 20 },
  modalInfoRow: { flexDirection: 'row', marginBottom: 10, alignItems: 'flex-start' },
  modalLabel: { color: '#9A8A92', fontWeight: 'bold', width: 90 },
  modalValor: { color: '#fff', flex: 1 },
});
