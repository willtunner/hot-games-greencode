import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AmigosOnlineModal } from '../../components/convites/AmigosOnlineModal';
import { useAmizades } from '../../hooks/useAmizades';
import { AuthService } from '../../services/AuthService';
import { GrupoService, SalaGrupo } from '../../services/GrupoService';
import { ParticipanteService } from '../../services/ParticipanteService';
import { Perfil, ProfileService } from '../../services/ProfileService';
import type { Jogador } from '../../services/ConviteService';
import type { Papel } from '../../services/tags';
import { rotuloGenero } from '../game/Avatar';

const FORMACOES: Record<string, Papel[]> = {
  hmm: ['homem', 'mulher', 'mulher'],
  hhm: ['homem', 'homem', 'mulher'],
};

export default function ParticipantesTrio() {
  const router = useRouter();
  const params = useLocalSearchParams<{ formacao?: string; salaId?: string }>();
  const salaId = params.salaId || null;
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [dados, setDados] = useState<SalaGrupo | null>(null);
  const [vagaAberta, setVagaAberta] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const entrou = useRef(false);
  const { amigos, online } = useAmizades(perfil?.id ?? null);

  const formacao = dados?.sala.formacao ?? FORMACOES[params.formacao || 'hmm'] ?? FORMACOES.hmm;

  useEffect(() => {
    const carregar = async () => {
      try {
        const user = await AuthService.obterUsuarioAtual();
        if (user) setPerfil(await ProfileService.obterPerfilCompleto(user.id));
      } catch (error: any) {
        setMensagem(error.message);
      } finally {
        setCarregandoPerfil(false);
      }
    };
    carregar();
  }, []);

  // Todos acompanham a sala; quando a partida começa, vão para a tela do dado
  const carregarSala = useCallback(async () => {
    if (!salaId) return;
    try {
      const d = await GrupoService.obter(salaId);
      setDados(d);
      if (d.sala.iniciada_em && !entrou.current) {
        entrou.current = true;
        await ParticipanteService.salvar(d.sala.dados_jogadores, d.sala.tipo);
        await ParticipanteService.salvarSala(d.sala.id, d.sala.criador_id);
        router.replace('/game/HotGame');
      }
    } catch (error: any) {
      setMensagem(error.message);
    }
  }, [salaId]);

  useEffect(() => {
    setDados(null);
    entrou.current = false;
    if (!salaId) return;
    carregarSala();
    const intervalo = setInterval(carregarSala, 3000);
    return () => clearInterval(intervalo);
  }, [salaId, carregarSala]);

  const meuGenero = perfil?.genero?.toLowerCase();
  const minhaVaga = formacao.findIndex(g => g === meuGenero);
  const convites = dados?.convites ?? [];

  // Distribui quem está na sala (e os convites) pelas vagas do mesmo gênero
  const jogadores: (Partial<Jogador> | null)[] = formacao.map(() => null);
  const naSala: Partial<Jogador>[] = dados
    ? dados.sala.dados_jogadores
    : !salaId && perfil && minhaVaga >= 0
      ? [{ id: perfil.id, nickname: perfil.nickname || perfil.nome, idade: perfil.idade, genero: meuGenero, avatar_url: perfil.avatar_url }]
      : [];
  naSala.forEach(j => {
    const i = formacao.findIndex((g, n) => g === j.genero?.toLowerCase() && !jogadores[n]);
    if (i >= 0) jogadores[i] = j;
  });
  const convitePorVaga: (SalaGrupo['convites'][number] | null)[] = formacao.map(() => null);
  [...convites].sort((a, b) => Number(a.status !== 'pending') - Number(b.status !== 'pending')).forEach(c => {
    const i = formacao.findIndex((g, n) => g === c.genero && !jogadores[n] && !convitePorVaga[n]);
    if (i >= 0) convitePorVaga[i] = c;
  });

  const souCriador = !!dados && dados.sala.criador_id === perfil?.id;
  const possoConvidar = salaId ? souCriador : minhaVaga >= 0;
  const completa = jogadores.every(Boolean);

  const disponiveis = vagaAberta === null ? [] : amigos
    .map(a => a.outro)
    .filter(a => a.genero?.toLowerCase() === formacao[vagaAberta]
      && !naSala.some(j => j.id === a.id)
      && !convites.some(c => c.user_id === a.id && c.status === 'pending'))
    .sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)));

  const executar = async (acao: () => Promise<unknown>) => {
    setOcupado(true);
    setMensagem('');
    try {
      await acao();
    } catch (error: any) {
      setMensagem(error.message);
    } finally {
      setOcupado(false);
    }
  };

  // A sala é criada no primeiro convite
  const convidar = (amigo: Perfil) => executar(async () => {
    const id = salaId ?? await GrupoService.criarTrio(formacao);
    try {
      await GrupoService.convidar(id, amigo.id);
      setVagaAberta(null);
    } finally {
      if (!salaId) router.setParams({ salaId: id });
      else await carregarSala();
    }
  });

  const cancelar = (amigoId: string) => executar(async () => {
    await GrupoService.cancelarConvite(salaId!, amigoId);
    await carregarSala();
  });

  const comecar = () => executar(async () => {
    await GrupoService.iniciar(salaId!);
    await carregarSala();
  });

  return (
    <ScrollView style={styles.tela} contentContainerStyle={styles.container}>
      <View style={styles.largura}>
        <Text style={styles.titulo}>Quem vai jogar?</Text>
        {!!mensagem && <Text style={styles.mensagem}>{mensagem}</Text>}
        {!carregandoPerfil && !salaId && minhaVaga < 0 && (
          <Text style={styles.mensagem}>
            {perfil ? 'Seu gênero não combina com essa formação. Volte e escolha outra.' : 'Faça login para jogar.'}
          </Text>
        )}

        {formacao.map((genero, i) => {
          const jogador = jogadores[i];
          const convite = convitePorVaga[i];
          return (
            <View key={i} style={styles.card}>
              <Text style={styles.subtitulo}>Participante {i + 1} ({rotuloGenero(genero)})</Text>
              {jogador ? (
                <View style={styles.linha}>
                  {!!jogador.avatar_url && <Image source={{ uri: jogador.avatar_url }} style={styles.avatar} />}
                  <View>
                    <Text style={styles.nome}>{jogador.nickname}</Text>
                    <Text style={styles.detalhe}>{jogador.idade} anos</Text>
                  </View>
                </View>
              ) : convite?.status === 'pending' ? (
                <View style={styles.vaga}>
                  <ActivityIndicator color="#e91e63" />
                  <Text style={styles.detalhe}>Aguardando {convite.nickname} aceitar...</Text>
                  {souCriador && (
                    <TouchableOpacity onPress={() => cancelar(convite.user_id)} disabled={ocupado}>
                      <Text style={styles.link}>Cancelar convite</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ) : (
                <View style={styles.vaga}>
                  {convite && <Text style={styles.detalhe}>{convite.nickname} recusou o convite.</Text>}
                  {possoConvidar ? (
                    <TouchableOpacity style={styles.btnConvidar} onPress={() => { setMensagem(''); setVagaAberta(i); }} disabled={ocupado}>
                      <Text style={styles.txtBotao}>+ Adicionar amigo</Text>
                    </TouchableOpacity>
                  ) : <Text style={styles.detalhe}>Vaga aberta</Text>}
                </View>
              )}
            </View>
          );
        })}

        {souCriador && (
          <TouchableOpacity style={[styles.botaoComecar, (ocupado || !completa) && { opacity: 0.5 }]} onPress={comecar} disabled={ocupado || !completa}>
            <Text style={styles.txtComecar}>Começar partida</Text>
          </TouchableOpacity>
        )}
        {!!dados && !souCriador && <Text style={styles.detalhe}>Aguardando o início da partida...</Text>}
      </View>

      <AmigosOnlineModal
        visivel={vagaAberta !== null}
        amigos={disponiveis}
        online={online}
        ocupado={ocupado}
        erro={mensagem}
        onConvidar={convidar}
        onFechar={() => setVagaAberta(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#121212' },
  container: { padding: 20, alignItems: 'center' },
  largura: { width: '100%', maxWidth: 600 },
  titulo: { fontSize: 28, color: '#fff', fontWeight: 'bold', textAlign: 'center', marginBottom: 20 },
  mensagem: { color: '#ffb300', textAlign: 'center', marginBottom: 15 },
  card: { backgroundColor: '#1E1E1E', padding: 20, borderRadius: 12, borderWidth: 1, borderColor: '#333', marginBottom: 15 },
  subtitulo: { color: '#e91e63', fontSize: 18, fontWeight: 'bold', marginBottom: 12 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: '#e91e63' },
  nome: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  detalhe: { color: '#aaa', textAlign: 'center', marginTop: 4 },
  vaga: { alignItems: 'center', gap: 10, paddingVertical: 8 },
  link: { color: '#aaa', textDecorationLine: 'underline' },
  btnConvidar: { backgroundColor: '#e91e63', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20 },
  txtBotao: { color: '#fff', fontWeight: 'bold' },
  botaoComecar: { backgroundColor: '#e91e63', padding: 18, borderRadius: 12, alignItems: 'center', marginTop: 5 },
  txtComecar: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
});
