import React, { useCallback, useState } from 'react';
import { View, Text, Image, Pressable, StyleSheet, Alert, Platform, ActivityIndicator, RefreshControl } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MinhaSala, SalaService } from '../services/SalaService';
import { ParticipanteService } from '../services/ParticipanteService';
import { PresenceService } from '../services/PresenceService';
import { MidiaService } from '../services/MidiaService';
import { LinearGradient } from 'expo-linear-gradient';
import { rotuloGenero } from './game/Avatar';
import { TelaNeon, GradeNeon, AvatarNeon, BotaoPrincipalNeon, CURSOR_WEB, ROSA_NEON, SOMBRA_TITULO } from '../components/neon';

// Ícones dos botões (versões leves de assets/icons)
const ICONES = {
  abrir: require('../../assets/icons/app/open.png'),
  midia: require('../../assets/icons/app/midia.png'),
  sair: require('../../assets/icons/app/close.png'),
};

const rotuloTipo = (tipo: string | null) =>
  tipo === 'trisal' ? 'Trio' : tipo === 'casais' ? 'Casais' : 'Casal';

export default function Games() {
  const router = useRouter();
  const [salas, setSalas] = useState<MinhaSala[]>([]);
  const [loading, setLoading] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  // Salas em que alguém saiu: selo vermelho "SALA INATIVA"
  const [inativas, setInativas] = useState<Set<string>>(new Set());
  // Quantidade de mídias de cada sala (número acima do botão Mídias)
  const [qtdMidias, setQtdMidias] = useState<Record<string, number>>({});
  // Salas com a lista de jogadores aberta (todas começam recolhidas)
  const [abertas, setAbertas] = useState<Set<string>>(new Set());
  const alternarJogadores = (id: string) => setAbertas(atual => {
    const nova = new Set(atual);
    if (nova.has(id)) nova.delete(id); else nova.add(id);
    return nova;
  });

  const carregar = useCallback(async () => {
    try {
      const lista = await SalaService.listar();
      // Busca quais estão inativas ANTES de mostrar (não aparece "ativa" e depois troca)
      const ids = lista.map(s => s.id);
      const [semAlguem, midias] = await Promise.all([
        SalaService.comSaida(ids),
        MidiaService.contarPorSala(ids).catch(() => ({} as Record<string, number>)),
      ]);
      setSalas(lista);
      setInativas(semAlguem);
      setQtdMidias(midias);
      setErro('');
    } catch (error: any) {
      setErro(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Tempo real enquanto a tela está aberta: recarrega na hora quando alguém sai/exclui uma sala
  // (aviso direto entre os aparelhos) e, por garantia, a cada 5 segundos
  useFocusEffect(useCallback(() => {
    carregar();
    const pararAviso = PresenceService.aoReceberConvite(carregar);
    const intervalo = setInterval(carregar, 5000);
    return () => { pararAviso(); clearInterval(intervalo); };
  }, [carregar]));

  const remover = async (sala: MinhaSala) => {
    setOcupada(sala.id);
    try {
      await (sala.sou_criador ? SalaService.excluir(sala.id) : SalaService.sair(sala.id));
      // Avisa os outros jogadores na hora: a sala deles muda para "SALA INATIVA" (ou some, se foi excluída)
      sala.jogadores.forEach(j => j.id && PresenceService.avisarConvite(j.id));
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

  // Puxar para atualizar
  const atualizar = async () => {
    setAtualizando(true);
    await carregar();
    setAtualizando(false);
  };

  // Engrenagem no topo (ao lado do Voltar): abre as configurações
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

  const renderSala = (item: MinhaSala) => {
    const inativa = inativas.has(item.id);
    return (
      // Moldura com borda em degradê (cinza → rosa) e brilho, igual à janela "Meu Perfil"
      <LinearGradient
        key={item.id}
        colors={['rgba(255, 255, 255, 0.16)', 'rgba(255, 46, 121, 0.55)', '#FF2E79']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.moldura}
      >
        <View style={styles.card}>
          {/* Cabeçalho: coração + tipo da sala; selo verde (ativa) ou vermelho (alguém saiu) */}
          <View style={styles.cabecalho}>
            <View style={styles.tituloLinha}>
              <Text style={styles.coracao}>♡</Text>
              <Text style={styles.tituloSala} numberOfLines={1}>{rotuloTipo(item.tipo)}</Text>
            </View>
            <View style={[styles.selo, inativa ? styles.seloInativo : styles.seloAtivo]}>
              <View style={[styles.seloPonto, { backgroundColor: inativa ? '#F87171' : '#4ADE80' }]} />
              <Text style={[styles.seloTexto, { color: inativa ? '#F87171' : '#4ADE80' }]}>{inativa ? 'SALA INATIVA' : 'SALA ATIVA'}</Text>
            </View>
          </View>
          <Text style={styles.info}>
            {item.sou_criador ? 'Criada por você' : 'Você entrou'}
            {item.data ? ` • ${new Date(item.data).toLocaleDateString('pt-BR')}` : ''}
          </Text>

          {/* Jogadores da sala, em linhas como a lista de amigos */}
          {/* "Jogadores" (toque para abrir/fechar) à esquerda; nº de mídias à direita, acima do botão Mídias */}
          <View style={styles.linhaJogadores}>
          <View style={styles.metade}>
          <Pressable
            onPress={() => alternarJogadores(item.id)}
            style={[styles.secaoLinha, CURSOR_WEB]}
            accessibilityRole="button"
            accessibilityState={{ expanded: abertas.has(item.id) }}
            accessibilityLabel={`Jogadores (${item.jogadores.length})`}
          >
            <Text style={styles.secao}>Jogadores ({item.jogadores.length})</Text>
            <Text style={styles.seta}>{abertas.has(item.id) ? '▲' : '▼'}</Text>
          </Pressable>
          </View>
          <View style={[styles.metade, styles.centro]}>
            <View style={styles.contador} accessibilityLabel={`${qtdMidias[item.id] ?? 0} mídias nesta sala`}>
              <Image source={ICONES.midia} style={styles.contadorIcone} resizeMode="contain" />
              <Text style={styles.contadorTexto}>{qtdMidias[item.id] ?? 0}</Text>
            </View>
          </View>
          </View>
          {abertas.has(item.id) && (item.jogadores.length ? item.jogadores.map((j, i) => (
            <View key={j.id ?? i} style={styles.jogador}>
              <AvatarNeon uri={j.avatar_url} genero={j.genero} tamanho={34} anel={false} />
              <Text style={styles.jogadorNome} numberOfLines={1}>{j.nickname || 'Jogador'}</Text>
              <Text style={styles.jogadorGenero}>{rotuloGenero(j.genero)}</Text>
            </View>
          )) : <Text style={styles.info}>Sala sem jogadores</Text>)}

          <View style={[styles.linha, { marginTop: 18 }]}>
            <BotaoPrincipalNeon titulo="Abrir sala" iconeImagem={ICONES.abrir} proporcaoIconeImagem={0.896} raio={12} onPress={() => abrir(item)} style={styles.flex} />
            <BotaoPrincipalNeon
              titulo="Mídias"
              iconeImagem={ICONES.midia}
              proporcaoIconeImagem={0.729}
              alturaIconeImagem={28}
              ajusteIconeImagem={-3}
              variante="secundario"
              raio={12}
              onPress={() => router.push({ pathname: '/midias', params: { salaId: item.id } })}
              style={styles.flex}
            />
          </View>
          <BotaoPrincipalNeon
            titulo={item.sou_criador ? 'Excluir sala' : 'Sair da sala'}
            iconeImagem={ICONES.sair}
            proporcaoIconeImagem={0.896}
            variante="perigo"
            raio={12}
            onPress={() => confirmar(item)}
            carregando={ocupada === item.id}
            desabilitado={!!ocupada}
            style={styles.sair}
          />
        </View>
      </LinearGradient>
    );
  };

  return (
    <TelaNeon
      acaoTopo={engrenagem}
      centralizar={false}
      larguraMaxima={900}
      refreshControl={<RefreshControl refreshing={atualizando} onRefresh={atualizar} tintColor={ROSA_NEON} colors={[ROSA_NEON]} />}
    >
      <Text style={styles.titulo} accessibilityRole="header">Games</Text>
      {!!erro && <Text style={styles.erro}>{erro}</Text>}

      {loading ? (
        <ActivityIndicator size="large" color={ROSA_NEON} style={{ marginTop: 30 }} />
      ) : salas.length === 0 ? (
        <Text style={styles.vazio}>Você ainda não participa de nenhuma sala.</Text>
      ) : (
        // Um cartão por linha no celular; dois lado a lado em telas largas
        <GradeNeon larguraMinima={380} espaco={18} maxColunas={2} alinhar="inicio">
          {salas.map(renderSala)}
        </GradeNeon>
      )}
    </TelaNeon>
  );
}

const styles = StyleSheet.create({
  titulo: {
    fontSize: 34, color: '#fff', fontWeight: 'bold', textAlign: 'center', marginTop: 14, marginBottom: 28,
    textShadowColor: SOMBRA_TITULO, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 14,
  },
  // Mesmo visual da janela "Meu Perfil": vidro escuro, cantos bem arredondados, borda em degradê com brilho
  moldura: { flex: 1, borderRadius: 26, padding: 1.5, boxShadow: '0 0 30px 3px rgba(255, 46, 121, 0.28)' },
  card: { flex: 1, borderRadius: 25, padding: 24, backgroundColor: 'rgba(26, 19, 23, 0.97)' },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  tituloLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  coracao: {
    color: ROSA_NEON, fontSize: 30, lineHeight: 34,
    textShadowColor: 'rgba(255, 46, 121, 0.9)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 10,
  },
  tituloSala: {
    color: '#fff', fontSize: 27, fontWeight: 'bold', flexShrink: 1,
    textShadowColor: SOMBRA_TITULO, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 12,
  },
  linhaJogadores: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 18, marginBottom: 10 },
  metade: { flex: 1 },
  centro: { alignItems: 'center' },
  secaoLinha: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  // Quantidade de mídias: pílula rosa com o ícone da claquete
  contador: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 28, paddingHorizontal: 12, borderRadius: 14,
    backgroundColor: 'rgba(255, 0, 85, 0.12)', borderWidth: 1, borderColor: 'rgba(255, 46, 121, 0.55)',
  },
  // Ícone e número com a mesma altura (18) e centralizados entre si
  contadorIcone: { width: 13, height: 18, tintColor: '#FF8FB5', transform: [{ translateY: -1 }] },
  contadorTexto: {
    color: '#FF8FB5', fontSize: 14, fontWeight: 'bold',
    lineHeight: 18, includeFontPadding: false, textAlignVertical: 'center',
    transform: [{ translateY: 2 }], // desce 2px para alinhar com o ícone
  },
  secao: { color: '#fff', fontSize: 17, fontWeight: '600' },
  seta: { color: ROSA_NEON, fontSize: 11 },
  jogador: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8,
    paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.04)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  jogadorNome: { flex: 1, color: '#fff', fontSize: 15.5, fontWeight: '500' },
  jogadorGenero: { color: '#9A8A92', fontSize: 13 },
  selo: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingHorizontal: 12, height: 28, borderRadius: 14, borderWidth: 1,
  },
  seloAtivo: { backgroundColor: 'rgba(22, 163, 74, 0.14)', borderColor: 'rgba(74, 222, 128, 0.6)', boxShadow: '0 0 10px rgba(74, 222, 128, 0.25)' },
  seloInativo: { backgroundColor: 'rgba(220, 38, 38, 0.14)', borderColor: 'rgba(248, 113, 113, 0.6)', boxShadow: '0 0 10px rgba(248, 113, 113, 0.25)' },
  seloPonto: { width: 7, height: 7, borderRadius: 4 },
  seloTexto: { fontSize: 12.5, fontWeight: '600', letterSpacing: 1 },
  info: { color: '#9A8A92', fontSize: 15.5, marginTop: 8 },
  linha: { flexDirection: 'row', gap: 14 },
  flex: { flex: 1 },
  sair: { marginTop: 14 },
  engrenagem: {
    width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(28, 22, 26, 0.85)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  engrenagemRealce: { borderColor: ROSA_NEON, boxShadow: '0 0 12px rgba(255, 46, 121, 0.5)' },
  engrenagemTxt: { color: '#fff', fontSize: 24, marginTop: -2 },
  vazio: { color: '#9A8A92', textAlign: 'center', marginTop: 20, fontSize: 15 },
  erro: { color: '#FFB800', textAlign: 'center', marginBottom: 15 },
});
