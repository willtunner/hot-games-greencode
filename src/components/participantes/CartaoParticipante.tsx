import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { AvatarNeon, CampoNeon, CartaoNeon, OpcoesPilula, ROSA_NEON } from '../neon';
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
  genero: 'homem' | 'mulher';
  /** Dados de quem está na vaga; sem dados mostra a vaga livre (ou carregando) */
  jogador: DadosParticipante | null;
  carregando?: boolean;
  /** Vaga livre: abre o convite */
  onAdicionar?: () => void;
  podeAdicionar?: boolean;
  aguardando?: string | null;
  onCancelar?: () => void;
}

// Símbolos ♂/♀ em forma de texto (o ︎ evita virar emoji colorido no celular)
const SIMBOLO = { homem: '♂︎', mulher: '♀︎' };

/** Cartão de participante no visual neon: dados do jogador ou a vaga para convidar alguém. */
export function CartaoParticipante({
  numero, genero, jogador, carregando, onAdicionar, podeAdicionar, aguardando, onCancelar,
}: Props) {
  const rotuloGenero = genero === 'homem' ? 'Homem' : 'Mulher';

  if (jogador) {
    return (
      <CartaoNeon style={styles.cheio}>
        <View style={styles.cabecalho}>
          <Text style={styles.tituloRosa} numberOfLines={1}>Participante {numero} ({rotuloGenero})</Text>
          <AvatarNeon uri={jogador.avatar_url} genero={jogador.genero} tamanho={46} />
        </View>

        <CampoNeon rotulo="Nickname" placeholder="Nickname" value={jogador.nickname || ''} editable={false} />
        <View style={styles.linha}>
          <CampoNeon rotulo="Idade" value={jogador.idade != null ? String(jogador.idade) : ''} editable={false} estiloCaixa={styles.metade} />
          <CampoNeon
            rotulo="Sexo / Gênero"
            value={jogador.genero?.toLowerCase() === 'homem' ? 'Homem' : 'Mulher'}
            editable={false}
            estiloCaixa={styles.metade}
          />
        </View>

        <Text style={styles.rotuloOrientacao}>Orientação Sexual</Text>
        <OpcoesPilula opcoes={OPCOES_ORIENTACAO} valor={jogador.orientacao?.toLowerCase() || ''} somenteLeitura />
      </CartaoNeon>
    );
  }

  return (
    <CartaoNeon destaque={!carregando} style={styles.cheio}>
      <View style={styles.cabecalho}>
        <View style={styles.tituloLinha}>
          <Text style={styles.simbolo}>{SIMBOLO[genero]}</Text>
          <Text style={styles.tituloBranco} numberOfLines={1}>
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
        />
      )}
    </CartaoNeon>
  );
}

const styles = StyleSheet.create({
  cheio: { flexGrow: 1 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 18, minHeight: 46 },
  tituloRosa: { flexShrink: 1, color: ROSA_NEON, fontSize: 19, fontWeight: 'bold' },
  tituloLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  simbolo: {
    color: ROSA_NEON, fontSize: 26, fontWeight: 'bold',
    textShadowColor: 'rgba(255, 46, 121, 0.7)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8,
  },
  tituloBranco: { flexShrink: 1, color: '#fff', fontSize: 22, fontWeight: 'bold' },
  rosa: { color: ROSA_NEON },
  linha: { flexDirection: 'row', gap: 16 },
  metade: { flex: 1 },
  rotuloOrientacao: { color: '#fff', fontSize: 14.5, fontWeight: '600', marginTop: 2, marginBottom: 10 },
  carregando: { minHeight: 200, alignItems: 'center', justifyContent: 'center' },
});
