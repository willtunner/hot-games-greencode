import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { ParticipanteService } from '../../services/ParticipanteService';
import { AuthService } from '../../services/AuthService';
import { ConviteService, Jogador } from '../../services/ConviteService';
import { Perfil, ProfileService } from '../../services/ProfileService';
import { EstadoJogo, JogoService } from '../../services/JogoService';
import { CartaDesafio } from '@/components/games/CartaDesafio';
import { HeaderJogador } from '@/components/games/HeaderJogador';
import { CardParceiro } from '@/components/games/CardParceiro';
import { preencherTags } from '../../services/tags';

export default function HotGame() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [salaId, setSalaId] = useState<string | null>(null);
  const [meuId, setMeuId] = useState<string | null>(null);
  const [jogadores, setJogadores] = useState<Jogador[]>([]);
  const [meuPerfil, setMeuPerfil] = useState<Perfil | null>(null);
  const [perfis, setPerfis] = useState<Record<string, Perfil>>({});
  const [jogo, setJogo] = useState<EstadoJogo | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    const carregar = async () => {
      try {
        const info = await ParticipanteService.obterSala();
        const user = await AuthService.obterUsuarioAtual();
        setJogadores(await ParticipanteService.obterTodos());
        setSalaId(info.salaId);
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
      if (sala.vencedor !== null) aplicar(await JogoService.estado(salaId));
    } catch (error: any) {
      if (error.message === 'Sala indisponível.') {
        // Excluída por quem a criou
        await ParticipanteService.limpar();
        setSalaId(null);
        return;
      }
      setErro(error.message);
    }
  }, [salaId, aplicar]);

  useEffect(() => {
    if (!salaId) return;
    setJogo(null);
    const parar = ConviteService.observarSala(salaId, sincronizar);
    sincronizar();
    // Garantia caso o aviso em tempo real não chegue
    const intervalo = setInterval(sincronizar, 3000);
    return () => { clearInterval(intervalo); parar(); };
  }, [salaId, sincronizar]);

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

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#e91e63" /></View>;

  if (!salaId) {
    return (
      <View style={styles.center}>
        <Text style={styles.subtitulo}>Nenhuma partida em andamento.</Text>
        <TouchableOpacity style={styles.btnPrimario} onPress={() => router.replace('/')}>
          <Text style={styles.txtBtn}>Voltar ao início</Text>
        </TouchableOpacity>
      </View>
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
      {carregando && <ActivityIndicator color="#e91e63" style={{ marginBottom: 14 }} />}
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
      <Text style={styles.resultado}>
        {u.aceitou ? `${quem}: +${u.pontos} pts em ` : `${quem} recusou `}“{preencherTags(u.titulo, jogadores, u.papeis)}”
      </Text>
    );
  };

  const renderDado = () => (
    <View style={styles.aviso}>
      <Text style={styles.titulo}>Jogue o dado para começar</Text>
      <Text style={styles.subtitulo}>Quem tirar o maior número começa. Em caso de empate, todos jogam de novo.</Text>
      <TouchableOpacity style={[styles.dado, !!eu?.dado && { opacity: 0.5 }]} onPress={jogarDado} disabled={ocupado || !!eu?.dado}>
        <Text style={styles.dadoTexto}>🎲</Text>
      </TouchableOpacity>
      {jogadores.map(j => (
        <Text key={j.id} style={styles.placar}>{j.nickname}: {j.dado ? `🎲 ${j.dado}` : 'ainda não jogou'}</Text>
      ))}
      {!!eu?.dado && <Text style={styles.subtitulo}>Você tirou {eu.dado}. Aguardando {semDado || 'o resultado'}...</Text>}
    </View>
  );

  const renderJogo = () => {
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
              <CartaDesafio key={carta.id} carta={carta} jogadores={jogadores}>
                <TouchableOpacity style={[styles.btnPrimario, ocupado && { opacity: 0.5 }]} onPress={() => escolher(carta.id!)} disabled={ocupado}>
                  <Text style={styles.txtBtn}>Escolher</Text>
                </TouchableOpacity>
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

    return (
      <>
        <Text style={styles.titulo}>{minhaVez ? 'Desafio enviado' : `${nomeVez} escolheu um desafio`}</Text>
        <Text style={styles.subtitulo}>{devoResponder ? 'Você topa?' : `Aguardando ${faltam} responder...`}</Text>
        <View style={styles.cartas}>
          <CartaDesafio carta={jogo.escolhida} jogadores={jogadores}>
            {devoResponder && (
              <View style={styles.respostas}>
                <TouchableOpacity style={[styles.btnSecundario, ocupado && { opacity: 0.5 }]} onPress={() => responder(false)} disabled={ocupado}>
                  <Text style={styles.txtSecundario}>Rejeitar</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btnPrimario, styles.flex, ocupado && { opacity: 0.5 }]} onPress={() => responder(true)} disabled={ocupado}>
                  <Text style={styles.txtBtn}>Aceitar</Text>
                </TouchableOpacity>
              </View>
            )}
            {possoSairFora && (
              <View style={styles.respostas}>
                <TouchableOpacity style={[styles.btnSecundario, ocupado && { opacity: 0.5 }]} onPress={() => responder(false)} disabled={ocupado}>
                  <Text style={styles.txtSecundario}>Não quero participar</Text>
                </TouchableOpacity>
              </View>
            )}
          </CartaDesafio>
        </View>
      </>
    );
  };

  const primeiraRodada = jogo && !jogo.ultima;
  const quemComecou = minhaVez ? 'Você começou!' : `${nomeVez} começou!`;

  return (
    <ScrollView style={styles.tela} contentContainerStyle={styles.conteudo}>
      <View style={styles.largura}>
        <HeaderJogador
          nome={meuPerfil?.nome || eu?.nickname}
          idade={meuPerfil?.idade ?? eu?.idade}
          genero={meuPerfil?.genero ?? eu?.genero}
          avatarUrl={meuPerfil?.avatar_url || eu?.avatar_url}
          pontos={jogo?.pontos[meuId ?? ''] ?? 0}
        />
        {outros.map(p => (
          <CardParceiro
            key={p.id}
            nome={perfis[p.id!]?.nome || p.nickname}
            genero={p.genero}
            orientacao={p.orientacao}
            avatarUrl={perfis[p.id!]?.avatar_url || p.avatar_url}
            pontos={jogo?.pontos[p.id ?? ''] ?? 0}
          />
        ))}

        <View style={styles.area}>
          {primeiraRodada && <Text style={styles.resultado}>{quemComecou}</Text>}
          {renderResultado()}
          {!!erro && <Text style={styles.erro}>{erro}</Text>}
          {renderJogo()}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#121212' },
  conteudo: { padding: 16, paddingTop: 48, alignItems: 'center' },
  largura: { width: '100%', maxWidth: 640 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#121212', padding: 20 },
  area: { marginTop: 28 },
  titulo: { fontSize: 24, color: '#fff', fontWeight: 'bold', textAlign: 'center' },
  subtitulo: { fontSize: 15, color: '#9a9a9a', textAlign: 'center', marginTop: 6, marginBottom: 20 },
  resultado: { color: '#e91e63', fontSize: 15, fontWeight: 'bold', textAlign: 'center', marginBottom: 18 },
  erro: { color: '#ffb300', textAlign: 'center', marginBottom: 15 },
  aviso: { alignItems: 'center', paddingVertical: 24 },
  dado: { backgroundColor: '#e91e63', width: 120, height: 120, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  dadoTexto: { fontSize: 64 },
  placar: { color: '#ccc', fontSize: 15, marginTop: 4 },
  cartas: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  respostas: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  btnPrimario: { backgroundColor: '#e91e63', paddingVertical: 13, paddingHorizontal: 20, borderRadius: 12, alignItems: 'center', marginTop: 16 },
  btnSecundario: { flex: 1, paddingVertical: 12, borderRadius: 12, alignItems: 'center', marginTop: 16, borderWidth: 1, borderColor: '#555' },
  txtBtn: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  txtSecundario: { color: '#ccc', fontSize: 16, fontWeight: 'bold' },
});