import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Text, StyleSheet, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ConvidarAmigoModal } from '../components/convites/ConvidarAmigoModal';
import { CartaoParticipante } from '../components/participantes/CartaoParticipante';
import { useOrganizarLocais } from '../components/participantes/OrganizarLocais';
import { TelaNeon, TituloNeon, GradeNeon, BotaoPrincipalNeon } from '../components/neon';
import { useAmizades } from '../hooks/useAmizades';
import { AuthService } from '../services/AuthService';
import { GrupoService, SalaGrupo, TipoGrupo } from '../services/GrupoService';
import { ParticipanteService } from '../services/ParticipanteService';
import { Perfil, ProfileService } from '../services/ProfileService';
import type { Jogador } from '../services/ConviteService';

const CORACOES = require('../../assets/icones/sex-roons/app/heart.png');

type Vaga = 'homem' | 'mulher' | 'livre';

// Vagas de cada formato: casais = 2 homens e 2 mulheres; trisal (sem formação) = 3 vagas livres
const FORMATOS: Record<TipoGrupo, { titulo: string; regra: string; vagas: Vaga[] }> = {
  trisal: { titulo: 'Trisal', regra: 'São 3 pessoas.', vagas: ['livre', 'livre', 'livre'] },
  // Casais: cartões 1+2 = Casal 1 e 3+4 = Casal 2
  casais: { titulo: 'Casais', regra: 'São 2 casais.', vagas: ['homem', 'mulher', 'homem', 'mulher'] },
};

const cabe = (vaga: Vaga, genero?: string | null) => vaga === 'livre' || vaga === genero?.toLowerCase();

export default function Grupo() {
  const router = useRouter();
  const params = useLocalSearchParams<{ formato?: string; salaId?: string }>();
  const salaId = params.salaId || null;
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [carregandoPerfil, setCarregandoPerfil] = useState(true);
  const [dados, setDados] = useState<SalaGrupo | null>(null);
  const [vagaAberta, setVagaAberta] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const entrou = useRef(false);
  const { amigos, online } = useAmizades(perfil?.id ?? null);
  const { width } = useWindowDimensions();

  const tipo: TipoGrupo = dados?.sala.tipo ?? (params.formato === 'casais' ? 'casais' : 'trisal');
  const formato = FORMATOS[tipo];
  const vagas = formato.vagas;

  useEffect(() => {
    const carregar = async () => {
      try {
        const user = await AuthService.obterUsuarioAtual();
        if (user) setPerfil(await ProfileService.obterPerfilCompleto(user.id));
      } catch (error: any) {
        setErro(error.message);
      } finally {
        setCarregandoPerfil(false);
      }
    };
    carregar();
  }, []);

  // Todos acompanham a sala; quando a partida começa, vão para a tela do dado
  const carregar = useCallback(async () => {
    if (!salaId) return;
    try {
      const d = await GrupoService.obter(salaId);
      // Trios com formação definida têm tela própria
      if (d.sala.formacao) {
        router.replace({ pathname: '/trio/participantes', params: { salaId } });
        return;
      }
      setDados(d);
      if (d.sala.iniciada_em && !entrou.current) {
        entrou.current = true;
        await ParticipanteService.salvar(d.sala.dados_jogadores, d.sala.tipo);
        await ParticipanteService.salvarSala(d.sala.id, d.sala.criador_id);
        router.replace('/game/HotGame');
      }
    } catch (error: any) {
      setErro(error.message);
    }
  }, [salaId]);

  useEffect(() => {
    setDados(null);
    setErro('');
    entrou.current = false;
    if (!salaId) return;
    carregar();
    const intervalo = setInterval(carregar, 3000);
    return () => clearInterval(intervalo);
  }, [salaId, carregar]);

  const meuGenero = perfil?.genero?.toLowerCase();
  const possoEntrar = !!perfil && vagas.some(v => cabe(v, meuGenero));
  const convites = dados?.convites ?? [];
  const generoDoConvite = (c: SalaGrupo['convites'][number]) =>
    c.genero ?? amigos.find(a => a.outro.id === c.user_id)?.outro.genero ?? undefined;

  // Distribui quem está na sala (e os convites) pelas vagas que combinam com o gênero
  const jogadores: (Partial<Jogador> | null)[] = vagas.map(() => null);
  const naSala: Partial<Jogador>[] = dados
    ? [...dados.sala.dados_jogadores]
    : !salaId && perfil && possoEntrar
      ? [{ id: perfil.id, nickname: perfil.nickname || perfil.nome, idade: perfil.idade, genero: meuGenero, orientacao: perfil.orientacao?.toLowerCase(), avatar_url: perfil.avatar_url }]
      : [];
  // Casais com pares salvos: cada casal fica nos seus dois cartões
  const pares = dados?.sala.pares;
  if (tipo === 'casais' && pares?.length === 2) {
    const ordem = pares.flat();
    naSala.sort((a, b) => (ordem.indexOf(a.id!) + 99 * Number(!ordem.includes(a.id!))) - (ordem.indexOf(b.id!) + 99 * Number(!ordem.includes(b.id!))));
  }
  naSala.forEach(j => {
    const i = vagas.findIndex((v, n) => cabe(v, j.genero) && !jogadores[n]);
    if (i >= 0) jogadores[i] = j;
  });
  const convitePorVaga: (SalaGrupo['convites'][number] | null)[] = vagas.map(() => null);
  [...convites].sort((a, b) => Number(a.status !== 'pending') - Number(b.status !== 'pending')).forEach(c => {
    const i = vagas.findIndex((v, n) => cabe(v, generoDoConvite(c)) && !jogadores[n] && !convitePorVaga[n]);
    if (i >= 0) convitePorVaga[i] = c;
  });

  const souCriador = !!dados && dados.sala.criador_id === perfil?.id;
  const possoConvidar = salaId ? souCriador : possoEntrar;
  const completa = jogadores.every(Boolean);
  // Antes de começar, quem criou marca em cada cartão: Local (junto de quem) ou À Distância.
  // Em Casais, os pares são os cartões 1+2 e 3+4.
  const localizacao = useOrganizarLocais({
    salaId: dados?.sala.id ?? null,
    jogadores,
    locais: dados?.sala.locais,
    ativo: !!dados && completa && !dados.sala.iniciada_em,
    casais: tipo === 'casais',
    editavel: souCriador,
    onMudou: carregar,
  });
  const organizada = localizacao.completa;

  const disponiveis = vagaAberta === null ? [] : amigos
    .map(a => a.outro)
    .filter(a => cabe(vagas[vagaAberta], a.genero)
      && !naSala.some(j => j.id === a.id)
      && !convites.some(c => c.user_id === a.id && c.status === 'pending'))
    .sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)));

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

  // A sala é criada no primeiro convite
  const convidar = (amigo: Perfil) => executar(async () => {
    const id = salaId ?? await GrupoService.criar(tipo);
    try {
      await GrupoService.convidar(id, amigo.id);
      setVagaAberta(null);
    } finally {
      if (!salaId) router.setParams({ salaId: id });
      else await carregar();
    }
  });

  // Cancela um convite pendente ou tira da vaga quem recusou
  const cancelar = (amigoId: string) => executar(async () => {
    await GrupoService.cancelarConvite(salaId!, amigoId);
    await carregar();
  });

  const comecar = () => executar(async () => {
    await GrupoService.iniciar(salaId!);
    await carregar();
  });

  const mostrarContinuar = souCriador || (!salaId && possoEntrar);
  // Trisal: 3 cartões lado a lado (versão menor) em telas largas; casais: 2 por linha
  const compacto = vagas.length === 3 && width >= 1000;

  return (
    <TelaNeon larguraMaxima={vagas.length === 3 ? 1140 : 1010}>
      <TituloNeon
        titulo="Quem vai jogar?"
        subtitulo={`${formato.titulo} · ${formato.regra}`}
        icone={CORACOES}
        proporcaoIcone={1.176}
        alturaIcone={60}
      />

      {!!erro && vagaAberta === null && <Text style={styles.mensagem}>{erro}</Text>}
      {!carregandoPerfil && !salaId && !possoEntrar && (
        <Text style={styles.mensagem}>
          {perfil ? 'Seu gênero não combina com essa formação. Volte e escolha outra.' : 'Faça login para jogar.'}
        </Text>
      )}

      <GradeNeon larguraMinima={compacto ? 290 : 340} espaco={20} maxColunas={compacto ? 3 : 2}>
        {vagas.map((vaga, i) => {
          const jogador = jogadores[i];
          const convite = convitePorVaga[i];
          const pendente = convite?.status === 'pending';
          const recusou = !jogador && !!convite && !pendente;
          return (
            <CartaoParticipante
              key={i}
              numero={i + 1}
              genero={vaga}
              jogador={jogador}
              carregando={!jogador && (carregandoPerfil || (!!salaId && !dados))}
              mostrarBotao={possoConvidar}
              podeAdicionar={possoConvidar && !ocupado}
              onAdicionar={() => {
                setErro('');
                // Quem recusou sai da vaga antes de chamar outra pessoa
                if (recusou && souCriador) cancelar(convite!.user_id);
                setVagaAberta(i);
              }}
              aguardando={!jogador && pendente ? convite!.nickname : null}
              onCancelar={souCriador && pendente ? () => cancelar(convite!.user_id) : undefined}
              aviso={recusou ? `${convite!.nickname} recusou o convite.` : null}
              compacto={compacto}
              criador={!!jogador && (dados ? jogador.id === dados.sala.criador_id : jogador.id === perfil?.id)}
              rodape={localizacao.controle(jogador, i)}
            />
          );
        })}
      </GradeNeon>

      {tipo === 'casais' && souCriador && completa && !dados?.sala.iniciada_em && (
        <BotaoPrincipalNeon
          titulo="Trocar casais"
          iconeEsquerda="⇄"
          variante="secundario"
          tamanho="sm"
          onPress={localizacao.trocarCasais}
          desabilitado={localizacao.salvando}
          style={styles.trocar}
        />
      )}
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
      {!!dados && !souCriador && <Text style={styles.aguardando}>Aguardando quem criou a sala começar...</Text>}

      <ConvidarAmigoModal
        visivel={vagaAberta !== null}
        amigos={disponiveis}
        online={online}
        ocupado={ocupado}
        erro={vagaAberta !== null ? erro : ''}
        onConvidar={convidar}
        onFechar={() => setVagaAberta(null)}
      />
    </TelaNeon>
  );
}

const styles = StyleSheet.create({
  mensagem: { color: '#FFB800', textAlign: 'center', marginBottom: 18, fontSize: 15 },
  continuar: { alignSelf: 'center', minWidth: 170, marginTop: 40 },
  trocar: { alignSelf: 'center', marginTop: 28 },
  aguardando: { color: '#B9A9B1', textAlign: 'center', marginTop: 32, fontSize: 15 },
});
