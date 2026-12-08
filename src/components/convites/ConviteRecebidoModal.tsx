import React from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Perfil } from '../../services/ProfileService';
import { avatarPadrao, BotaoPrincipalNeon, CURSOR_WEB, ROSA_NEON, SOMBRA_TITULO } from '../neon';

interface Props {
  visivel: boolean;
  remetente: Perfil | null;
  /** Complemento do título (ex.: " de Trio") */
  complemento?: string;
  mensagem?: string;
  ocupado?: boolean;
  onAceitar: () => void;
  onRejeitar: () => void;
  onFechar: () => void;
}

const capitalizar = (t?: string | null) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '-');

// Símbolos em texto (o ︎ evita virar emoji colorido no celular)
const SIMBOLO_GENERO = (g?: string | null) => (g?.toLowerCase() === 'mulher' ? '♀︎' : '♂︎');

/** Janela "Fulano está convidando você para uma partida" no visual neon. */
export function ConviteRecebidoModal({
  visivel, remetente, complemento = '', mensagem, ocupado, onAceitar, onRejeitar, onFechar,
}: Props) {
  const estreito = useWindowDimensions().width < 400;
  const foto = estreito ? 150 : 172;
  const nome = remetente?.nome || remetente?.nickname || 'Um amigo';

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={onFechar}>
      <View style={styles.fundo}>
        <View style={[styles.caixa, estreito && styles.caixaEstreita]}>
          <Pressable onPress={onFechar} hitSlop={10} style={[styles.xis, CURSOR_WEB]} accessibilityRole="button" accessibilityLabel="Fechar">
            {({ hovered }: any) => <Text style={[styles.xisTexto, hovered && { color: ROSA_NEON }]}>✕</Text>}
          </Pressable>

          {/* Foto com anel duplo e brilhos */}
          <View style={[styles.fotoArea, { width: foto + 56, height: foto + 24 }]}>
            <Text style={[styles.brilho, { top: 6, left: 10, fontSize: 16 }]}>✦</Text>
            <Text style={[styles.brilho, { top: 30, right: 14, fontSize: 10 }]}>✦</Text>
            <Text style={[styles.brilho, { bottom: 12, right: 4, fontSize: 20 }]}>✦</Text>
            <Text style={[styles.brilho, { bottom: 30, left: 2, fontSize: 9 }]}>✦</Text>
            <View style={[styles.anelFora, { width: foto + 16, height: foto + 16, borderRadius: (foto + 16) / 2 }]}>
              <Image
                source={{ uri: remetente?.avatar_url || avatarPadrao(remetente?.genero) }}
                style={[styles.foto, { width: foto, height: foto, borderRadius: foto / 2 }]}
              />
            </View>
          </View>

          <Text style={[styles.titulo, estreito && { fontSize: 24 }]}>
            {nome} está convidando você para uma partida{complemento}
          </Text>

          <LinearGradient
            colors={['rgba(255, 46, 121, 0)', 'rgba(255, 46, 121, 0.9)', 'rgba(255, 46, 121, 0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.divisor}
          />

          <View style={styles.infos}>
            <Info icone={<IconeCracha />} rotulo="Nickname" valor={remetente?.nickname || '-'} />
            <Info icone={<Text style={styles.simbolo}>{SIMBOLO_GENERO(remetente?.genero)}</Text>} rotulo="Sexo / Gênero" valor={capitalizar(remetente?.genero)} />
            <Info icone={<Text style={styles.simbolo}>♡</Text>} rotulo="Orientação sexual" valor={capitalizar(remetente?.orientacao)} />
          </View>

          {!!mensagem && (
            <Pressable onPress={onFechar}>
              <Text style={styles.erro}>{mensagem} (toque para fechar)</Text>
            </Pressable>
          )}

          <View style={styles.botoes}>
            <BotaoPrincipalNeon
              titulo="Aceitar"
              variante="sucesso"
              tamanho="lg"
              iconeEsquerda="✓"
              iconeCirculado
              desabilitado={ocupado}
              onPress={onAceitar}
              style={styles.botao}
            />
            <BotaoPrincipalNeon
              titulo="Rejeitar"
              tamanho="lg"
              desabilitado={ocupado}
              onPress={onRejeitar}
              style={styles.botao}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Info({ icone, rotulo, valor }: { icone: React.ReactNode; rotulo: string; valor: string }) {
  return (
    <View style={styles.info}>
      <View style={styles.infoIcone}>{icone}</View>
      <Text style={styles.infoTexto} numberOfLines={1}>
        <Text style={styles.infoRotulo}>{rotulo}: </Text>
        {valor}
      </Text>
    </View>
  );
}

// Crachá pequeno desenhado (ícone do nickname)
function IconeCracha() {
  return (
    <View style={styles.cracha}>
      <Text style={styles.crachaTexto}>Aa</Text>
    </View>
  );
}

const ROSA_CLARO = '#F29BB8';

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(5, 3, 4, 0.75)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  caixa: {
    width: '100%', maxWidth: 470, alignItems: 'center',
    backgroundColor: 'rgba(26, 19, 23, 0.96)',
    borderRadius: 26, borderWidth: 1.5, borderColor: 'rgba(255, 46, 121, 0.85)',
    boxShadow: '0 0 34px 4px rgba(255, 46, 121, 0.35)',
    paddingHorizontal: 28, paddingTop: 26, paddingBottom: 28,
  },
  caixaEstreita: { paddingHorizontal: 20 },
  xis: { position: 'absolute', top: 18, right: 20, zIndex: 2, padding: 4 },
  xisTexto: { color: '#B9A9B1', fontSize: 24 },
  fotoArea: { alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  anelFora: {
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: 'rgba(255, 46, 121, 0.55)',
    boxShadow: '0 0 26px 3px rgba(255, 46, 121, 0.45)',
  },
  foto: { borderWidth: 3, borderColor: ROSA_NEON, backgroundColor: '#1A1317' },
  brilho: {
    position: 'absolute', color: '#FFC2D6',
    textShadowColor: 'rgba(255, 46, 121, 0.9)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8,
  },
  titulo: {
    color: '#fff', fontSize: 28, fontWeight: 'bold', textAlign: 'center', lineHeight: 36,
    textShadowColor: SOMBRA_TITULO, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 14,
  },
  divisor: { width: '62%', height: 2, borderRadius: 1, marginTop: 16, marginBottom: 20 },
  infos: {
    width: '100%', gap: 12, paddingVertical: 16, paddingHorizontal: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  info: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  infoIcone: { width: 26, alignItems: 'center' },
  infoTexto: { flex: 1, color: '#fff', fontSize: 17 },
  infoRotulo: { color: ROSA_CLARO },
  simbolo: { color: ROSA_CLARO, fontSize: 20, fontWeight: 'bold' },
  cracha: {
    width: 24, height: 17, borderRadius: 4, borderWidth: 1.5, borderColor: ROSA_CLARO,
    alignItems: 'center', justifyContent: 'center',
  },
  crachaTexto: { color: ROSA_CLARO, fontSize: 8.5, fontWeight: 'bold' },
  erro: { color: '#FFB800', textAlign: 'center', marginTop: 14 },
  botoes: { flexDirection: 'row', gap: 16, marginTop: 22, width: '100%' },
  botao: { flex: 1 },
});
