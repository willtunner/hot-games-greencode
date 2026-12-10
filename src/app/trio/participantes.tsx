import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Text, StyleSheet, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ConvidarAmigoModal } from '../../components/convites/ConvidarAmigoModal';
import { CartaoParticipante } from '../../components/participantes/CartaoParticipante';
import { useOrganizarLocais } from '../../components/participantes/OrganizarLocais';
import { TelaNeon, TituloNeon, GradeNeon, BotaoPrincipalNeon } from '../../components/neon';
import { useAmizades } from '../../hooks/useAmizades';
import { AuthService } from '../../services/AuthService';
import { GrupoService, SalaGrupo } from '../../services/GrupoService';
import { ParticipanteService } from '../../services/ParticipanteService';
import { Perfil, ProfileService } from '../../services/ProfileService';
import type { Jogador } from '../../services/ConviteService';
import type { Papel } from '../../services/tags';

const CORACOES = require('../../../assets/icones/sex-roons/app/heart.png');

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
      ? [{ id: perfil.id, nickname: perfil.nickname || perfil.nome, idade: perfil.idade, genero: meuGenero, orientacao: perfil.orientacao?.toLowerCase(), avatar_url: perfil.avatar_url }]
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
  // Antes de começar, quem criou marca em cada cartão: Local (junto de quem) ou À Distância
  const localizacao = useOrganizarLocais({
    salaId: dados?.sala.id ?? null,
    jogadores,
    locais: dados?.sala.locais,
    ativo: !!dados && completa && !dados.sala.iniciada_em,
    editavel: souCriador,
    onMudou: carregarSala,
  });
  const organizada = localizacao.completa;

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

  // Quem monta a partida vê o "Continuar" (fica apagado até as 3 vagas estarem preenchidas)
  const mostrarContinuar = souCriador || (!salaId && minhaVaga >= 0);
  // Em telas largas os 3 cartões ficam lado a lado, numa versão um pouco menor
  const { width } = useWindowDimensions();
  const tresColunas = width >= 1000;

  return (
    <TelaNeon larguraMaxima={1140}>
      <TituloNeon titulo="Quem vai jogar?" icone={CORACOES} proporcaoIcone={1.176} alturaIcone={60} />

      {!!mensagem && vagaAberta === null && <Text style={styles.mensagem}>{mensagem}</Text>}
      {!carregandoPerfil && !salaId && minhaVaga < 0 && (
        <Text style={styles.mensagem}>
          {perfil ? 'Seu gênero não combina com essa formação. Volte e escolha outra.' : 'Faça login para jogar.'}
        </Text>
      )}

      <GradeNeon larguraMinima={tresColunas ? 290 : 340} espaco={20} maxColunas={tresColunas ? 3 : 2}>
        {formacao.map((genero, i) => {
          const jogador = jogadores[i];
          const convite = convitePorVaga[i];
          const pendente = convite?.status === 'pending';
          return (
            <CartaoParticipante
              key={i}
              numero={i + 1}
              genero={genero === 'homem' ? 'homem' : 'mulher'}
              jogador={jogador ? { ...jogador, genero: jogador.genero ?? genero } : null}
              carregando={!jogador && (carregandoPerfil || (!!salaId && !dados))}
              mostrarBotao={possoConvidar}
              podeAdicionar={possoConvidar && !ocupado}
              onAdicionar={() => { setMensagem(''); setVagaAberta(i); }}
              aguardando={!jogador && pendente ? convite!.nickname : null}
              onCancelar={souCriador && pendente ? () => cancelar(convite!.user_id) : undefined}
              aviso={!jogador && convite && !pendente ? `${convite.nickname} recusou o convite.` : null}
              compacto={tresColunas}
              criador={!!jogador && (dados ? jogador.id === dados.sala.criador_id : jogador.id === perfil?.id)}
              rodape={localizacao.controle(jogador, i)}
            />
          );
        })}
      </GradeNeon>

      {!!localizacao.erro && <Text style={[styles.mensagem, { marginTop: 18 }]}>{localizacao.erro}</Text>}

      {mostrarContinuar && (
        <BotaoPrincipalNeon
          titulo="Continuar"
          iconeDireita="▷"
          onPress={comecar}
          carregando={ocupado && souCriador && completa}
          desabilitado={!souCriador || !completa || !organizada || ocupado}
          style={styles.continuar}
        />
      )}
      {!!dados && !souCriador && <Text style={styles.aguardando}>Aguardando o início da partida...</Text>}

      <ConvidarAmigoModal
        visivel={vagaAberta !== null}
        amigos={disponiveis}
        online={online}
        ocupado={ocupado}
        erro={vagaAberta !== null ? mensagem : ''}
        onConvidar={convidar}
        onFechar={() => setVagaAberta(null)}
      />
    </TelaNeon>
  );
}

const styles = StyleSheet.create({
  mensagem: { color: '#FFB800', textAlign: 'center', marginBottom: 18, fontSize: 15 },
  continuar: { alignSelf: 'center', minWidth: 170, marginTop: 40 },
  aguardando: { color: '#B9A9B1', textAlign: 'center', marginTop: 32, fontSize: 15 },
});
