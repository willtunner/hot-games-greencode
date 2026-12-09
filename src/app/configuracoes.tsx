import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, Pressable, StyleSheet, ActivityIndicator, Alert, Platform, Image, RefreshControl, useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import { AuthService } from '../services/AuthService';
import { Perfil, ProfileService } from '../services/ProfileService';
import {
  TelaNeon, CartaoNeon, CampoNeon, OpcoesPilula, BotaoPrincipalNeon, avatarPadrao,
  AMARELO_NEON, CURSOR_WEB, ROSA_NEON, SOMBRA_TITULO,
} from '../components/neon';
import {
  RelacionamentoService, SituacaoRelacionamento, TipoRelacionamento, Relacionamento,
  nomeDaPessoa, papelNoRelacionamento, rotuloTipo,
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

const CORACOES = require('../../assets/icones/sex-roons/app/heart.png');

// Mantém o timer entre 0 e o máximo
const limitar = (n: number) => Math.max(0, Math.min(TIMER_MAXIMO, n));

export default function Configuracoes() {
  const router = useRouter();
  const [carregando, setCarregando] = useState(true);
  const [logado, setLogado] = useState(false);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [situacao, setSituacao] = useState<SituacaoRelacionamento>({ atual: null, enviado: null, recebidos: [] });
  // Só mostra o bloco do cônjuge depois de saber se está logado e de carregar a situação (evita piscar "solteiro")
  const [conjugeCarregado, setConjugeCarregado] = useState(false);
  // A tela inteira espera a primeira carga completa (login, perfil, cônjuge, itens e timers)
  const [tudoCarregado, setTudoCarregado] = useState(false);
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
      if (!user) setConjugeCarregado(true);
      if (user) {
        setPerfil(await ProfileService.obterPerfilCompleto(user.id));
        await carregarRelacionamento();
        setConjugeCarregado(true);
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
      setConjugeCarregado(true);
      setTudoCarregado(true);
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
    <CartaoNeon style={styles.bloco}>
      <Text style={styles.blocoTitulo}>{titulo}</Text>
      {logado ? (
        <>
          {!!texto && <Text style={styles.texto}>{texto}</Text>}
          <GradeItens
            itens={itens.filter(i => i.tipo === tipo)}
            selecionados={meusItens}
            onAlternar={alternarItem}
            vazio="Nenhum cadastrado ainda."
            formato={tipo === 'lugar' ? 'pilula' : 'quadrado'}
          />
          {!!erroItens && <Text style={styles.erro}>{erroItens}</Text>}
        </>
      ) : (
        <Text style={styles.texto}>Entre na sua conta para marcar o que você tem.</Text>
      )}
    </CartaoNeon>
  );

  const salvarTimers = async () => {
    const a = limitar(Number(timer1 || 0));
    const b = limitar(Number(timer2 || 0));
    await ConfigService.salvarTimers(a, b);
    setTimer1(String(a));
    setTimer2(String(b));
    setTimerSalvo(true);
    setTimeout(() => setTimerSalvo(false), 2500);
  };

  const { width } = useWindowDimensions();
  const estreito = width < 520;

  if (!tudoCarregado) {
    return (
      <TelaNeon divisor larguraMaxima={560}>
        <ActivityIndicator size="large" color={ROSA_NEON} />
      </TelaNeon>
    );
  }

  const { atual, enviado, recebidos } = situacao;

  // Foto redonda com a etiqueta "Ele" / "Ela" embaixo
  const fotoComEtiqueta = (p: { avatar_url?: string | null; genero?: string | null } | null) => (
    <View style={styles.fotoCaixa}>
      <Image source={{ uri: p?.avatar_url || avatarPadrao(p?.genero) }} style={styles.foto} />
      <View style={styles.etiqueta}>
        <Text style={styles.etiquetaTexto}>{(p?.genero ?? '').toLowerCase() === 'mulher' ? 'Ela' : 'Ele'}</Text>
      </View>
    </View>
  );

  // Pessoa num pedido (foto pequena + nome)
  const pessoa = (rel: Relacionamento) => (
    <View style={styles.pessoa}>
      <Image source={{ uri: rel.outro.avatar_url || avatarPadrao(rel.outro.genero) }} style={styles.avatar} />
      <View style={{ flex: 1 }}>
        <Text style={styles.nomePessoa}>{nomeDaPessoa(rel.outro)}</Text>
        {!!rel.outro.nickname && <Text style={styles.nick}>@{rel.outro.nickname}</Text>}
      </View>
    </View>
  );

  const linhaDourada = (
    <LinearGradient
      colors={['rgba(245, 197, 24, 0.25)', AMARELO_NEON, 'rgba(245, 197, 24, 0.25)']}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={styles.linhaDourada}
    />
  );

  const blocoConjuge = () => {
    if (!conjugeCarregado) {
      return (
        <View style={styles.carregandoConjuge}>
          <ActivityIndicator size="small" color={ROSA_NEON} />
          <Text style={styles.nick}>Carregando...</Text>
        </View>
      );
    }
    if (!logado) {
      return (
        <>
          <Text style={styles.texto}>Entre na sua conta para adicionar um cônjuge.</Text>
          <BotaoPrincipalNeon titulo="Fazer login" raio={10} tamanho="sm" onPress={() => router.push('/online/login')} />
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
              <BotaoPrincipalNeon
                titulo="Recusar" variante="contorno" raio={10} tamanho="sm" style={styles.flex}
                onPress={() => executar(() => RelacionamentoService.responder(r.id, false))} desabilitado={ocupado}
              />
              <BotaoPrincipalNeon
                titulo="Aceitar" variante="sucesso" raio={10} tamanho="sm" style={styles.flex}
                onPress={() => executar(() => RelacionamentoService.responder(r.id, true), 'Agora vocês aparecem juntos no perfil! 💕')}
                desabilitado={ocupado}
              />
            </View>
          </View>
        ))}

        {atual ? (
          // Cônjuge confirmado: as duas fotos ligadas por uma linha dourada com corações
          <>
            <View style={[styles.casal, estreito && styles.casalEstreito]}>
              <View style={styles.uniao}>
                {fotoComEtiqueta(perfil)}
                <View style={styles.meio}>
                  <View style={styles.meioLinha}>
                    {linhaDourada}
                    <Image source={CORACOES} style={styles.coracoes} resizeMode="contain" />
                    {linhaDourada}
                  </View>
                  <Text style={styles.meioTexto} numberOfLines={1}>{rotuloTipo(atual.tipo)} • União Vinculada</Text>
                </View>
                {fotoComEtiqueta(atual.outro)}
              </View>
              <View style={[styles.nomesCasal, estreito && { alignItems: 'center' }]}>
                <Text style={styles.nomesTexto} numberOfLines={2}>
                  {perfil ? nomeDaPessoa(perfil) : 'Você'} & {nomeDaPessoa(atual.outro)}
                </Text>
                <Text style={styles.nick}>Parceiros vinculados no jogo</Text>
              </View>
            </View>
            <BotaoPrincipalNeon
              titulo="Desvincular cônjuge"
              iconeEsquerda="💔"
              variante="perigo"
              raio={10}
              tamanho="sm"
              onPress={() => removerConjuge(atual)}
              desabilitado={ocupado}
              style={styles.desvincular}
            />
          </>
        ) : (
          <>
            <OpcoesPilula opcoes={OPCOES} valor={estado} onChange={v => { setEstado(v as Estado); setErro(''); }} />

            {estado === 'solteiro' ? (
              <Text style={[styles.texto, { marginTop: 12 }]}>Você aparece como solteira(o). Para adicionar alguém, escolha outra opção.</Text>
            ) : enviado ? (
              // Pedido enviado aguardando
              <View style={[styles.pedido, { marginTop: 14 }]}>
                <Text style={styles.pedidoTitulo}>⏳ Aguardando resposta</Text>
                {pessoa(enviado)}
                <Text style={styles.texto}>
                  Pedido de <Text style={styles.destaque}>{rotuloTipo(enviado.tipo)}</Text> enviado. Só aparece no perfil depois que {nomeDaPessoa(enviado.outro)} aceitar.
                </Text>
                <BotaoPrincipalNeon
                  titulo="Cancelar pedido" variante="contorno" raio={10} tamanho="sm"
                  onPress={() => executar(() => RelacionamentoService.remover(enviado.id), 'Pedido cancelado.')}
                  desabilitado={ocupado}
                />
              </View>
            ) : (
              <View style={{ marginTop: 14 }}>
                <CampoNeon
                  rotulo="E-mail ou nickname da pessoa"
                  value={alvo}
                  onChangeText={t => { setAlvo(t); if (erro) setErro(''); }}
                  placeholder="ex.: rachel@email.com ou rachel"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  onSubmitEditing={enviarPedido}
                  editable={!ocupado}
                  estiloCaixa={{ marginBottom: 12 }}
                />
                <BotaoPrincipalNeon
                  titulo="Enviar pedido" raio={10} tamanho="sm"
                  onPress={enviarPedido} carregando={ocupado} desabilitado={!alvo.trim()}
                />
              </View>
            )}
          </>
        )}
        {!!erro && <Text style={styles.erro}>{erro}</Text>}
      </>
    );
  };

  // Caixa "Timer 1: 5s  −  +" (segurar o botão muda de 5 em 5)
  const timerCaixa = (rotulo: string, valor: string, mudar: (v: string) => void) => {
    const n = Number(valor || 0);
    const passo = (d: number) => mudar(String(limitar(n + d)));
    const botao = (simbolo: string, d: number) => (
      <Pressable
        onPress={() => passo(d)}
        onLongPress={() => passo(d * 5)}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`${d > 0 ? 'Aumentar' : 'Diminuir'} ${rotulo}`}
        style={({ hovered, pressed }: any) => [styles.passo, (hovered || pressed) && styles.passoRealce, CURSOR_WEB]}
      >
        <Text style={styles.passoTexto}>{simbolo}</Text>
      </Pressable>
    );
    return (
      <View style={styles.timer}>
        <Text style={styles.timerTexto}>
          <Text style={styles.timerRotulo}>{rotulo}: </Text>{n}s
        </Text>
        {botao('−', -1)}
        {botao('+', 1)}
      </View>
    );
  };

  return (
    <TelaNeon
      divisor
      centralizar={false}
      larguraMaxima={560}
      refreshControl={<RefreshControl refreshing={carregando} onRefresh={carregar} tintColor={ROSA_NEON} colors={[ROSA_NEON]} />}
    >
      <Text style={styles.titulo} accessibilityRole="header">Configurações 💖</Text>

      {/* Bloco 1: Cônjuge */}
      <CartaoNeon style={styles.bloco}>
        <Text style={styles.blocoTitulo}>💍 Cônjuge{atual ? ` (${rotuloTipo(atual.tipo)})` : ''}</Text>
        {blocoConjuge()}
      </CartaoNeon>

      {/* Blocos 2 e 3: brinquedos e lugares que tenho */}
      {blocoItens('brinquedo', '🧸 Meus brinquedos', 'Toque para marcar o que você tem.')}
      {blocoItens('lugar', '🛏️ Meus lugares', '')}

      {/* Bloco 4: Timer da foto (fica salvo neste aparelho) */}
      <CartaoNeon style={styles.bloco}>
        <Text style={styles.blocoTitulo}>⏱️ Timer da foto (0-{TIMER_MAXIMO}s)</Text>
        <View style={[styles.linha, estreito && { flexDirection: 'column' }]}>
          {timerCaixa('Timer 1', timer1, setTimer1)}
          {timerCaixa('Timer 2', timer2, setTimer2)}
        </View>
        <BotaoPrincipalNeon titulo={timerSalvo ? 'Salvo! ✅' : 'Salvar timers'} raio={10} tamanho="sm" onPress={salvarTimers} style={{ marginTop: 14 }} />
      </CartaoNeon>
    </TelaNeon>
  );
}

const styles = StyleSheet.create({
  titulo: {
    fontSize: 32, color: '#fff', fontWeight: 'bold', textAlign: 'center', marginTop: 18, marginBottom: 26,
    textShadowColor: SOMBRA_TITULO, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 14,
  },
  bloco: { marginBottom: 22, padding: 20 },
  blocoTitulo: { color: '#fff', fontSize: 19, fontWeight: 'bold', marginBottom: 12 },
  texto: { color: '#B9A9B1', fontSize: 15, lineHeight: 21, marginBottom: 14 },
  destaque: { color: ROSA_NEON, fontWeight: 'bold' },
  linha: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  erro: { color: '#FFB800', textAlign: 'center', marginTop: 12 },

  // Pedidos
  pessoa: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: ROSA_NEON },
  nomePessoa: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  nick: { color: '#9A8A92', fontSize: 13 },
  pedido: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)', borderRadius: 12, padding: 14, marginBottom: 14,
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  pedidoTitulo: { color: '#FFB800', fontWeight: 'bold', marginBottom: 10 },

  // Cônjuge vinculado
  casal: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  casalEstreito: { flexDirection: 'column', alignItems: 'stretch' },
  uniao: { flex: 1.25, flexDirection: 'row', alignItems: 'center', minWidth: 0 },
  fotoCaixa: { alignItems: 'center' },
  foto: {
    width: 54, height: 54, borderRadius: 27, borderWidth: 2, borderColor: ROSA_NEON,
    boxShadow: '0 0 10px rgba(255, 46, 121, 0.55)', backgroundColor: '#1A1317',
  },
  etiqueta: {
    marginTop: -10, paddingHorizontal: 8, height: 18, borderRadius: 9, justifyContent: 'center',
    backgroundColor: 'rgba(20, 14, 18, 0.95)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  etiquetaTexto: { color: '#E6DADF', fontSize: 11 },
  meio: { flex: 1, alignItems: 'center', minWidth: 0, marginBottom: 8 },
  meioLinha: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  linhaDourada: { flex: 1, height: 2, borderRadius: 1 },
  coracoes: { width: 34, height: 30, marginHorizontal: 4 },
  meioTexto: { color: '#9A8A92', fontSize: 11.5, marginTop: 2 },
  nomesCasal: { flex: 1, minWidth: 0 },
  nomesTexto: { color: '#fff', fontSize: 19, fontWeight: 'bold' },
  desvincular: { marginTop: 16 },
  carregandoConjuge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 22 },

  // Timer
  timer: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, height: 46, paddingLeft: 14, paddingRight: 6,
    borderRadius: 10, backgroundColor: 'rgba(255, 255, 255, 0.04)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  timerTexto: { flex: 1, color: '#fff', fontSize: 16 },
  timerRotulo: { color: '#9A8A92' },
  passo: { width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  passoRealce: { backgroundColor: 'rgba(255, 46, 121, 0.15)' },
  passoTexto: { color: '#fff', fontSize: 22, lineHeight: 24 },
});
