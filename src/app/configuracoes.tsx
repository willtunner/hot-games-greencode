import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator,
  Alert, Platform, Image, RefreshControl,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { AuthService } from '../services/AuthService';
import { Perfil, ProfileService } from '../services/ProfileService';
import { RadioGroup } from '../components/ui/RadioGroup';
import {
  RelacionamentoService, SituacaoRelacionamento, TipoRelacionamento, Relacionamento,
  descreverRelacionamento, nomeDaPessoa, papelNoRelacionamento, rotuloTipo,
} from '../services/RelacionamentoService';
import { ConfigService, TIMER_MAXIMO } from '../services/ConfigService';
import { ItemService, ItemJogo } from '../services/ItemService';
import { GradeItens } from '../components/itens/GradeItens';

type Estado = TipoRelacionamento | 'solteiro';

const OPCOES = [
  { label: 'Namorada(o)', valor: 'namoro' },
  { label: 'Casada(o)', valor: 'casamento' },
  { label: 'Solteira(o)', valor: 'solteiro' },
  { label: 'Color friends', valor: 'amizade_colorida' },
];

// Avisos que funcionam também na web (lá o Alert.alert não aparece)
const avisar = (titulo: string, msg: string) => {
  if (Platform.OS === 'web') window.alert(msg);
  else Alert.alert(titulo, msg);
};
const confirmar = (titulo: string, msg: string, acao: () => void) => {
  if (Platform.OS === 'web') {
    if (window.confirm(msg)) acao();
  } else {
    Alert.alert(titulo, msg, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Confirmar', style: 'destructive', onPress: acao },
    ]);
  }
};

const somenteNumeros = (t: string) => {
  const d = t.replace(/\D/g, '').slice(0, 2);
  if (!d) return '';
  return String(Math.min(TIMER_MAXIMO, Number(d)));
};

export default function Configuracoes() {
  const router = useRouter();
  const [carregando, setCarregando] = useState(true);
  const [logado, setLogado] = useState(false);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [situacao, setSituacao] = useState<SituacaoRelacionamento>({ atual: null, enviado: null, recebidos: [] });
  const [estado, setEstado] = useState<Estado>('casamento');
  const [alvo, setAlvo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');

  // Timer da câmera
  const [timer1, setTimer1] = useState('');
  const [timer2, setTimer2] = useState('');
  const [timerSalvo, setTimerSalvo] = useState(false);

  // Brinquedos e lugares que tenho em casa
  const [userId, setUserId] = useState<string | null>(null);
  const [itens, setItens] = useState<ItemJogo[]>([]);
  const [meusItens, setMeusItens] = useState<Set<string>>(new Set());
  const [erroItens, setErroItens] = useState('');

  const carregarRelacionamento = useCallback(async () => {
    try {
      setSituacao(await RelacionamentoService.minhaSituacao());
      setErro('');
    } catch (e: any) {
      setErro(e.message);
    }
  }, []);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const [t1, t2] = await ConfigService.obterTimers();
      setTimer1(String(t1));
      setTimer2(String(t2));
      const user = await AuthService.obterUsuarioAtual();
      setLogado(!!user);
      setUserId(user?.id ?? null);
      if (user) {
        setPerfil(await ProfileService.obterPerfilCompleto(user.id));
        await carregarRelacionamento();
        try {
          const [todos, meus] = await Promise.all([ItemService.listar(), ItemService.meus(user.id)]);
          setItens(todos);
          setMeusItens(new Set(meus));
          setErroItens('');
        } catch (e: any) {
          setErroItens(e.message);
        }
      }
    } finally {
      setCarregando(false);
    }
  }, [carregarRelacionamento]);

  useFocusEffect(useCallback(() => { carregar(); }, [carregar]));

  // Enquanto a tela está aberta, confere se a outra pessoa aceitou/enviou um pedido
  useEffect(() => {
    if (!logado) return;
    const t = setInterval(carregarRelacionamento, 5000);
    return () => clearInterval(t);
  }, [logado, carregarRelacionamento]);

  const executar = async (acao: () => Promise<void>, sucesso?: string) => {
    setOcupado(true);
    setErro('');
    try {
      await acao();
      await carregarRelacionamento();
      if (sucesso) avisar('Pronto', sucesso);
    } catch (e: any) {
      setErro(e.message);
    } finally {
      setOcupado(false);
    }
  };

  const enviarPedido = () => {
    if (estado === 'solteiro') return;
    if (!alvo.trim()) return setErro('Digite o e-mail ou o nickname da pessoa.');
    executar(async () => {
      await RelacionamentoService.solicitar(alvo, estado);
      setAlvo('');
    }, 'Pedido enviado! Ele só aparece no perfil depois que a pessoa aceitar.');
  };

  const removerConjuge = (rel: Relacionamento) =>
    confirmar('Remover cônjuge', `Remover ${nomeDaPessoa(rel.outro)} como seu cônjuge? Isso vale para os dois.`, () =>
      executar(() => RelacionamentoService.remover(rel.id), 'Cônjuge removido.'));

  // Toque no item: marca/desmarca na hora (salva no banco)
  const alternarItem = async (item: ItemJogo) => {
    if (!userId) return;
    const tenho = !meusItens.has(item.id);
    const atualizar = (marcar: boolean) =>
      setMeusItens(atual => {
        const novo = new Set(atual);
        if (marcar) novo.add(item.id); else novo.delete(item.id);
        return novo;
      });
    atualizar(tenho);
    try {
      await ItemService.marcar(userId, item.id, tenho);
      setErroItens('');
    } catch (e: any) {
      atualizar(!tenho); // volta como estava
      setErroItens(e.message);
    }
  };

  const blocoItens = (tipo: 'brinquedo' | 'lugar', titulo: string, texto: string) => (
    <View style={styles.bloco}>
      <Text style={styles.blocoTitulo}>{titulo}</Text>
      {logado ? (
        <>
          <Text style={styles.texto}>{texto}</Text>
          <GradeItens
            itens={itens.filter(i => i.tipo === tipo)}
            selecionados={meusItens}
            onAlternar={alternarItem}
            vazio="Nenhum cadastrado ainda."
          />
          {!!erroItens && <Text style={styles.erro}>{erroItens}</Text>}
        </>
      ) : (
        <Text style={styles.texto}>Entre na sua conta para marcar o que você tem.</Text>
      )}
    </View>
  );

  const salvarTimers = async () => {
    const a = Number(timer1 || 0);
    const b = Number(timer2 || 0);
    await ConfigService.salvarTimers(a, b);
    setTimer1(String(a));
    setTimer2(String(b));
    setTimerSalvo(true);
    setTimeout(() => setTimerSalvo(false), 2500);
  };

  if (carregando && !perfil && !timer1) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#e91e63" /></View>;
  }

  const { atual, enviado, recebidos } = situacao;

  const pessoa = (rel: Relacionamento) => (
    <View style={styles.pessoa}>
      {!!rel.outro.avatar_url && <Image source={{ uri: rel.outro.avatar_url }} style={styles.avatar} />}
      <View style={{ flex: 1 }}>
        <Text style={styles.nomePessoa}>{nomeDaPessoa(rel.outro)}</Text>
        {!!rel.outro.nickname && <Text style={styles.nick}>@{rel.outro.nickname}</Text>}
      </View>
    </View>
  );

  const blocoConjuge = () => {
    if (!logado) {
      return (
        <>
          <Text style={styles.texto}>Entre na sua conta para adicionar um cônjuge.</Text>
          <TouchableOpacity style={styles.btnPrimario} onPress={() => router.push('/online/login')}>
            <Text style={styles.txtBtn}>Fazer login</Text>
          </TouchableOpacity>
        </>
      );
    }

    return (
      <>
        {/* Pedidos recebidos */}
        {recebidos.map(r => (
          <View key={r.id} style={styles.pedido}>
            <Text style={styles.pedidoTitulo}>💌 Pedido recebido</Text>
            {pessoa(r)}
            <Text style={styles.texto}>
              {nomeDaPessoa(r.outro)} quer registrar vocês como <Text style={styles.destaque}>{rotuloTipo(r.tipo)}</Text>.
              {perfil ? ` Você vai aparecer como ${papelNoRelacionamento(r.tipo, perfil.genero)} de ${nomeDaPessoa(r.outro)}.` : ''}
            </Text>
            <View style={styles.linha}>
              <TouchableOpacity
                style={[styles.btnSecundario, styles.flex]}
                onPress={() => executar(() => RelacionamentoService.responder(r.id, false))}
                disabled={ocupado}
              >
                <Text style={styles.txtSecundario}>Recusar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btnPrimario, styles.flex, { marginTop: 0 }]}
                onPress={() => executar(() => RelacionamentoService.responder(r.id, true), 'Agora vocês aparecem juntos no perfil! 💕')}
                disabled={ocupado}
              >
                <Text style={styles.txtBtn}>Aceitar</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        {atual ? (
          // Cônjuge confirmado
          <View style={styles.confirmado}>
            {pessoa(atual)}
            <Text style={styles.relacao}>💍 {perfil ? descreverRelacionamento(perfil, atual) : rotuloTipo(atual.tipo)}</Text>
            <Text style={styles.nick}>{rotuloTipo(atual.tipo)}</Text>
            <TouchableOpacity style={styles.btnPerigo} onPress={() => removerConjuge(atual)} disabled={ocupado}>
              <Text style={styles.txtBtn}>Remover cônjuge</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <RadioGroup opcoes={OPCOES} valorSelecionado={estado} onChange={v => { setEstado(v as Estado); setErro(''); }} />

            {estado === 'solteiro' ? (
              <Text style={styles.texto}>Você aparece como solteira(o). Para adicionar alguém, escolha outra opção.</Text>
            ) : enviado ? (
              // Pedido enviado aguardando
              <View style={styles.pedido}>
                <Text style={styles.pedidoTitulo}>⏳ Aguardando resposta</Text>
                {pessoa(enviado)}
                <Text style={styles.texto}>
                  Pedido de <Text style={styles.destaque}>{rotuloTipo(enviado.tipo)}</Text> enviado. Só aparece no perfil depois que {nomeDaPessoa(enviado.outro)} aceitar.
                </Text>
                <TouchableOpacity
                  style={styles.btnSecundario}
                  onPress={() => executar(() => RelacionamentoService.remover(enviado.id), 'Pedido cancelado.')}
                  disabled={ocupado}
                >
                  <Text style={styles.txtSecundario}>Cancelar pedido</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <Text style={styles.label}>E-mail ou nickname da pessoa</Text>
                <TextInput
                  style={styles.input}
                  value={alvo}
                  onChangeText={t => { setAlvo(t); if (erro) setErro(''); }}
                  placeholder="ex.: rachel@email.com ou rachel"
                  placeholderTextColor="#777"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  onSubmitEditing={enviarPedido}
                  editable={!ocupado}
                />
                <TouchableOpacity
                  style={[styles.btnPrimario, (ocupado || !alvo.trim()) && { opacity: 0.5 }]}
                  onPress={enviarPedido}
                  disabled={ocupado || !alvo.trim()}
                >
                  {ocupado ? <ActivityIndicator color="#fff" /> : <Text style={styles.txtBtn}>Enviar pedido</Text>}
                </TouchableOpacity>
              </>
            )}
          </>
        )}
        {!!erro && <Text style={styles.erro}>{erro}</Text>}
      </>
    );
  };

  return (
    <ScrollView
      style={styles.tela}
      contentContainerStyle={styles.conteudo}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregar} tintColor="#e91e63" />}
    >
      <View style={styles.largura}>
        <Text style={styles.titulo}>Configurações</Text>

        {/* Bloco 1: Cônjuge */}
        <View style={styles.bloco}>
          <Text style={styles.blocoTitulo}>💍 Cônjuge</Text>
          {blocoConjuge()}
        </View>

        {/* Blocos 2 e 3: brinquedos e lugares que tenho */}
        {blocoItens('brinquedo', '🧸 Meus brinquedos',
          'Toque para marcar o que você tem. Os jogos que usam esses brinquedos aparecem com mais frequência, e os que pedem algo que ninguém da partida tem ficam de fora.')}
        {blocoItens('lugar', '🛏️ Meus lugares',
          'Toque para marcar os lugares disponíveis. Funciona igual aos brinquedos.')}

        {/* Bloco 4: Timer da foto */}
        <View style={styles.bloco}>
          <Text style={styles.blocoTitulo}>⏱️ Timer da foto</Text>
          <Text style={styles.texto}>
            Tempos dos dois botões de temporizador da câmera, de 0 a {TIMER_MAXIMO} segundos. Fica salvo neste aparelho.
          </Text>
          <View style={styles.linha}>
            <View style={styles.flex}>
              <Text style={styles.label}>Timer 1 (s)</Text>
              <TextInput
                style={[styles.input, styles.inputNumero]}
                value={timer1}
                onChangeText={t => setTimer1(somenteNumeros(t))}
                keyboardType="number-pad"
                maxLength={2}
                placeholder="5"
                placeholderTextColor="#777"
              />
            </View>
            <View style={styles.flex}>
              <Text style={styles.label}>Timer 2 (s)</Text>
              <TextInput
                style={[styles.input, styles.inputNumero]}
                value={timer2}
                onChangeText={t => setTimer2(somenteNumeros(t))}
                keyboardType="number-pad"
                maxLength={2}
                placeholder="10"
                placeholderTextColor="#777"
              />
            </View>
          </View>
          <TouchableOpacity style={styles.btnPrimario} onPress={salvarTimers}>
            <Text style={styles.txtBtn}>{timerSalvo ? 'Salvo! ✅' : 'Salvar timers'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#121212' },
  conteudo: { padding: 20, paddingTop: 70, paddingBottom: 40 },
  largura: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#121212' },
  titulo: { fontSize: 28, color: '#fff', fontWeight: 'bold', textAlign: 'center', marginBottom: 24 },
  bloco: { backgroundColor: '#1E1E1E', borderRadius: 14, borderWidth: 1, borderColor: '#333', padding: 18, marginBottom: 20 },
  blocoTitulo: { color: '#fff', fontSize: 20, fontWeight: 'bold', marginBottom: 12 },
  texto: { color: '#bbb', fontSize: 15, lineHeight: 21, marginBottom: 12 },
  destaque: { color: '#e91e63', fontWeight: 'bold' },
  label: { color: '#e91e63', fontWeight: 'bold', marginBottom: 6 },
  input: { backgroundColor: '#121212', color: '#fff', padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#333', fontSize: 16 },
  inputNumero: { textAlign: 'center', fontSize: 20, fontWeight: 'bold' },
  linha: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  pessoa: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  avatar: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: '#e91e63' },
  nomePessoa: { color: '#fff', fontSize: 17, fontWeight: 'bold' },
  nick: { color: '#888', fontSize: 13 },
  pedido: { backgroundColor: '#2A2A2A', borderRadius: 12, padding: 14, marginBottom: 14 },
  pedidoTitulo: { color: '#ffb300', fontWeight: 'bold', marginBottom: 10 },
  confirmado: { backgroundColor: '#2A2A2A', borderRadius: 12, padding: 14 },
  relacao: { color: '#fff', fontSize: 17, fontWeight: 'bold', marginBottom: 4 },
  erro: { color: '#ffb300', textAlign: 'center', marginTop: 12 },
  btnPrimario: { backgroundColor: '#e91e63', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 14 },
  btnSecundario: { padding: 13, borderRadius: 10, alignItems: 'center', borderWidth: 1, borderColor: '#555' },
  btnPerigo: { backgroundColor: '#b71c1c', padding: 13, borderRadius: 10, alignItems: 'center', marginTop: 14 },
  txtBtn: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  txtSecundario: { color: '#ccc', fontWeight: 'bold', fontSize: 16 },
});
