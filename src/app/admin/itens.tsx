import React, { useCallback, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator,
  Alert, Platform, Image,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ItemService, ItemJogo, TipoItem } from '../../services/ItemService';
import { GameService } from '../../services/GameService';
import { escolherDaGaleria } from '../../services/imagemGaleria';
import { ItemIcone } from '../../components/itens/ItemIcone';
import { RadioGroup } from '../../components/ui/RadioGroup';
import { ICONES_ITENS, NOMES_ICONES } from '../../constants/iconesItens';
import { limparCacheItens } from '../../hooks/useItensJogo';

const avisar = (msg: string) => (Platform.OS === 'web' ? window.alert(msg) : Alert.alert('Atenção', msg));
const confirmar = (msg: string, acao: () => void) => {
  if (Platform.OS === 'web') {
    if (window.confirm(msg)) acao();
  } else {
    Alert.alert('Confirmar', msg, [{ text: 'Cancelar', style: 'cancel' }, { text: 'Apagar', style: 'destructive', onPress: acao }]);
  }
};

// Cadastro de brinquedos e lugares (admin)
export default function AdminItens() {
  const [itens, setItens] = useState<ItemJogo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  // Formulário (novo ou editando)
  const [editando, setEditando] = useState<ItemJogo | null>(null);
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<TipoItem>('brinquedo');
  const [icone, setIcone] = useState<string | null>(null);
  const [iconeUrl, setIconeUrl] = useState<string | null>(null);
  const [enviandoImagem, setEnviandoImagem] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      setItens(await ItemService.listar());
      setErro('');
    } catch (e: any) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  const limpar = () => {
    setEditando(null);
    setNome('');
    setTipo('brinquedo');
    setIcone(null);
    setIconeUrl(null);
  };

  const editar = (item: ItemJogo) => {
    setEditando(item);
    setNome(item.nome);
    setTipo(item.tipo);
    setIcone(item.icone);
    setIconeUrl(item.icone_url);
  };

  const salvar = async () => {
    if (!nome.trim()) return avisar('Digite o nome do brinquedo ou lugar.');
    setSalvando(true);
    try {
      const dados = { nome: nome.trim(), tipo, icone, icone_url: icone ? null : iconeUrl };
      if (editando) await ItemService.atualizar(editando.id, dados);
      else await ItemService.criar({ ...dados, ordem: itens.filter(i => i.tipo === tipo).length + 1 });
      limparCacheItens();
      limpar();
      await carregar();
    } catch (e: any) {
      avisar(`Erro ao salvar: ${e.message}`);
    } finally {
      setSalvando(false);
    }
  };

  const apagar = () => {
    if (!editando) return;
    confirmar(`Apagar "${editando.nome}"? Ele também sai dos jogos que usavam.`, async () => {
      try {
        await ItemService.apagar(editando.id);
        limparCacheItens();
        limpar();
        await carregar();
      } catch (e: any) {
        avisar(`Erro ao apagar: ${e.message}`);
      }
    });
  };

  // Imagem própria para o ícone
  const usarImagem = (url: string) => {
    setIconeUrl(url);
    setIcone(null);
  };
  const enviarArquivoWeb = async (event: any) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      setEnviandoImagem(true);
      usarImagem(await GameService.uploadImagem(file));
    } catch (e: any) {
      avisar(`Erro no upload: ${e.message}`);
    } finally {
      setEnviandoImagem(false);
      event.target.value = '';
    }
  };
  const enviarImagemCelular = async () => {
    try {
      const imagem = await escolherDaGaleria();
      if (!imagem) return;
      setEnviandoImagem(true);
      usarImagem(await GameService.uploadBytes(imagem.bytes, imagem.ext, imagem.contentType));
    } catch (e: any) {
      avisar(`Erro no upload: ${e.message}`);
    } finally {
      setEnviandoImagem(false);
    }
  };

  const secao = (t: TipoItem, titulo: string) => {
    const lista = itens.filter(i => i.tipo === t);
    return (
      <View style={styles.bloco}>
        <Text style={styles.blocoTitulo}>{titulo} ({lista.length})</Text>
        {!lista.length && <Text style={styles.dica}>Nenhum cadastrado.</Text>}
        <View style={styles.grade}>
          {lista.map(item => (
            <TouchableOpacity
              key={item.id}
              style={[styles.quadrado, editando?.id === item.id && styles.quadradoAtivo]}
              onPress={() => editar(item)}
              accessibilityLabel={`Editar ${item.nome}`}
            >
              <ItemIcone item={item} tamanho={34} />
              <Text style={styles.nomeQuadrado} numberOfLines={2}>{item.nome}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  return (
    <ScrollView style={styles.tela} contentContainerStyle={styles.conteudo} keyboardShouldPersistTaps="handled">
      <View style={styles.largura}>
        <Text style={styles.titulo}>Brinquedos e lugares</Text>
        <Text style={styles.subtitulo}>Toque em um item para editar. Os jogos usam esses itens, e os jogadores marcam o que têm em casa em Configurações.</Text>

        {/* Formulário */}
        <View style={styles.bloco}>
          <Text style={styles.blocoTitulo}>{editando ? `Editando: ${editando.nome}` : 'Novo brinquedo ou lugar'}</Text>

          <Text style={styles.label}>Tipo</Text>
          <RadioGroup
            opcoes={[{ label: 'Brinquedo', valor: 'brinquedo' }, { label: 'Lugar', valor: 'lugar' }]}
            valorSelecionado={tipo}
            onChange={v => setTipo(v as TipoItem)}
          />

          <Text style={styles.label}>Nome</Text>
          <TextInput
            style={styles.input}
            value={nome}
            onChangeText={setNome}
            placeholder="ex.: Banheira"
            placeholderTextColor="#777"
          />

          <Text style={styles.label}>Ícone</Text>
          <View style={styles.previewLinha}>
            <View style={styles.preview}>
              <ItemIcone item={{ nome: nome || '?', icone, icone_url: iconeUrl }} tamanho={48} />
            </View>
            <Text style={styles.dica}>
              {icone ? 'Ícone do app selecionado.' : iconeUrl ? 'Imagem enviada selecionada.' : 'Escolha um ícone abaixo ou envie uma imagem.'}
            </Text>
          </View>

          {/* Ícones que já vêm no app */}
          <View style={styles.gradePequena}>
            {NOMES_ICONES.map(n => (
              <TouchableOpacity
                key={n}
                style={[styles.iconeOpcao, icone === n && styles.iconeOpcaoAtiva]}
                onPress={() => { setIcone(n); setIconeUrl(null); }}
                accessibilityLabel={`Ícone ${n}`}
              >
                <Image source={ICONES_ITENS[n]} style={{ width: 28, height: 28, tintColor: icone === n ? '#fff' : '#bbb' }} resizeMode="contain" />
              </TouchableOpacity>
            ))}
          </View>

          {/* Ou imagem própria */}
          {Platform.OS === 'web' ? (
            <input
              type="file"
              accept="image/*"
              onChange={enviarArquivoWeb}
              disabled={enviandoImagem}
              style={{ color: '#fff', marginTop: 12, padding: 10, backgroundColor: '#121212', borderRadius: 8, border: 'none' }}
            />
          ) : (
            <TouchableOpacity style={styles.btnSecundario} onPress={enviarImagemCelular} disabled={enviandoImagem}>
              <Text style={styles.txtSecundario}>{enviandoImagem ? 'Enviando...' : 'Enviar imagem própria'}</Text>
            </TouchableOpacity>
          )}
          {enviandoImagem && <Text style={styles.dica}>Enviando imagem...</Text>}
          <Text style={[styles.dica, { marginTop: 8 }]}>
            Imagem própria: use PNG com fundo transparente e o desenho em uma cor só (como os ícones acima). O app pinta o desenho na cor dos outros ícones; um fundo que não seja transparente vira um quadrado colorido.
          </Text>

          <TouchableOpacity style={[styles.btnPrimario, (salvando || enviandoImagem) && { opacity: 0.5 }]} onPress={salvar} disabled={salvando || enviandoImagem}>
            {salvando ? <ActivityIndicator color="#fff" /> : <Text style={styles.txtBtn}>{editando ? 'Salvar alterações' : 'Cadastrar'}</Text>}
          </TouchableOpacity>
          {editando && (
            <View style={styles.linha}>
              <TouchableOpacity style={[styles.btnSecundario, styles.flex]} onPress={limpar}>
                <Text style={styles.txtSecundario}>Cancelar edição</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnPerigo, styles.flex]} onPress={apagar}>
                <Text style={styles.txtBtn}>Apagar</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {carregando && !itens.length ? (
          <ActivityIndicator size="large" color="#e91e63" style={{ marginTop: 20 }} />
        ) : (
          <>
            {!!erro && <Text style={styles.erro}>Erro ao carregar: {erro}</Text>}
            {secao('brinquedo', '🧸 Brinquedos')}
            {secao('lugar', '🛏️ Lugares')}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#121212' },
  conteudo: { padding: 20, paddingTop: 70, paddingBottom: 40 },
  largura: { width: '100%', maxWidth: 760, alignSelf: 'center' },
  titulo: { fontSize: 26, color: '#fff', fontWeight: 'bold', textAlign: 'center' },
  subtitulo: { color: '#999', textAlign: 'center', marginTop: 6, marginBottom: 20 },
  bloco: { backgroundColor: '#1E1E1E', borderRadius: 14, borderWidth: 1, borderColor: '#333', padding: 16, marginBottom: 18 },
  blocoTitulo: { color: '#fff', fontSize: 18, fontWeight: 'bold', marginBottom: 12 },
  label: { color: '#e91e63', fontWeight: 'bold', marginBottom: 6, marginTop: 6 },
  input: { backgroundColor: '#121212', color: '#fff', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#333', fontSize: 16 },
  dica: { color: '#888', fontSize: 13, flexShrink: 1 },
  erro: { color: '#ffb300', textAlign: 'center', marginBottom: 12 },
  previewLinha: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  preview: { width: 64, height: 64, borderRadius: 12, backgroundColor: '#121212', borderWidth: 1, borderColor: '#333', alignItems: 'center', justifyContent: 'center' },
  gradePequena: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  iconeOpcao: { width: 44, height: 44, borderRadius: 8, backgroundColor: '#121212', borderWidth: 1, borderColor: '#333', alignItems: 'center', justifyContent: 'center' },
  iconeOpcaoAtiva: { backgroundColor: '#e91e63', borderColor: '#ff80ab' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quadrado: { width: 84, height: 84, borderRadius: 12, backgroundColor: '#121212', borderWidth: 1, borderColor: '#333', alignItems: 'center', justifyContent: 'center', padding: 6, gap: 4 },
  quadradoAtivo: { borderColor: '#e91e63', borderWidth: 2 },
  nomeQuadrado: { color: '#ccc', fontSize: 11, textAlign: 'center', lineHeight: 13 },
  linha: { flexDirection: 'row', gap: 10, marginTop: 10 },
  flex: { flex: 1 },
  btnPrimario: { backgroundColor: '#e91e63', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 16 },
  btnSecundario: { padding: 12, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: '#555', marginTop: 12 },
  btnPerigo: { backgroundColor: '#b71c1c', padding: 12, borderRadius: 10, alignItems: 'center', marginTop: 12 },
  txtBtn: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  txtSecundario: { color: '#ccc', fontWeight: 'bold', fontSize: 15 },
});
