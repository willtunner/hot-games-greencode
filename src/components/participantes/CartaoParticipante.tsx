import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { AMARELO_NEON, AvatarNeon, CampoNeon, CartaoNeon, OpcoesPilula, ROSA_NEON } from '../neon';
import { VagaParticipante } from './VagaParticipante';

export const OPCOES_ORIENTACAO = [
  { label: 'Hetero', valor: 'hetero' },
  { label: 'Bi', valor: 'bi' },
  { label: 'Homo', valor: 'homo' },
  { label: 'Pan', valor: 'pan' },
  { label: 'Trans', valor: 'trans' },
];

export interface DadosParticipante {
  nickname?: string;
  idade?: number | string | null;
  genero?: string | null;
  orientacao?: string | null;
  avatar_url?: string | null;
}

interface Props {
  numero: number;
  /** Gênero da vaga; 'livre' quando qualquer pessoa pode entrar */
  genero: 'homem' | 'mulher' | 'livre';
  /** Dados de quem está na vaga; sem dados mostra a vaga livre (ou carregando) */
  jogador: DadosParticipante | null;
  carregando?: boolean;
  /** Vaga livre: abre o convite */
  onAdicionar?: () => void;
  podeAdicionar?: boolean;
  aguardando?: string | null;
  onCancelar?: () => void;
  /** false: vaga só para ver (sem botão de adicionar) */
  mostrarBotao?: boolean;
  aviso?: string | null;
  /** Versão menor, para caber 3 cartões lado a lado */
  compacto?: boolean;
  /** Quem criou a partida: cartão amarelo com o selo "Criador da partida" */
  criador?: boolean;
  /** Conteúdo extra no fim do cartão (ex.: localização: Local / À Distância) */
  rodape?: React.ReactNode;
}

// Símbolos ♂/♀ em forma de texto (o ︎ evita virar emoji colorido no celular)
const SIMBOLO = { homem: '♂︎', mulher: '♀︎' };

/** Cartão de participante no visual neon: dados do jogador ou a vaga para convidar alguém. */
export function CartaoParticipante({
  numero, genero, jogador, carregando, onAdicionar, podeAdicionar, aguardando, onCancelar, mostrarBotao, aviso, compacto, criador, rodape,
}: Props) {
  const c = compacto;
  const rotuloGenero = genero === 'homem' ? 'Homem' : genero === 'mulher' ? 'Mulher' : 'Livre';

  if (jogador) {
    return (
      <CartaoNeon dourado={criador} style={[styles.cheio, c && styles.cartaoCompacto]}>
        {criador && (
          <View style={styles.selo} accessibilityLabel="Criador da partida">
            <Text style={styles.seloTexto}>👑 Criador da partida</Text>
          </View>
        )}
        <View style={[styles.cabecalho, c && styles.cabecalhoCompacto]}>
          <Text style={[styles.tituloRosa, criador && { color: AMARELO_NEON }, c && { fontSize: 17 }]} numberOfLines={1}>
            Participante {numero} ({jogador.genero?.toLowerCase() === 'mulher' ? 'Mulher' : jogador.genero ? 'Homem' : rotuloGenero})
          </Text>
          <AvatarNeon uri={jogador.avatar_url} genero={jogador.genero} tamanho={c ? 40 : 46} corAnel={criador ? AMARELO_NEON : undefined} />
        </View>

        <CampoNeon rotulo="Nickname" placeholder="Nickname" value={jogador.nickname || ''} editable={false} style={c && styles.campoCompacto} estiloCaixa={c && styles.caixaCompacta} />
        <View style={[styles.linha, c && { gap: 12 }]}>
          <CampoNeon rotulo="Idade" value={jogador.idade != null ? String(jogador.idade) : ''} editable={false} estiloCaixa={[styles.metade, c && styles.caixaCompacta]} style={c && styles.campoCompacto} />
          <CampoNeon
            rotulo="Sexo / Gênero"
            value={jogador.genero?.toLowerCase() === 'homem' ? 'Homem' : 'Mulher'}
            editable={false}
            estiloCaixa={[styles.metade, c && styles.caixaCompacta]}
            style={c && styles.campoCompacto}
          />
        </View>

        <Text style={styles.rotuloOrientacao}>Orientação Sexual</Text>
        <OpcoesPilula opcoes={OPCOES_ORIENTACAO} valor={jogador.orientacao?.toLowerCase() || ''} somenteLeitura compacto={c} />
        {rodape}
      </CartaoNeon>
    );
  }

  return (
    <CartaoNeon destaque={!carregando} style={[styles.cheio, c && styles.cartaoCompacto]}>
      <View style={[styles.cabecalho, c && styles.cabecalhoCompacto]}>
        <View style={styles.tituloLinha}>
          {genero !== 'livre' && <Text style={[styles.simbolo, c && { fontSize: 22 }]}>{SIMBOLO[genero]}</Text>}
          <Text style={[styles.tituloBranco, c && { fontSize: 18 }]} numberOfLines={1}>
            Participante {numero} <Text style={styles.rosa}>({rotuloGenero})</Text>
          </Text>
        </View>
      </View>

      {carregando ? (
        <View style={styles.carregando}>
          <ActivityIndicator size="large" color={ROSA_NEON} />
        </View>
      ) : (
        <VagaParticipante
          genero={genero}
          onAdicionar={() => onAdicionar?.()}
          desabilitado={!podeAdicionar}
          aguardando={aguardando}
          onCancelar={onCancelar}
          mostrarBotao={mostrarBotao}
          aviso={aviso}
          compacto={c}
        />
      )}
    </CartaoNeon>
  );
}

const styles = StyleSheet.create({
  cheio: { flexGrow: 1, width: '100%', minWidth: 0 },
  cartaoCompacto: { padding: 18 },
  cabecalhoCompacto: { marginBottom: 14, minHeight: 40 },
  campoCompacto: { height: 40, fontSize: 15 },
  caixaCompacta: { marginBottom: 12 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 18, minHeight: 46 },
  tituloRosa: { flexShrink: 1, color: ROSA_NEON, fontSize: 19, fontWeight: 'bold' },
  tituloLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  simbolo: {
    color: ROSA_NEON, fontSize: 26, fontWeight: 'bold',
    textShadowColor: 'rgba(255, 46, 121, 0.7)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8,
  },
  tituloBranco: { flexShrink: 1, color: '#fff', fontSize: 22, fontWeight: 'bold' },
  rosa: { color: ROSA_NEON },
  selo: {
    position: 'absolute', top: -13, right: 18, zIndex: 2,
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, height: 24, borderRadius: 12,
    backgroundColor: 'rgba(38, 30, 8, 0.96)', borderWidth: 1, borderColor: AMARELO_NEON,
    boxShadow: '0 0 10px rgba(250, 204, 21, 0.45)',
  },
  seloTexto: { color: '#FACC15', fontSize: 12, fontWeight: 'bold' },
  linha: { flexDirection: 'row', gap: 16 },
  metade: { flex: 1 },
  rotuloOrientacao: { color: '#fff', fontSize: 14.5, fontWeight: '600', marginTop: 2, marginBottom: 10 },
  carregando: { minHeight: 200, alignItems: 'center', justifyContent: 'center' },
});
