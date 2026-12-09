import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView, Alert, Image, Platform, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { GameService, HotGame } from '../../services/GameService';
import { Formato, Papel, PAPEIS_PADRAO, VAGAS, maiorTag } from '../../services/tags';
import { escolherDaGaleria } from '../../services/imagemGaleria';
import { ItemService, ItemJogo } from '../../services/ItemService';
import { GradeItens } from '../../components/itens/GradeItens';
import { ModalImagem } from '../../components/ui/ModalImagem';

// Para onde vai a imagem enviada: card, pose dele ou pose dela
type Destino = 'card' | 'ele' | 'ela';

export default function CriarEditarGame() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const isEdicao = !!id;

  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [imagemUrl, setImagemUrl] = useState<string | null>(null);
  const [imagemAmpliada, setImagemAmpliada] = useState<string | null>(null); // imagem aberta em tamanho grande
  const [itens, setItens] = useState('');
  const [nivel, setNivel] = useState<'leve' | 'moderado' | 'picante'>('leve');
  const [pontos, setPontos] = useState('0');
  const [indicado, setIndicado] = useState<HotGame['indicado']>('ambos');
  const [formato, setFormato] = useState<Formato>('casal');
  const [papeis, setPapeis] = useState<Papel[]>(PAPEIS_PADRAO);
  const [pontuam, setPontuam] = useState<number[]>([]);
  const [imagemEle, setImagemEle] = useState<string | null>(null);
  const [imagemEla, setImagemEla] = useState<string | null>(null);
  const [solicitarCamera, setSolicitarCamera] = useState(false);
  const [solicitarChat, setSolicitarChat] = useState(false);
  // Formulário só aparece depois de carregar o jogo (edição) ou o rascunho (novo)
  const [carregandoDados, setCarregandoDados] = useState(true);
  // Brinquedos e lugares que este jogo usa
  const [itensCadastrados, setItensCadastrados] = useState<ItemJogo[]>([]);
  const [itensIds, setItensIds] = useState<string[]>([]);

  useEffect(() => {
    ItemService.listar().then(setItensCadastrados).catch(() => setItensCadastrados([]));
  }, []);

  const alternarItem = (item: ItemJogo) =>
    setItensIds(atual => (atual.includes(item.id) ? atual.filter(i => i !== item.id) : [...atual, item.id]));
  const [uploading, setUploading] = useState<Destino | null>(null);

  // Quem ganha os pontos define quais fotos de pose aparecem
  const marcados = pontuam.filter(n => n <= VAGAS[formato]).map(n => papeis[n - 1]);
  const precisaEle = marcados.includes('homem');
  const precisaEla = marcados.includes('mulher');

  const setters: Record<Destino, (url: string | null) => void> = {
    card: setImagemUrl,
    ele: setImagemEle,
    ela: setImagemEla,
  };

  // Campos que vão para o banco e para o rascunho
  const dadosDoFormulario = () => ({
    titulo,
    descricao,
    imagem: imagemUrl,
    itens: itens.split(',').map(i => i.trim()).filter(i => i),
    nivel,
    pontos: Number(pontos) || 0,
    indicado,
    formato,
    papeis: papeis.slice(0, VAGAS[formato]),
    pontuam: pontuam.filter(n => n <= VAGAS[formato]),
    // Fotos de pose só valem para desafios com câmera
    imagem_ele: solicitarCamera && precisaEle ? imagemEle : null,
    imagem_ela: solicitarCamera && precisaEla ? imagemEla : null,
    solicitar_camera: solicitarCamera,
    solicitar_chat: solicitarChat,
    itens_ids: itensIds,
  });

  useEffect(() => {
    const carregarDados = async () => {
      if (isEdicao) {
        const games = await GameService.listarTodos();
        const game = games.find(g => g.id === id);
        if (game) {
          setTitulo(game.titulo);
          setDescricao(game.descricao);
          setImagemUrl(game.imagem || null);
          setItens(game.itens.join(', '));
          setNivel(game.nivel);
          setPontos(String(game.pontos));
          setIndicado(game.indicado || 'ambos');
          setFormato(game.formato || 'casal');
          setPapeis(PAPEIS_PADRAO.map((p, i) => game.papeis?.[i] ?? p));
          setPontuam(game.pontuam ?? []);
          setImagemEle(game.imagem_ele ?? null);
          setImagemEla(game.imagem_ela ?? null);
          setSolicitarCamera(!!game.solicitar_camera);
          setSolicitarChat(!!game.solicitar_chat);
          setItensIds(game.itens_ids ?? []);
        }
      } else {
        const rascunho = await GameService.obterRascunho();
        if (rascunho) {
          setTitulo(rascunho.titulo || '');
          setDescricao(rascunho.descricao || '');
          setImagemUrl(rascunho.imagem || null);
          setItens(rascunho.itens ? rascunho.itens.join(', ') : '');
          setNivel(rascunho.nivel || 'leve');
          setPontos(String(rascunho.pontos || 0));
          setIndicado(rascunho.indicado || 'ambos');
          setFormato(rascunho.formato || 'casal');
          setPapeis(PAPEIS_PADRAO.map((p, i) => rascunho.papeis?.[i] ?? p));
          setPontuam(rascunho.pontuam ?? []);
          setImagemEle(rascunho.imagem_ele ?? null);
          setImagemEla(rascunho.imagem_ela ?? null);
          setSolicitarCamera(!!rascunho.solicitar_camera);
          setSolicitarChat(!!rascunho.solicitar_chat);
          setItensIds(rascunho.itens_ids ?? []);
        }
      }
    };
    setCarregandoDados(true);
    carregarDados()
      .catch(e => console.error('Erro ao carregar o jogo:', e))
      .finally(() => setCarregandoDados(false));
  }, [id]);

  const handleVoltar = async () => {
    // Ainda carregando: não grava rascunho vazio por cima do que existe
    if (!isEdicao && !carregandoDados) {
      const dadosAtuais: Partial<HotGame> = dadosDoFormulario();
      await GameService.salvarRascunho(dadosAtuais);
    }
    router.replace('/admin/dashboard');
  };

  const handleCancelar = async () => {
    if (Platform.OS === 'web') {
      const confirm = window.confirm("Deseja apagar tudo e voltar?");
      if (confirm) {
        await GameService.limparRascunho();
        router.replace('/admin/dashboard');
      }
    } else {
      Alert.alert("Cancelar", "Deseja apagar tudo e voltar?", [
        { text: "Não", style: "cancel" },
        { text: "Sim", style: "destructive", onPress: async () => {
          await GameService.limparRascunho();
          router.replace('/admin/dashboard');
        }}
      ]);
    }
  };

  const avisarErroUpload = (mensagem: string) => {
    if (Platform.OS === 'web') window.alert(`Erro no upload: ${mensagem}`);
    else Alert.alert("Erro no Upload", mensagem);
  };

  // Web: arquivo escolhido no <input type="file">
  const handleFileChange = (destino: Destino) => async (event: any) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      setUploading(destino);
      setters[destino](await GameService.uploadImagem(file));
    } catch (error: any) {
      avisarErroUpload(error.message);
    } finally {
      setUploading(null);
      event.target.value = ''; // permite escolher o mesmo arquivo de novo
    }
  };

  // Celular: galeria
  const selecionarImagemMobile = async (destino: Destino) => {
    try {
      const imagem = await escolherDaGaleria();
      if (!imagem) return;
      setUploading(destino);
      setters[destino](await GameService.uploadBytes(imagem.bytes, imagem.ext, imagem.contentType));
    } catch (error: any) {
      avisarErroUpload(error.message);
    } finally {
      setUploading(null);
    }
  };

  const campoImagem = (destino: Destino, url: string | null, textoBotao: string) => (
    <View style={styles.uploadContainer}>
      {url && (
        <View style={styles.previewContainer}>
          {/* Clique/toque na imagem para ver em tamanho grande */}
          <TouchableOpacity onPress={() => setImagemAmpliada(url)} activeOpacity={0.8} accessibilityRole="imagebutton" accessibilityLabel="Ver imagem em tamanho grande">
            <Image source={{ uri: url }} style={styles.previewImage} />
            <Text style={styles.dicaAmpliar}>Toque para ampliar</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setters[destino](null)} style={styles.btnRemoverImagem}>
            <Text style={styles.txtRemoverImagem}>Remover Imagem</Text>
          </TouchableOpacity>
        </View>
      )}

      {Platform.OS === 'web' ? (
        <input
          type="file"
          accept="image/*"
          onChange={handleFileChange(destino)}
          disabled={!!uploading}
          style={{
            color: '#fff',
            marginTop: 10,
            padding: 10,
            backgroundColor: '#1E1E1E',
            borderRadius: 8,
            width: '100%',
            opacity: uploading ? 0.5 : 1,
            border: 'none'
          }}
        />
      ) : (
        <TouchableOpacity style={styles.btnUpload} onPress={() => selecionarImagemMobile(destino)} disabled={!!uploading}>
          <Text style={styles.txtBtnUpload}>{uploading === destino ? 'Enviando...' : textoBotao}</Text>
        </TouchableOpacity>
      )}
      {uploading === destino && <Text style={styles.txtUploading}>Fazendo upload para o Supabase...</Text>}
    </View>
  );

  const salvar = async () => {
    if (!titulo || !descricao) {
      if (Platform.OS === 'web') window.alert("Preencha pelo menos o título e a descrição.");
      else Alert.alert("Atenção", "Preencha pelo menos o título e a descrição.");
      return;
    }

    if (maiorTag(`${titulo} ${descricao}`) > VAGAS[formato]) {
      const aviso = `O formato ${formato} aceita só até [P${VAGAS[formato]}].`;
      if (Platform.OS === 'web') window.alert(aviso);
      else Alert.alert("Atenção", aviso);
      return;
    }

    if (!pontuam.some(n => n <= VAGAS[formato])) {
      const aviso = 'Marque quem ganha os pontos (abaixo da descrição).';
      if (Platform.OS === 'web') window.alert(aviso);
      else Alert.alert("Atenção", aviso);
      return;
    }

    const agora = new Date();
    const dataISO = agora.toISOString();
    const horaFormatada = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const gameData: HotGame = {
      ...dadosDoFormulario(),
      data: dataISO,
      hora: horaFormatada,
    };

    try {
      if (isEdicao) {
        await GameService.atualizar(id as string, gameData);
      } else {
        await GameService.criar(gameData);
        await GameService.limparRascunho();
      }
      router.replace('/admin/dashboard');
    } catch (error: any) {
      // Na web o Alert.alert não aparece: usa o alerta do navegador
      if (Platform.OS === 'web') window.alert(`Erro ao salvar: ${error.message}`);
      else Alert.alert("Erro", error.message);
    }
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.btnVoltar} onPress={handleVoltar}>
          <Text style={styles.txtBtnVoltar}>← Voltar</Text>
        </TouchableOpacity>
        <Text style={styles.titulo}>{isEdicao ? 'Editar Jogo' : 'Novo Jogo'}</Text>
        <View style={styles.spacer} />
      </View>

      {carregandoDados ? (
        <View style={styles.carregando}>
          <ActivityIndicator size="large" color="#e91e63" />
          <Text style={styles.txtCarregando}>{isEdicao ? 'Carregando o jogo...' : 'Carregando...'}</Text>
        </View>
      ) : (
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.label}>Título</Text>
        <TextInput 
          style={styles.input} 
          value={titulo} 
          onChangeText={setTitulo} 
          placeholder="Ex: Beijo no pescoço" 
          placeholderTextColor="#999" 
        />

        <Text style={styles.label}>Descrição (toque numa tag para inserir)</Text>
        <View style={styles.niveis}>
          {papeis.slice(0, VAGAS[formato]).map((papel, i) => (
            <TouchableOpacity
              key={i}
              style={styles.nivelBtn}
              onPress={() => setDescricao(d => `${d}${d && !d.endsWith(' ') ? ' ' : ''}[P${i + 1}] `)}
            >
              <Text style={styles.nivelTxt}>[P{i + 1}] {papel === 'homem' ? 'Ele' : 'Ela'}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TextInput 
          style={styles.inputMultiline} 
          multiline 
          numberOfLines={4} 
          value={descricao} 
          onChangeText={setDescricao} 
          placeholder="Ex: [P1] beija o pescoço de [P2]" 
          placeholderTextColor="#999" 
        />

        <Text style={styles.label}>Quem ganha os pontos (e precisa aceitar)</Text>
        <View style={styles.niveis}>
          {papeis.slice(0, VAGAS[formato]).map((papel, i) => {
            const marcado = pontuam.includes(i + 1);
            return (
              <TouchableOpacity
                key={i}
                style={[styles.nivelBtn, marcado && styles.nivelAtivo]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: marcado }}
                onPress={() => setPontuam(atual => marcado ? atual.filter(n => n !== i + 1) : [...atual, i + 1].sort())}
              >
                <Text style={[styles.nivelTxt, marcado && styles.nivelTxtAtivo]}>
                  {marcado ? '☑' : '☐'} P{i + 1} {papel === 'homem' ? 'Ele' : 'Ela'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.linhaOpcoes}>
          <TouchableOpacity
            style={[styles.checkCamera, styles.flex1, solicitarCamera && styles.nivelAtivo]}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: solicitarCamera }}
            onPress={() => setSolicitarCamera(v => !v)}
          >
            <Text style={[styles.nivelTxt, solicitarCamera && styles.nivelTxtAtivo]}>
              {solicitarCamera ? '☑' : '☐'} 📷 Ativar Câmera
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.checkCamera, styles.flex1, solicitarChat && styles.nivelAtivo]}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: solicitarChat }}
            onPress={() => setSolicitarChat(v => !v)}
          >
            <Text style={[styles.nivelTxt, solicitarChat && styles.nivelTxtAtivo]}>
              {solicitarChat ? '☑' : '☐'} 💬 Ativar Chat
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.dica}>
          Câmera: quem precisa aceitar tira uma foto (com a foto de exemplo no canto) e envia. Chat: quem precisa aceitar escreve uma mensagem para o parceiro ler. Com os dois marcados, primeiro a mensagem e depois a foto.
        </Text>

        {/* Foto de exemplo de pose: só para desafios com câmera, uma para cada pessoa marcada acima */}
        {solicitarCamera && precisaEle && (
          <>
            <Text style={styles.label}>Foto de exemplo dele (pose)</Text>
            {campoImagem('ele', imagemEle, 'Selecionar foto dele')}
          </>
        )}
        {solicitarCamera && precisaEla && (
          <>
            <Text style={styles.label}>Foto de exemplo dela (pose)</Text>
            {campoImagem('ela', imagemEla, 'Selecionar foto dela')}
          </>
        )}
        {solicitarCamera && !precisaEle && !precisaEla && (
          <Text style={styles.dica}>Marque acima quem ganha os pontos para adicionar a foto de exemplo dele ou dela.</Text>
        )}

        <Text style={styles.label}>Imagem do card (opcional)</Text>
        {campoImagem('card', imagemUrl, 'Selecionar Imagem')}

        {/* Brinquedos e lugares: toque para marcar o que este jogo usa */}
        <Text style={styles.label}>🧸 Brinquedos que o jogo usa</Text>
        <GradeItens
          itens={itensCadastrados.filter(i => i.tipo === 'brinquedo')}
          selecionados={itensIds}
          onAlternar={alternarItem}
          vazio="Nenhum brinquedo cadastrado. Cadastre em Brinquedos e lugares, no painel."
        />
        <Text style={[styles.label, { marginTop: 14 }]}>🛏️ Lugares que o jogo usa</Text>
        <GradeItens
          itens={itensCadastrados.filter(i => i.tipo === 'lugar')}
          selecionados={itensIds}
          onAlternar={alternarItem}
          vazio="Nenhum lugar cadastrado. Cadastre em Brinquedos e lugares, no painel."
        />
        <Text style={styles.dica}>
          Opcional. O jogo aparece com mais frequência para quem marcou esses itens em Configurações, e não aparece para quem marcou itens mas não tem estes.
        </Text>

        <Text style={styles.label}>Nível</Text>
        <View style={styles.niveis}>
          {(['leve', 'moderado', 'picante'] as const).map(n => (
            <TouchableOpacity 
              key={n} 
              style={[styles.nivelBtn, nivel === n && styles.nivelAtivo]} 
              onPress={() => setNivel(n)}
            >
              <Text style={[styles.nivelTxt, nivel === n && styles.nivelTxtAtivo]}>{n.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Indicado</Text>
        <View style={styles.niveis}>
          {(['homem', 'mulher', 'ambos'] as const).map(op => (
            <TouchableOpacity
              key={op}
              style={[styles.nivelBtn, indicado === op && styles.nivelAtivo]}
              onPress={() => setIndicado(op)}
            >
              <Text style={[styles.nivelTxt, indicado === op && styles.nivelTxtAtivo]}>{op.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.niveis}>
          {(['casal', 'trisal', 'casais'] as const).map(op => (
            <TouchableOpacity
              key={op}
              style={[styles.nivelBtn, formato === op && styles.nivelAtivo]}
              onPress={() => setFormato(op)}
            >
              <Text style={[styles.nivelTxt, formato === op && styles.nivelTxtAtivo]}>{op.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Quem é cada participante</Text>
        {papeis.slice(0, VAGAS[formato]).map((papel, i) => (
          <View key={i} style={styles.niveis}>
            <Text style={styles.tag}>[P{i + 1}]</Text>
            {(['homem', 'mulher'] as const).map(op => (
              <TouchableOpacity
                key={op}
                style={[styles.nivelBtn, papel === op && styles.nivelAtivo]}
                onPress={() => setPapeis(atual => atual.map((p, j) => (j === i ? op : p)))}
              >
                <Text style={[styles.nivelTxt, papel === op && styles.nivelTxtAtivo]}>{op === 'homem' ? 'ELE' : 'ELA'}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ))}

        <Text style={styles.label}>Pontos</Text>
        <TextInput 
          style={styles.input} 
          keyboardType="numeric" 
          value={pontos} 
          onChangeText={setPontos} 
          placeholder="10" 
          placeholderTextColor="#999" 
        />

        <TouchableOpacity style={styles.botaoSalvar} onPress={salvar} disabled={!!uploading}>
          <Text style={styles.textoSalvar}>{uploading ? 'Aguarde o upload...' : 'Salvar Jogo'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.botaoCancelar} onPress={handleCancelar} disabled={!!uploading}>
          <Text style={styles.textoCancelar}>Cancelar e Limpar Tudo</Text>
        </TouchableOpacity>
      </ScrollView>
      )}

      <ModalImagem uri={imagemAmpliada} onFechar={() => setImagemAmpliada(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: '#121212' },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 20, 
    paddingTop: 50, 
    paddingBottom: 10 
  },
  btnVoltar: { padding: 10 },
  txtBtnVoltar: { color: '#e91e63', fontSize: 15, fontWeight: 'bold' },
  titulo: { fontSize: 24, color: '#fff', fontWeight: 'bold' },
  spacer: { width: 60 },
  container: { flexGrow: 1, padding: 20, paddingTop: 10 },
  label: { color: '#e91e63', fontWeight: 'bold', marginBottom: 5, marginTop: 10 },
  input: { 
    backgroundColor: '#1E1E1E', 
    color: '#fff', 
    borderWidth: 1, 
    borderColor: '#333', 
    borderRadius: 8, 
    padding: 12, 
    fontSize: 16, 
    marginBottom: 10 
  },
  inputMultiline: { 
    backgroundColor: '#1E1E1E', 
    color: '#fff', 
    borderWidth: 1, 
    borderColor: '#333', 
    borderRadius: 8, 
    padding: 12, 
    fontSize: 16, 
    marginBottom: 10, 
    textAlignVertical: 'top', 
    minHeight: 80 
  },
  uploadContainer: { marginBottom: 15, alignItems: 'center' },
  previewContainer: { alignItems: 'center', marginBottom: 10 },
  previewImage: { width: 150, height: 150, borderRadius: 8, resizeMode: 'cover' },
  btnRemoverImagem: { marginTop: 5 },
  txtRemoverImagem: { color: '#e91e63', fontSize: 12 },
  dicaAmpliar: { color: '#888', fontSize: 11, textAlign: 'center', marginTop: 4 },
  btnUpload: { 
    backgroundColor: '#1E1E1E', 
    padding: 12, 
    borderRadius: 8, 
    borderWidth: 1, 
    borderColor: '#e91e63', 
    width: '100%', 
    alignItems: 'center' 
  },
  txtBtnUpload: { color: '#e91e63', fontWeight: 'bold', fontSize: 13 },
  txtUploading: { color: '#e91e63', marginTop: 5 },
  carregando: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  txtCarregando: { color: '#aaa', fontSize: 15 },
  niveis: { flexDirection: 'row', gap: 10, marginBottom: 15 },
  nivelBtn: { 
    flex: 1, 
    backgroundColor: '#1E1E1E', 
    padding: 12, 
    borderRadius: 8, 
    alignItems: 'center', 
    borderWidth: 1, 
    borderColor: '#333' 
  },
  nivelAtivo: { backgroundColor: '#e91e63', borderColor: '#e91e63' },
  nivelTxt: { color: '#aaa', fontWeight: 'bold', fontSize: 12.5 },
  nivelTxtAtivo: { color: '#fff' },
  tag: { color: '#fff', fontWeight: 'bold', width: 40, alignSelf: 'center' },
  dica: { color: '#888', fontSize: 12, marginBottom: 12 },
  linhaOpcoes: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  checkCamera: {
    backgroundColor: '#1E1E1E',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
    marginTop: 5,
    marginBottom: 6,
  },
  botaoSalvar: { 
    backgroundColor: '#e91e63', 
    padding: 18, 
    borderRadius: 12, 
    alignItems: 'center', 
    marginTop: 20 
  },
  textoSalvar: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  botaoCancelar: { padding: 18, alignItems: 'center', marginTop: 10, marginBottom: 40 },
  textoCancelar: { color: '#aaa', fontSize: 14, textDecorationLine: 'underline' },
});