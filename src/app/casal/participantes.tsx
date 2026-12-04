import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { InputCustomizado } from '../../components/ui/InputCustomizado';
import { RadioGroup } from '../../components/ui/RadioGroup';
import { AmigosOnlineModal } from '../../components/convites/AmigosOnlineModal';
import { useAmizades } from '../../hooks/useAmizades';
import { ParticipanteService } from '../../services/ParticipanteService';
import { AuthService } from '../../services/AuthService';
import { Perfil, ProfileService } from '../../services/ProfileService';
import { ConviteService, Jogador, Sala, TipoCasal } from '../../services/ConviteService';

const OPCOES_ORIENTACAO = [
  { label: 'Hetero', valor: 'hetero' },
  { label: 'Bi', valor: 'bi' },
  { label: 'Homo', valor: 'homo' },
  { label: 'Pan', valor: 'pan' },
  { label: 'Trans', valor: 'trans' },
];

export default function ParticipantesCasal() {
  const params = useLocalSearchParams<{ tipo?: string; salaId?: string }>();
  const router = useRouter();

  const tipo = (params.tipo || 'hetero') as TipoCasal;
  const salaId = params.salaId || null;
  const generos = tipo === 'gay' ? ['homem', 'homem'] : tipo === 'lesbica' ? ['mulher', 'mulher'] : ['homem', 'mulher'];

  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [loadingPerfil, setLoadingPerfil] = useState(true);
  const [sala, setSala] = useState<Sala | null>(null);
  const [modalAmigos, setModalAmigos] = useState(false);
  const [conviteAtual, setConviteAtual] = useState<{ id: string; amigo: Perfil } | null>(null);
  const [mensagem, setMensagem] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const entrouNoJogo = useRef(false);

  const { amigos, online } = useAmizades(perfil?.id ?? null);

  // 1. Meu perfil
  useEffect(() => {
    const carregar = async () => {
      const user = await AuthService.obterUsuarioAtual();
      if (user) setPerfil(await ProfileService.obterPerfilCompleto(user.id));
      setLoadingPerfil(false);
    };
    carregar();
  }, []);

  // 2. Quem convidou aguarda a resposta
  useEffect(() => {
    if (!conviteAtual) return;
    let ativo = true;
    const verificar = async () => {
      const c = await ConviteService.obter(conviteAtual.id);
      if (!ativo || !c || c.status === 'pending') return;
      ativo = false;
      setConviteAtual(null);
      // Se aceito, o ConviteGlobal leva para a sala
      if (c.status === 'rejected') {
        setMensagem(`${conviteAtual.amigo.nickname} rejeitou o convite.`);
      }
    };
    const parar = ConviteService.observarConvite(conviteAtual.id, verificar);
    // O convite vale 2 minutos
    const expira = setTimeout(() => {
      ConviteService.cancelar(conviteAtual.id, conviteAtual.amigo.id).catch(console.error);
      setConviteAtual(null);
      setMensagem('O convite expirou sem resposta.');
    }, 120000);
    return () => { ativo = false; clearTimeout(expira); parar(); };
  }, [conviteAtual]);

  // 3. Dentro da sala: os dois acompanham até a partida começar
  const carregarSala = useCallback(async () => {
    if (!salaId) return;
    try {
      const s = await ConviteService.obterSala(salaId);
      if (!s) return setMensagem('Sala não encontrada.');
      setSala(s);
      if (s.iniciada_em && !entrouNoJogo.current) {
        entrouNoJogo.current = true;
        await ParticipanteService.salvar(s.dados_jogadores, s.tipo);
        await ParticipanteService.salvarSala(s.id, s.criador_id);
        router.replace('/game/HotGame');
      }
    } catch (error: any) {
      setMensagem(error.message);
    }
  }, [salaId]);

  useEffect(() => {
    setSala(null);
    entrouNoJogo.current = false;
    if (!salaId) return;
    const parar = ConviteService.observarSala(salaId, carregarSala);
    carregarSala();
    return parar;
  }, [salaId, carregarSala]);

  // Em qual card eu fico
  const meuGenero = perfil?.genero?.toLowerCase();
  const meuCard = meuGenero ? generos.indexOf(meuGenero) : -1;
  const outroCard = meuCard === 0 ? 1 : 0;

  const jogadorDoCard = (i: number): Partial<Jogador> | null => {
    if (sala) return sala.dados_jogadores[i] ?? null;
    if (!salaId && perfil && i === meuCard) {
      return {
        nickname: perfil.nickname || perfil.nome, idade: perfil.idade, genero: meuGenero,
        orientacao: perfil.orientacao?.toLowerCase(), avatar_url: perfil.avatar_url,
      };
    }
    return null;
  };

  const disponiveis = amigos
    .map(a => a.outro)
    .filter(a => a.genero?.toLowerCase() === generos[outroCard])
    .sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id))); // online primeiro

  const convidar = async (amigo: Perfil) => {
    setOcupado(true);
    setMensagem('');
    try {
      const id = await ConviteService.convidar(amigo.id, tipo);
      setConviteAtual({ id, amigo });
      setModalAmigos(false);
    } catch (error: any) {
      setMensagem(error.message);
    } finally {
      setOcupado(false);
    }
  };

  const cancelarConvite = async () => {
    if (!conviteAtual) return;
    const c = conviteAtual;
    setConviteAtual(null);
    try {
      await ConviteService.cancelar(c.id, c.amigo.id);
    } catch (error: any) {
      setMensagem(error.message);
    }
  };

  const comecar = async () => {
    if (!sala) return;
    setOcupado(true);
    try {
      await ConviteService.iniciar(sala);
      await carregarSala();
    } catch (error: any) {
      setMensagem(error.message);
    } finally {
      setOcupado(false);
    }
  };

  const souCriador = !!sala && sala.criador_id === perfil?.id;
  const salaPronta = sala?.dados_jogadores?.length === 2;

  const renderCard = (i: number) => {
    const jogador = jogadorDoCard(i);
    const genero = generos[i];
    const podeConvidar = !salaId && meuCard >= 0 && i === outroCard;

    return (
      <View style={styles.card}>
        <View style={styles.headerParticipante}>
          <Text style={styles.subtitulo}>Participante {i + 1} ({genero === 'homem' ? 'Homem' : 'Mulher'})</Text>
          {!!jogador?.avatar_url && <Image source={{ uri: jogador.avatar_url }} style={styles.avatar} />}
        </View>

        {jogador ? (
          <>
            <InputCustomizado label="Nickname" placeholder="Nick do jogador" value={jogador.nickname || ''} onChangeText={() => {}} editable={false} />
            <InputCustomizado label="Idade" placeholder="Idade" value={String(jogador.idade ?? '')} onChangeText={() => {}} editable={false} />
            <InputCustomizado label="Sexo / Gênero" placeholder="Gênero" value={jogador.genero === 'homem' ? 'Homem' : 'Mulher'} onChangeText={() => {}} editable={false} />
            <Text style={styles.labelOrientacao}>Orientação Sexual</Text>
            <RadioGroup opcoes={OPCOES_ORIENTACAO} valorSelecionado={jogador.orientacao || ''} onChange={() => {}} />
          </>
        ) : loadingPerfil || salaId ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#e91e63" />
          </View>
        ) : podeConvidar && conviteAtual ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#e91e63" />
            <Text style={styles.loadingText}>Aguardando {conviteAtual.amigo.nickname} aceitar...</Text>
            <TouchableOpacity style={styles.btnCancelar} onPress={cancelarConvite}>
              <Text style={styles.txtCancelar}>Cancelar convite</Text>
            </TouchableOpacity>
          </View>
        ) : podeConvidar ? (
          <View style={styles.loadingContainer}>
            <TouchableOpacity style={styles.btnConvidar} onPress={() => { setMensagem(''); setModalAmigos(true); }}>
              <Text style={styles.txtBtnConvidar}>+ Adicionar amigo</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.contentWrapper}>
        <Text style={styles.titulo}>Quem vai jogar?</Text>

        {!!mensagem && <Text style={styles.mensagem}>{mensagem}</Text>}
        {!loadingPerfil && !salaId && meuCard < 0 && (
          <Text style={styles.mensagem}>
            {perfil ? 'Seu gênero não combina com essa formação. Volte e escolha outra.' : 'Faça login para jogar.'}
          </Text>
        )}

        <View style={styles.form}>
          {renderCard(0)}
          {renderCard(1)}
        </View>

        {/* Somente quem criou a partida vê o botão */}
        {souCriador && (
          <TouchableOpacity
            style={[styles.botaoComecar, (ocupado || !salaPronta) && { opacity: 0.5 }]}
            onPress={comecar}
            disabled={ocupado || !salaPronta}
          >
            <Text style={styles.textoBotao}>Começar partida</Text>
          </TouchableOpacity>
        )}
        {!!sala && !souCriador && <Text style={styles.loadingText}>Aguardando o início da partida...</Text>}
      </View>

      <AmigosOnlineModal
        visivel={modalAmigos}
        amigos={disponiveis}
        online={online}
        ocupado={ocupado}
        erro={modalAmigos ? mensagem : ''}
        onConvidar={convidar}
        onFechar={() => setModalAmigos(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: '#121212', padding: 20, alignItems: 'center' },
  contentWrapper: { width: '100%', maxWidth: 600, marginTop: 40 },
  titulo: { fontSize: 28, color: '#fff', fontWeight: 'bold', textAlign: 'center', marginBottom: 30 },
  form: { gap: 20, marginBottom: 30 },
  card: { backgroundColor: '#1E1E1E', padding: 20, borderRadius: 12, borderWidth: 1, borderColor: '#333' },
  headerParticipante: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  subtitulo: { color: '#e91e63', fontSize: 18, fontWeight: 'bold' },
  labelOrientacao: { fontSize: 14, fontWeight: 'bold', color: '#fff', marginBottom: 5 },
  botaoComecar: { backgroundColor: '#e91e63', padding: 18, borderRadius: 12, width: '100%', alignItems: 'center' },
  textoBotao: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  loadingContainer: { height: 120, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: '#aaa', marginTop: 10, fontSize: 14, textAlign: 'center' },
  btnConvidar: { backgroundColor: '#e91e63', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 20 },
  txtBtnConvidar: { color: '#fff', fontSize: 14, fontWeight: 'bold' },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: '#e91e63' },
  mensagem: { color: '#ffb300', textAlign: 'center', marginBottom: 15 },
  btnCancelar: { marginTop: 15, alignItems: 'center' },
  txtCancelar: { color: '#aaa', fontSize: 16 },
});