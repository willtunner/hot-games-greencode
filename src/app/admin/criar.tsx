import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView, Alert, Image, Platform } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { GameService, HotGame } from '../../services/GameService';
import { Formato, Papel, PAPEIS_PADRAO, VAGAS, maiorTag } from '../../services/tags';
import { escolherDaGaleria } from '../../services/imagemGaleria';

export default function CriarEditarGame() {
  const router = useRouter();
  const { id } = useLocalSearchParams();
  const isEdicao = !!id;

  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [imagemUrl, setImagemUrl] = useState<string | null>(null);
  const [itens, setItens] = useState('');
  const [nivel, setNivel] = useState<'leve' | 'moderado' | 'picante'>('leve');
  const [pontos, setPontos] = useState('0');
  const [indicado, setIndicado] = useState<HotGame['indicado']>('ambos');
  const [formato, setFormato] = useState<Formato>('casal');
  const [papeis, setPapeis] = useState<Papel[]>(PAPEIS_PADRAO);
  const [pontuam, setPontuam] = useState<number[]>([]);
  const [uploading, setUploading] = useState(false);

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
        }
      }
    };
    carregarDados();
  }, [id]);

  const handleVoltar = async () => {
    if (!isEdicao) {
      const dadosAtuais: Partial<HotGame> = {
        titulo,
        descricao,
        imagem: imagemUrl,
        itens: itens.split(',').map(i => i.trim()).filter(i => i),
        nivel,
        pontos: Number(pontos) || 0,
        indicado,
        formato,
        papeis: papeis.slice(0, VAGAS[formato]),
        pontuam: pontuam.filter(n => n <= VAGAS[formato])
      };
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

  const handleFileChange = async (event: any) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      setUploading(true);
      const url = await GameService.uploadImagem(file);
      setImagemUrl(url);
    } catch (error: any) {
      Alert.alert("Erro no Upload", error.message);
    } finally {
      setUploading(false);
    }
  };

  const selecionarImagemMobile = async () => {
    try {
      const imagem = await escolherDaGaleria();
      if (!imagem) return;
      setUploading(true);
      setImagemUrl(await GameService.uploadBytes(imagem.bytes, imagem.ext, imagem.contentType));
    } catch (error: any) {
      Alert.alert("Erro no Upload", error.message);
    } finally {
      setUploading(false);
    }
  };

  const salvar = async () => {
    if (!titulo || !descricao) {
      Alert.alert("Atenção", "Preencha pelo menos o título e a descrição.");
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
      titulo,
      descricao,
      imagem: imagemUrl,
      data: dataISO,
      hora: horaFormatada,
      itens: itens.split(',').map(i => i.trim()).filter(i => i),
      nivel,
      pontos: Number(pontos) || 0,
      indicado,
      formato,
      papeis: papeis.slice(0, VAGAS[formato]),
      pontuam: pontuam.filter(n => n <= VAGAS[formato])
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
      Alert.alert("Erro", error.message);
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

        <Text style={styles.label}>Imagem (Upload)</Text>
        <View style={styles.uploadContainer}>
          {imagemUrl && (
            <View style={styles.previewContainer}>
              <Image source={{ uri: imagemUrl }} style={styles.previewImage} />
              <TouchableOpacity onPress={() => setImagemUrl(null)} style={styles.btnRemoverImagem}>
                <Text style={styles.txtRemoverImagem}>Remover Imagem</Text>
              </TouchableOpacity>
            </View>
          )}
          
          {Platform.OS === 'web' ? (
            <input 
              type="file" 
              accept="image/*" 
              onChange={handleFileChange} 
              disabled={uploading}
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
            <TouchableOpacity style={styles.btnUpload} onPress={selecionarImagemMobile} disabled={uploading}>
              <Text style={styles.txtBtnUpload}>{uploading ? 'Enviando...' : 'Selecionar Imagem'}</Text>
            </TouchableOpacity>
          )}
          {uploading && <Text style={styles.txtUploading}>Fazendo upload para o Supabase...</Text>}
        </View>

        <Text style={styles.label}>Itens (separados por vírgula)</Text>
        <TextInput 
          style={styles.input} 
          value={itens} 
          onChangeText={setItens} 
          placeholder="Vela, gelo, algemas" 
          placeholderTextColor="#999" 
        />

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

        <TouchableOpacity style={styles.botaoSalvar} onPress={salvar} disabled={uploading}>
          <Text style={styles.textoSalvar}>{uploading ? 'Salvando...' : 'Salvar Jogo'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.botaoCancelar} onPress={handleCancelar} disabled={uploading}>
          <Text style={styles.textoCancelar}>Cancelar e Limpar Tudo</Text>
        </TouchableOpacity>
      </ScrollView>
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
  txtBtnVoltar: { color: '#e91e63', fontSize: 16, fontWeight: 'bold' },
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
  btnUpload: { 
    backgroundColor: '#1E1E1E', 
    padding: 12, 
    borderRadius: 8, 
    borderWidth: 1, 
    borderColor: '#e91e63', 
    width: '100%', 
    alignItems: 'center' 
  },
  txtBtnUpload: { color: '#e91e63', fontWeight: 'bold' },
  txtUploading: { color: '#e91e63', marginTop: 5 },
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
  nivelTxt: { color: '#aaa', fontWeight: 'bold' },
  nivelTxtAtivo: { color: '#fff' },
  tag: { color: '#fff', fontWeight: 'bold', width: 40, alignSelf: 'center' },
  botaoSalvar: { 
    backgroundColor: '#e91e63', 
    padding: 18, 
    borderRadius: 12, 
    alignItems: 'center', 
    marginTop: 20 
  },
  textoSalvar: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  botaoCancelar: { padding: 18, alignItems: 'center', marginTop: 10, marginBottom: 40 },
  textoCancelar: { color: '#aaa', fontSize: 16, textDecorationLine: 'underline' },
});