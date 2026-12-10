import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ConvidarAmigoModal } from '../../components/convites/ConvidarAmigoModal';
import { CartaoParticipante } from '../../components/participantes/CartaoParticipante';
import { useOrganizarLocais } from '../../components/participantes/OrganizarLocais';
import { TelaNeon, TituloNeon, GradeNeon, BotaoPrincipalNeon } from '../../components/neon';
import { useAmizades } from '../../hooks/useAmizades';
import { ParticipanteService } from '../../services/ParticipanteService';
import { AuthService } from '../../services/AuthService';
import { Perfil, ProfileService } from '../../services/ProfileService';
import { ConviteService, Jogador, Sala, TipoCasal } from '../../services/ConviteService';

const CORACOES = require('../../../assets/icones/sex-roons/app/heart.png');

export default function ParticipantesCasal() {
  const params = useLocalSearchParams<{ tipo?: string; salaId?: string }>();
  const router = useRouter();

  const tipo = (params.tipo || 'hetero') as TipoCasal;
  const salaId = params.salaId || null;
  const generos: ('homem' | 'mulher')[] = tipo === 'gay' ? ['homem', 'homem'] : tipo === 'lesbica' ? ['mulher', 'mulher'] : ['homem', 'mulher'];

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

  // Quem criou a partida: na sala vem do servidor; antes dela, sou eu (quem está convidando)
  const ehCriador = (i: number, jogador: Partial<Jogador> | null) =>
    !!jogador && (sala ? !!jogador.id && jogador.id === sala.criador_id : !salaId && i === meuCard);

  // Antes de começar, quem criou marca em cada cartão: Local (junto de quem) ou À Distância
  const localizacao = useOrganizarLocais({
    salaId: sala?.id ?? null,
    jogadores: [jogadorDoCard(0), jogadorDoCard(1)],
    locais: sala?.locais,
    ativo: !!sala && salaPronta && !sala.iniciada_em,
    editavel: souCriador,
    onMudou: carregarSala,
  });
  const organizada = localizacao.completa;

  const renderCard = (i: number) => {
    const jogador = jogadorDoCard(i);
    const podeConvidar = !salaId && meuCard >= 0 && i === outroCard;

    return (
      <CartaoParticipante
        key={i}
        numero={i + 1}
        genero={generos[i]}
        jogador={jogador}
        carregando={!jogador && (loadingPerfil || !!salaId)}
        podeAdicionar={podeConvidar && !ocupado}
        onAdicionar={() => { setMensagem(''); setModalAmigos(true); }}
        aguardando={podeConvidar && conviteAtual ? conviteAtual.amigo.nickname || conviteAtual.amigo.nome : null}
        onCancelar={cancelarConvite}
        criador={ehCriador(i, jogador)}
        rodape={localizacao.controle(jogador, i)}
      />
    );
  };

  // Quem monta a partida vê o "Continuar" (fica apagado até os dois estarem na sala)
  const mostrarContinuar = souCriador || (!salaId && meuCard >= 0);

  return (
    <TelaNeon larguraMaxima={1010}>
      <TituloNeon titulo="Quem vai jogar?" icone={CORACOES} proporcaoIcone={1.176} alturaIcone={60} />

      {!!mensagem && !modalAmigos && <Text style={styles.mensagem}>{mensagem}</Text>}
      {!loadingPerfil && !salaId && meuCard < 0 && (
        <Text style={styles.mensagem}>
          {perfil ? 'Seu gênero não combina com essa formação. Volte e escolha outra.' : 'Faça login para jogar.'}
        </Text>
      )}

      <GradeNeon larguraMinima={360} espaco={24} maxColunas={2}>
        {renderCard(0)}
        {renderCard(1)}
      </GradeNeon>

      {!!localizacao.erro && <Text style={[styles.mensagem, { marginTop: 18 }]}>{localizacao.erro}</Text>}

      {mostrarContinuar && (
        <BotaoPrincipalNeon
          titulo="Continuar"
          iconeDireita="▷"
          onPress={comecar}
          carregando={ocupado && !!sala}
          desabilitado={!souCriador || !salaPronta || !organizada}
          style={styles.continuar}
        />
      )}
      {!!sala && !souCriador && <Text style={styles.aguardando}>Aguardando o início da partida...</Text>}

      <ConvidarAmigoModal
        visivel={modalAmigos}
        amigos={disponiveis}
        online={online}
        ocupado={ocupado}
        erro={modalAmigos ? mensagem : ''}
        onConvidar={convidar}
        onFechar={() => setModalAmigos(false)}
      />
    </TelaNeon>
  );
}

const styles = StyleSheet.create({
  mensagem: { color: '#FFB800', textAlign: 'center', marginBottom: 18, fontSize: 15 },
  continuar: { alignSelf: 'center', minWidth: 170, marginTop: 40 },
  aguardando: { color: '#B9A9B1', textAlign: 'center', marginTop: 32, fontSize: 15 },
});
