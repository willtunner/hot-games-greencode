import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, ActivityIndicator, Modal, Image, Animated } from 'react-native';
import { useRouter } from 'expo-router';
import { ParticipanteService } from '../../services/ParticipanteService';
import { AuthService } from '../../services/AuthService';
import { ConviteService, Jogador } from '../../services/ConviteService';
import { Perfil, ProfileService } from '../../services/ProfileService';
import { EstadoJogo, JogoService } from '../../services/JogoService';
import { CartaDesafio } from '@/components/games/CartaDesafio';
import { HeaderJogador } from '@/components/games/HeaderJogador';
import { CardParceiro } from '@/components/games/CardParceiro';
import { TelaNeon, BotaoPrincipalNeon, CURSOR_WEB, ROSA_NEON, SOMBRA_TITULO } from '@/components/neon';
import { preencherTags } from '../../services/tags';
import { CameraDesafio } from '@/components/games/CameraDesafio';
import { ChatDesafio } from '@/components/games/ChatDesafio';
import { Midia, MidiaService } from '../../services/MidiaService';

export default function HotGame() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [salaId, setSalaId] = useState<string | null>(null);
  // Dono da partida (quem criou a sala): aparece em cima, em amarelo
  const [donoId, setDonoId] = useState<string | null>(null);
  // Local de cada jogador (mesmo número = mesmo lugar), definido antes de começar
  const [locais, setLocais] = useState<Record<string, number> | null>(null);
  const [meuId, setMeuId] = useState<string | null>(null);
  const [jogadores, setJogadores] = useState<Jogador[]>([]);
  const [meuPerfil, setMeuPerfil] = useState<Perfil | null>(null);
  const [perfis, setPerfis] = useState<Record<string, Perfil>>({});
  const [jogo, setJogo] = useState<EstadoJogo | null>(null);
  // Só mostra o dado ou o desafio depois da primeira resposta do banco (evita "jogue o dado" piscando)
  const [sincronizado, setSincronizado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [cameraAberta, setCameraAberta] = useState(false);
  const [chatAberto, setChatAberto] = useState(false);
  // Desafio (vez + carta) cuja mensagem já foi enviada: não pede de novo se faltar só a foto
  const [mensagemEnviadaEm, setMensagemEnviadaEm] = useState<string | null>(null);
  // Fotos de desafio enviadas pelos outros que esta pessoa ainda não viu
  const [fotosNovas, setFotosNovas] = useState<Midia[]>([]);
  const [fotoAberta, setFotoAberta] = useState<Midia | null>(null);
  const fotosConhecidas = useRef<Set<string>>(new Set());
  const fotosCarregadas = useRef(false);
  // Depois que o último joga o dado, a tela do dado fica 5s com glow no vencedor
  const [quemComeca, setQuemComeca] = useState<string | null>(null);
  const [destaqueDado, setDestaqueDado] = useState<string[]>([]);
  const viuDado = useRef(false);
  const esperaDado = useRef<ReturnType<typeof setTimeout> | null>(null);
  const brilhoDado = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const carregar = async () => {
      try {
        const info = await ParticipanteService.obterSala();
        const user = await AuthService.obterUsuarioAtual();
        setJogadores(await ParticipanteService.obterTodos());
        setSalaId(info.salaId);
        setDonoId(info.ownerId);
        setMeuId(user?.id ?? null);
        if (user) setMeuPerfil(await ProfileService.obterPerfilCompleto(user.id));
      } catch (error: any) {
        setErro(error.message);
      } finally {
        setLoading(false);
      }
    };
    carregar();
  }, []);

  const eu = jogadores.find(j => j.id === meuId);
  const outros = jogadores.filter(j => j.id !== meuId);
  const emGrupo = outros.length > 1;
  const idsOutros = outros.map(j => j.id).join(',');

  useEffect(() => {
    idsOutros.split(',').filter(Boolean).forEach(id => {
      ProfileService.obterPerfilCompleto(id)
        .then(p => { if (p) setPerfis(atual => ({ ...atual, [id]: p })); })
        .catch(console.error);
    });
  }, [idsOutros]);

  // Ignora respostas atrasadas, mais antigas que o que já está na tela
  const aplicar = useCallback((novo: EstadoJogo | null) => {
    if (novo) setJogo(atual => (atual && atual.versao > novo.versao ? atual : novo));
  }, []);

  // O banco é a fonte da verdade
  const sincronizar = useCallback(async () => {
    if (!salaId) return;
    try {
      const sala = await JogoService.sala(salaId);
      setJogadores(sala.dados_jogadores);
      setLocais(sala.locais ?? null);
      if (sala.criador_id) setDonoId(sala.criador_id);
      if (sala.vencedor === null) {
        viuDado.current = true; // ainda na fase do dado
        setSincronizado(true);
        return;
      }
      const estado = await JogoService.estado(salaId);
      if (viuDado.current) {
        // Acabou de sair o resultado: destaca o vencedor do dado para todos e segura 5s
        viuDado.current = false;
        const vencedorId = sala.dados_jogadores[sala.vencedor]?.id ?? null;
        setDestaqueDado(vencedorId ? [vencedorId] : []);
        setQuemComeca(vencedorId);
        esperaDado.current = setTimeout(() => {
          esperaDado.current = null;
          setQuemComeca(null);
          setDestaqueDado([]);
          aplicar(estado);
        }, 5000);
        return;
      }
      if (esperaDado.current) return; // ainda mostrando o resultado do dado
      aplicar(estado);
      setSincronizado(true);
    } catch (error: any) {
      if (error.message === 'Sala indisponível.') {
        // Excluída por quem a criou
        await ParticipanteService.limpar();
        setSalaId(null);
        return;
      }
      setErro(error.message);
      setSincronizado(true); // mostra o erro em vez de ficar carregando
    }
  }, [salaId, aplicar]);

  useEffect(() => {
    if (!salaId) return;
    setJogo(null);
    setSincronizado(false);
    const parar = ConviteService.observarSala(salaId, sincronizar);
    sincronizar();
    // Garantia caso o aviso em tempo real não chegue
    const intervalo = setInterval(sincronizar, 3000);
    return () => {
      clearInterval(intervalo);
      parar();
      if (esperaDado.current) clearTimeout(esperaDado.current);
      esperaDado.current = null;
      viuDado.current = false;
    };
  }, [salaId, sincronizar]);

  // Procura fotos novas da sala. As que já existiam quando a tela abriu não são avisadas.
  const verificarFotos = useCallback(async () => {
    if (!salaId || !meuId) return;
    try {
      const { ids, novas } = await MidiaService.novas(salaId, fotosConhecidas.current);
      if (!fotosCarregadas.current) {
        ids.forEach(id => fotosConhecidas.current.add(id));
        fotosCarregadas.current = true;
        return;
      }
      novas.forEach(m => fotosConhecidas.current.add(m.id));
      const deOutros = novas.filter(m => m.user_id !== meuId);
      // Duas verificações ao mesmo tempo podem achar a mesma foto: não repete na fila
      if (deOutros.length) setFotosNovas(fila => [...fila, ...deOutros.filter(m => !fila.some(f => f.id === m.id))]);
    } catch (error) {
      console.error(error);
    }
  }, [salaId, meuId]);

  useEffect(() => {
    if (!salaId || !meuId) return;
    fotosConhecidas.current = new Set();
    fotosCarregadas.current = false;
    setFotosNovas([]);
    verificarFotos();
    const intervalo = setInterval(verificarFotos, 3000);
    return () => clearInterval(intervalo);
  }, [salaId, meuId, verificarFotos]);

  // Quando o jogo muda (ex.: alguém aceitou com foto), confere na hora
  const versaoJogo = jogo?.versao;
  useEffect(() => {
    if (versaoJogo !== undefined) verificarFotos();
  }, [versaoJogo, verificarFotos]);

  const fecharFoto = () => {
    setFotoAberta(null);
    setFotosNovas(fila => fila.slice(1)); // próxima foto, ou volta para o jogo
  };

  // Glow amarelo pulsando enquanto mostra o resultado do dado
  const temDestaque = destaqueDado.length > 0;
  useEffect(() => {
    if (!temDestaque) return;
    const pulso = Animated.loop(
      Animated.sequence([
        Animated.timing(brilhoDado, { toValue: 1, duration: 450, useNativeDriver: true }),
        Animated.timing(brilhoDado, { toValue: 0.35, duration: 450, useNativeDriver: true }),
      ])
    );
    pulso.start();
    return () => pulso.stop();
  }, [temDestaque, brilhoDado]);

  const executar = async (acao: () => Promise<unknown>) => {
    setOcupado(true);
    setErro('');
    try {
      await acao();
    } catch (error: any) {
      setErro(error.message);
    } finally {
      setOcupado(false);
    }
  };

  const jogarDado = () => executar(async () => {
    await JogoService.dado(salaId!, jogadores.map(j => j.id!));
    await sincronizar();
  });

  const escolher = (cartaId: string) => executar(async () => aplicar(await JogoService.escolher(salaId!, cartaId)));
  const responder = (aceitar: boolean) => executar(async () => aplicar(await JogoService.responder(salaId!, aceitar)));

  // Desafio com câmera: salva a foto (vai para Mídias) e registra o aceite.
  // A câmera continua aberta mostrando a foto enviada até a pessoa tocar em Fechar.
  const enviarFoto = async (bytes: ArrayBuffer) => {
    await MidiaService.enviarFotoDesafio(salaId!, meuId!, bytes);
    aplicar(await JogoService.responder(salaId!, true));
  };

  // Identifica o desafio atual (quem escolheu + carta)
  const chaveDesafio = jogo?.escolhida ? `${jogo.vez}:${jogo.escolhida.id}` : null;
  const desafioPedeFoto = !!jogo?.escolhida?.solicitar_camera;

  // Desafio com chat: salva a mensagem (vai para Mídias). Se não pede foto, já registra o aceite;
  // se pede, o aceite vem com a foto, logo depois.
  const enviarTexto = async (texto: string) => {
    await MidiaService.enviarTextoDesafio(salaId!, texto);
    setMensagemEnviadaEm(chaveDesafio);
    if (!desafioPedeFoto) aplicar(await JogoService.responder(salaId!, true));
  };

  // Fechou a mensagem enviada: segue para a foto, se o desafio pedir
  const concluirTexto = () => {
    setChatAberto(false);
    if (desafioPedeFoto && jogo?.fase === 'respondendo') setCameraAberta(true);
  };

  // Botão Aceitar: mensagem primeiro (se pedir), depois foto (se pedir), senão aceita direto
  const aceitarDesafio = () => {
    const carta = jogo?.escolhida;
    if (!carta) return;
    if (carta.solicitar_chat && mensagemEnviadaEm !== chaveDesafio) return setChatAberto(true);
    if (carta.solicitar_camera) return setCameraAberta(true);
    responder(true);
  };

  // Engrenagem no topo (ao lado do Voltar): abre as configurações
  const engrenagem = (
    <Pressable
      onPress={() => router.push('/configuracoes')}
      style={({ hovered, pressed }: any) => [styles.engrenagem, (hovered || pressed) && styles.engrenagemRealce, CURSOR_WEB]}
      accessibilityRole="button"
      accessibilityLabel="Configurações"
    >
      <Text style={styles.engrenagemTxt}>{'\u2699\uFE0E'}</Text>
    </Pressable>
  );

  if (loading) {
    return (
      <TelaNeon divisor acaoTopo={engrenagem} larguraMaxima={640}>
        <ActivityIndicator size="large" color={ROSA_NEON} />
      </TelaNeon>
    );
  }

  if (!salaId) {
    return (
      <TelaNeon divisor acaoTopo={engrenagem} larguraMaxima={640}>
        <Text style={styles.subtitulo}>Nenhuma partida em andamento.</Text>
        <BotaoPrincipalNeon titulo="Voltar ao início" raio={12} onPress={() => router.replace('/')} style={{ alignSelf: 'center' }} />
      </TelaNeon>
    );
  }

  const nomeDe = (id?: string) => jogadores.find(j => j.id === id)?.nickname || 'outro jogador';
  const nomeParceiro = outros[0]?.nickname || 'seu par';
  const nomeVez = nomeDe(jogo?.vez);
  const alvo = emGrupo ? 'o grupo' : nomeParceiro;
  const semDado = outros.filter(j => !j.dado).map(j => j.nickname).join(', ');
  const minhaVez = jogo?.vez === meuId;

  const aviso = (titulo: string, texto?: string, carregando = false) => (
    <View style={styles.aviso}>
      {carregando && <ActivityIndicator color={ROSA_NEON} style={{ marginBottom: 14 }} />}
      <Text style={styles.titulo}>{titulo}</Text>
      {!!texto && <Text style={styles.subtitulo}>{texto}</Text>}
    </View>
  );

  const renderResultado = () => {
    const u = jogo?.ultima;
    if (!u) return null;
    const lista = (ids: string[]) => ids.map(id => (id === meuId ? 'Você' : nomeDe(id))).join(', ');
    const quem = u.aceitou ? lista(u.pontuaram?.length ? u.pontuaram : [u.jogador]) : lista([u.jogador]);
    return (
      <View style={styles.pilulaResultado}>
        <Text style={styles.resultado}>
          {u.aceitou ? `${quem}: +${u.pontos} pts em ` : `${quem} recusou `}“{preencherTags(u.titulo, jogadores, u.papeis, u.elenco)}”
        </Text>
      </View>
    );
  };

  const renderDado = () => (
    <View style={styles.aviso}>
      <Text style={styles.titulo}>Jogue o dado para começar</Text>
      <Text style={styles.subtitulo}>Quem tirar o maior número começa. Em caso de empate, todos jogam de novo.</Text>
      <Pressable
        style={({ hovered, pressed }: any) => [styles.dado, (hovered || pressed) && styles.dadoRealce, !!eu?.dado && { opacity: 0.5 }, CURSOR_WEB]}
        onPress={jogarDado}
        disabled={ocupado || !!eu?.dado}
        accessibilityRole="button"
        accessibilityLabel="Jogar o dado"
      >
        <Text style={styles.dadoTexto}>🎲</Text>
      </Pressable>
      {jogadores.map(j => {
        const texto = `${j.nickname}: ${j.dado ? `🎲 ${j.dado}` : 'ainda não jogou'}`;
        if (!destaqueDado.includes(j.id!)) return <Text key={j.id} style={styles.placar}>{texto}</Text>;
        // Vencedor do dado: glow amarelo
        return (
          <View key={j.id} style={styles.destaqueDado}>
            <Animated.View pointerEvents="none" style={[styles.glowDado, { opacity: brilhoDado }]} />
            <Text style={[styles.placar, styles.placarDestaque]}>🏆 {texto}</Text>
          </View>
        );
      })}
      {quemComeca ? (
        <Text style={[styles.resultado, { marginTop: 16 }]}>
          {quemComeca === meuId ? 'Você tirou o maior número e começa!' : `${nomeDe(quemComeca)} tirou o maior número e começa!`}
        </Text>
      ) : (
        !!eu?.dado && <Text style={styles.subtitulo}>Você tirou {eu.dado}. Aguardando {semDado || 'o resultado'}...</Text>
      )}
    </View>
  );

  // Outra pessoa enviou a foto ou a mensagem do desafio: mostra antes de seguir o jogo
  const renderFotoNova = (m: Midia) => {
    const ehTexto = m.tipo === 'texto';
    return (
      <View style={styles.aviso}>
        <Text style={styles.titulo}>
          {ehTexto ? `💬 ${m.nickname || 'Alguém'} te mandou a mensagem do desafio` : `📷 ${m.nickname || 'Alguém'} completou o desafio`}
        </Text>
        <Text style={styles.subtitulo}>
          “{preencherTags(m.titulo, jogadores, m.papeis, m.elenco)}” · {m.pontos} pontos
        </Text>
        <BotaoPrincipalNeon titulo={ehTexto ? 'Ler mensagem' : 'Ver desafio'} raio={12} onPress={() => setFotoAberta(m)} style={{ alignSelf: 'stretch' }} />
        {fotosNovas.length > 1 && <Text style={styles.placar}>+{fotosNovas.length - 1} depois desta</Text>}
      </View>
    );
  };

  const renderJogo = () => {
    if (fotosNovas.length) return renderFotoNova(fotosNovas[0]);
    if (!sincronizado) return <ActivityIndicator size="large" color={ROSA_NEON} style={{ marginTop: 30 }} />;
    if (!jogo) return renderDado();

    if (jogo.fase === 'fim') return aviso('Fim das cartas', 'Não há desafios disponíveis para esta formação.');

    if (jogo.fase === 'escolhendo') {
      if (!minhaVez) return aviso(`Vez de ${nomeVez}`, 'Aguarde a escolha do desafio...', true);
      return (
        <>
          <Text style={styles.titulo}>Sua vez!</Text>
          <Text style={styles.subtitulo}>Escolha um desafio para {alvo}</Text>
          <View style={styles.cartas}>
            {jogo.opcoes.map(carta => (
              <CartaDesafio key={carta.id} carta={carta} jogadores={jogadores} meuId={meuId}>
                <BotaoPrincipalNeon titulo="Escolher" raio={12} onPress={() => escolher(carta.id!)} desabilitado={ocupado} style={styles.botaoCarta} />
              </CartaDesafio>
            ))}
          </View>
        </>
      );
    }

    if (!jogo.escolhida) return null;

    // Todos veem a carta; só quem ganha os pontos aceita ou recusa
    const respondem = jogo.respondem?.length ? jogo.respondem : jogadores.filter(j => j.id !== jogo.vez).map(j => j.id!);
    const eu_ = meuId ?? '';
    const devoResponder = respondem.includes(eu_) && !jogo.aceites.includes(eu_);
    const possoSairFora = !devoResponder && !minhaVez && !!jogo.envolvidos?.includes(eu_);
    const faltam = respondem.filter(id => !jogo.aceites.includes(id)).map(nomeDe).join(', ');
    const pedeFoto = !!jogo.escolhida.solicitar_camera;
    const pedeChat = !!jogo.escolhida.solicitar_chat;
    const faltaMensagem = pedeChat && mensagemEnviadaEm !== chaveDesafio;
    const iconesAceitar = `${faltaMensagem ? '💬 ' : ''}${pedeFoto ? '📷 ' : ''}`;
    const textoTopa = faltaMensagem && pedeFoto
      ? 'Você topa? Ao aceitar, escreva a mensagem 💬 e depois tire a foto 📷'
      : faltaMensagem
        ? 'Você topa? Ao aceitar, escreva a mensagem do desafio 💬'
        : pedeFoto
          ? 'Você topa? Ao aceitar, tire a foto do desafio 📷'
          : 'Você topa?';

    return (
      <>
        <Text style={styles.titulo}>{minhaVez ? 'Desafio enviado' : `${nomeVez} escolheu um desafio`}</Text>
        <View style={styles.aguardandoLinha}>
          {!devoResponder && <ActivityIndicator size="small" color={ROSA_NEON} />}
          <Text style={[styles.subtitulo, styles.semMargem]}>
            {devoResponder ? textoTopa : `Aguardando ${faltam} responder...`}
          </Text>
        </View>
        <View style={styles.cartas}>
          <CartaDesafio carta={jogo.escolhida} jogadores={jogadores} meuId={meuId}>
            {devoResponder && (
              <View style={styles.respostas}>
                <BotaoPrincipalNeon titulo="Rejeitar" variante="contorno" raio={12} onPress={() => responder(false)} desabilitado={ocupado} style={styles.flex} />
                <BotaoPrincipalNeon titulo={`${iconesAceitar}Aceitar`} raio={12} onPress={aceitarDesafio} desabilitado={ocupado} style={styles.flex} />
              </View>
            )}
            {possoSairFora && (
              <View style={styles.respostas}>
                <BotaoPrincipalNeon titulo="Não quero participar" variante="contorno" raio={12} onPress={() => responder(false)} desabilitado={ocupado} style={styles.flex} />
              </View>
            )}
          </CartaDesafio>
        </View>
      </>
    );
  };

  // Foto de exemplo de acordo com quem vai tirar a foto: ele vê a pose dele, ela a dela
  const meuGenero = (meuPerfil?.genero ?? eu?.genero ?? '').toLowerCase();
  const cartaAtual = jogo?.escolhida;
  const poseUrl = cartaAtual
    ? (meuGenero === 'mulher'
        ? cartaAtual.imagem_ela || cartaAtual.imagem_ele
        : cartaAtual.imagem_ele || cartaAtual.imagem_ela) || null
    : null;

  const primeiraRodada = jogo && !jogo.ultima;
  const quemComecou = minhaVez ? 'Você começou!' : `${nomeVez} começou!`;

  // Em cima, o meu perfil e os meus pontos; embaixo, os demais.
  // Borda: amarela para quem criou a partida, azul para homem, rosa para mulher.
  const topo = eu ?? jogadores.find(j => j.id === donoId) ?? jogadores[0];
  const perfilDe = (id?: string) => (id && id === meuId ? meuPerfil : id ? perfis[id] : null) ?? null;
  const perfilTopo = perfilDe(topo?.id);
  // "Junto de: ..." ou "À distância" em cada cartão
  const localDe = (id?: string) => {
    if (!locais || !id || !locais[id]) return null;
    const junto = jogadores.filter(o => o.id && o.id !== id && locais[o.id] === locais[id]);
    return {
      junto: junto.map(o => (o.id === meuId ? 'Você' : perfilDe(o.id)?.nome || o.nickname)),
      todos: jogadores.length > 2 && junto.length === jogadores.length - 1,
    };
  };
  const demais = jogadores.filter(j => j.id !== topo?.id).map(j => ({
    id: j.id ?? j.nickname,
    nome: perfilDe(j.id)?.nome || j.nickname,
    genero: j.genero,
    orientacao: j.orientacao,
    avatarUrl: perfilDe(j.id)?.avatar_url || j.avatar_url,
    pontos: jogo?.pontos[j.id ?? ''] ?? 0,
    souEu: j.id === meuId,
    dono: !!donoId && j.id === donoId,
    local: localDe(j.id),
  }));

  return (
    <TelaNeon divisor acaoTopo={engrenagem} larguraMaxima={640} centralizar={false}>
      <View>
        <HeaderJogador
          nome={perfilTopo?.nome || topo?.nickname}
          idade={perfilTopo?.idade ?? topo?.idade}
          genero={perfilTopo?.genero ?? topo?.genero}
          avatarUrl={perfilTopo?.avatar_url || topo?.avatar_url}
          pontos={jogo?.pontos[topo?.id ?? ''] ?? 0}
          dono={!!donoId && topo?.id === donoId}
          local={localDe(topo?.id)}
        />
        <CardParceiro parceiros={demais} />

        <View style={styles.area}>
          {primeiraRodada && <View style={styles.pilulaResultado}><Text style={styles.resultado}>{quemComecou}</Text></View>}
          {renderResultado()}
          {!!erro && <Text style={styles.erro}>{erro}</Text>}
          {renderJogo()}
        </View>
      </View>
      <CameraDesafio
        visivel={cameraAberta}
        poseUrl={poseUrl}
        onFechar={() => setCameraAberta(false)}
        onEnviar={enviarFoto}
        onConcluir={() => setCameraAberta(false)}
      />
      <ChatDesafio
        visivel={chatAberto}
        titulo={jogo?.escolhida ? preencherTags(jogo.escolhida.titulo, jogadores, jogo.escolhida.papeis, jogo.escolhida.elenco) : ''}
        para={outros.length === 1 ? (outros[0].nickname || 'seu par') : 'o grupo'}
        depoisFoto={desafioPedeFoto}
        onFechar={() => setChatAberto(false)}
        onEnviar={enviarTexto}
        onConcluir={concluirTexto}
      />

      {/* Foto que outra pessoa enviou no desafio */}
      <Modal visible={!!fotoAberta} transparent animationType="fade" onRequestClose={fecharFoto}>
        <View style={styles.fotoFundo}>
          {fotoAberta && (
            <>
              <Text style={styles.fotoTitulo}>
                {fotoAberta.nickname || 'Alguém'} · “{preencherTags(fotoAberta.titulo, jogadores, fotoAberta.papeis, fotoAberta.elenco)}”
              </Text>
              {fotoAberta.tipo === 'texto' ? (
                <ScrollView style={styles.mensagemCaixa} contentContainerStyle={styles.mensagemConteudo}>
                  <View style={styles.balao}>
                    <Text style={styles.textoBalao}>{fotoAberta.texto}</Text>
                  </View>
                </ScrollView>
              ) : fotoAberta.url ? (
                <Image source={{ uri: fotoAberta.url }} style={styles.fotoGrande} resizeMode="contain" />
              ) : (
                <Text style={styles.subtitulo}>Não foi possível carregar a foto.</Text>
              )}
              <Text style={styles.fotoPontos}>+{fotoAberta.pontos} pontos</Text>
            </>
          )}
          <BotaoPrincipalNeon titulo="Fechar" raio={12} onPress={fecharFoto} style={styles.fotoFechar} />
        </View>
      </Modal>
    </TelaNeon>
  );
}

const styles = StyleSheet.create({
  area: { marginTop: 26 },
  titulo: {
    fontSize: 28, color: '#fff', fontWeight: 'bold', textAlign: 'center',
    textShadowColor: SOMBRA_TITULO, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 14,
  },
  subtitulo: { fontSize: 16, color: '#B9A9B1', textAlign: 'center', marginTop: 8, marginBottom: 22 },
  semMargem: { marginTop: 0, marginBottom: 0, flexShrink: 1 },
  aguardandoLinha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 10, marginBottom: 24 },
  // Resultado da última rodada: pílula rosa com brilho
  pilulaResultado: {
    alignSelf: 'center', marginBottom: 20, paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20,
    borderWidth: 1.5, borderColor: ROSA_NEON, backgroundColor: 'rgba(255, 0, 85, 0.08)',
    boxShadow: '0 0 14px rgba(255, 46, 121, 0.45)',
  },
  resultado: { color: ROSA_NEON, fontSize: 15.5, fontWeight: 'bold', textAlign: 'center' },
  erro: { color: '#FFB800', textAlign: 'center', marginBottom: 15 },
  aviso: { alignItems: 'center', paddingVertical: 24 },
  dado: {
    backgroundColor: '#E11D48', width: 120, height: 120, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 12,
    borderWidth: 1.5, borderColor: 'rgba(255, 170, 200, 0.6)', boxShadow: '0 0 24px 3px rgba(255, 0, 85, 0.5)',
  },
  dadoRealce: { boxShadow: '0 0 32px 6px rgba(255, 0, 85, 0.65)' },
  dadoTexto: { fontSize: 64 },
  placar: { color: '#D9CDD3', fontSize: 15, marginTop: 4 },
  destaqueDado: { marginTop: 8, paddingHorizontal: 18, paddingVertical: 6, borderRadius: 20 },
  glowDado: {
    ...StyleSheet.absoluteFillObject, borderRadius: 20, borderWidth: 2, borderColor: '#ffd600',
    backgroundColor: 'rgba(255,214,0,0.12)', boxShadow: '0 0 18px 4px #ffd600',
  },
  placarDestaque: { color: '#ffd600', fontWeight: 'bold', fontSize: 17, marginTop: 0 },
  cartas: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  botaoCarta: { marginTop: 16 },
  respostas: { flexDirection: 'row', gap: 10, marginTop: 16 },
  flex: { flex: 1 },
  engrenagem: {
    width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(28, 22, 26, 0.85)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  engrenagemRealce: { borderColor: ROSA_NEON, boxShadow: '0 0 12px rgba(255, 46, 121, 0.5)' },
  engrenagemTxt: { color: '#fff', fontSize: 24, marginTop: -2 },
  fotoFundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  fotoTitulo: { color: '#fff', fontSize: 17, fontWeight: 'bold', textAlign: 'center', marginBottom: 12 },
  fotoGrande: { width: '100%', height: '70%' },
  mensagemCaixa: { width: '100%', maxWidth: 560, maxHeight: '70%' },
  mensagemConteudo: { flexGrow: 1, justifyContent: 'center' },
  balao: { backgroundColor: '#7c4dff', borderRadius: 16, borderBottomLeftRadius: 4, padding: 18 },
  textoBalao: { color: '#fff', fontSize: 18, lineHeight: 26 },
  fotoPontos: { color: ROSA_NEON, fontSize: 16, fontWeight: 'bold', marginTop: 10 },
  fotoFechar: { alignSelf: 'stretch', maxWidth: 480, width: '100%', marginTop: 16 },
});
