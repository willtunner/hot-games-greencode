import React, { useRef, useState } from 'react';
import {
  Pressable, View, Text, Image, StyleSheet, Platform, ActivityIndicator,
  type ImageSourcePropType, type StyleProp, type ViewStyle, type TextStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { CORES, BRILHO } from '../../constants/tema';

/**
 * Botão no padrão da tela inicial, para usar em qualquer tela.
 *
 * Variantes:
 *  - 'padrao'   → vidro escuro (como "Meu Perfil"); mouse/segurar = borda rosa com brilho; clique/toque = gradiente rosa
 *  - 'primario' → já começa no gradiente rosa (ação principal); mouse/segurar = brilho mais forte; clique = gradiente mais escuro
 *  - 'perigo'   → vermelho (excluir, sair); mesma lógica do primário
 *  - 'sucesso'  → verde (ex.: "Acesso liberado"); continua sólido mesmo desabilitado
 *
 * Web: mouse por cima = destaque | clicando = ativo
 * Celular: tocando = ativo | segurando = destaque (segurar não dispara o botão)
 */
type Variante = 'padrao' | 'primario' | 'perigo' | 'sucesso';
type Visual = 'normal' | 'destaque' | 'ativo';

const WEB = Platform.OS === 'web';
const TEMPO_SEGURAR = 350;

const GRADIENTES = {
  primario: CORES.gradienteAtivo,
  primarioEscuro: ['#D6004A', '#BE123C', '#9F0C3D'] as const,
  perigo: ['#BE123C', '#9F1239', '#7F1D1D'] as const,
  perigoEscuro: ['#9F1239', '#7F1D1D', '#5B1414'] as const,
  sucesso: ['#10B981', '#059669', '#047857'] as const,
  vidro: ['rgba(255,255,255,0.07)', 'rgba(255,255,255,0)'] as const,
};

interface Props {
  titulo?: string;
  onPress?: () => void;
  variante?: Variante;
  /** Ícone à esquerda: imagem ou emoji */
  icone?: ImageSourcePropType | string;
  desabilitado?: boolean;
  carregando?: boolean;
  /** Ocupa a largura toda (padrão) ou só o necessário */
  larguraTotal?: boolean;
  /** Botão mais baixo (44px) para listas e cards */
  compacto?: boolean;
  style?: StyleProp<ViewStyle>;
  textoStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  children?: React.ReactNode;
}

export function BotaoNeon({
  titulo, onPress, variante = 'padrao', icone, desabilitado, carregando,
  larguraTotal = true, compacto, style, textoStyle, accessibilityLabel, children,
}: Props) {
  const [mouseEmCima, setMouseEmCima] = useState(false);
  const [pressionado, setPressionado] = useState(false);
  const [segurando, setSegurando] = useState(false);
  const segurou = useRef(false);
  const bloqueado = desabilitado || carregando;

  const visual: Visual = bloqueado
    ? 'normal'
    : WEB
      ? pressionado ? 'ativo' : mouseEmCima ? 'destaque' : 'normal'
      : segurando ? 'destaque' : pressionado ? 'ativo' : 'normal';

  // Qual gradiente pintar no fundo
  const gradiente =
    variante === 'padrao'
      ? visual === 'ativo' ? GRADIENTES.primario : GRADIENTES.vidro
      : variante === 'primario'
        ? visual === 'ativo' ? GRADIENTES.primarioEscuro : GRADIENTES.primario
        : variante === 'sucesso'
          ? GRADIENTES.sucesso
          : visual === 'ativo' ? GRADIENTES.perigoEscuro : GRADIENTES.perigo;

  const aoTocar = () => {
    if (segurou.current || bloqueado) return;
    onPress?.();
  };

  return (
    <Pressable
      onPress={aoTocar}
      onPressIn={() => { segurou.current = false; setPressionado(true); }}
      onPressOut={() => { setPressionado(false); setSegurando(false); }}
      onLongPress={WEB ? undefined : () => { segurou.current = true; setSegurando(true); }}
      delayLongPress={TEMPO_SEGURAR}
      onHoverIn={() => setMouseEmCima(true)}
      onHoverOut={() => setMouseEmCima(false)}
      disabled={bloqueado}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!bloqueado, busy: !!carregando }}
      accessibilityLabel={accessibilityLabel ?? titulo}
      style={[
        styles.botao,
        compacto && styles.compacto,
        !larguraTotal && styles.ajustado,
        ESTILOS[variante][visual],
        WEB && !bloqueado && styles.cursor,
        bloqueado && variante !== 'sucesso' && styles.bloqueado,
        style,
      ]}
    >
      <LinearGradient
        colors={gradiente}
        start={{ x: 0, y: 0 }}
        end={variante === 'padrao' && visual !== 'ativo' ? { x: 0, y: 1 } : { x: 1, y: 1 }}
        style={styles.fundo}
        pointerEvents="none"
      />

      <View style={styles.conteudo} pointerEvents="none">
        {carregando ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            {typeof icone === 'string' ? (
              <Text style={styles.emoji}>{icone}</Text>
            ) : icone ? (
              <Image source={icone} style={styles.icone} resizeMode="contain" />
            ) : null}
            {!!titulo && <Text style={[styles.texto, compacto && styles.textoCompacto, textoStyle]} numberOfLines={2}>{titulo}</Text>}
            {children}
          </>
        )}
      </View>
    </Pressable>
  );
}

// Visual de cada variante em cada estado
const ESTILOS = {
  padrao: StyleSheet.create({
    normal: { backgroundColor: CORES.vidro, borderColor: CORES.bordaVidro },
    destaque: { backgroundColor: 'rgba(30, 14, 22, 0.9)', borderColor: CORES.rosaBorda, boxShadow: BRILHO.borda },
    ativo: { backgroundColor: '#E11D48', borderColor: CORES.bordaAtiva, boxShadow: BRILHO.rosaForte },
  }),
  primario: StyleSheet.create({
    normal: { backgroundColor: '#E11D48', borderColor: CORES.bordaAtiva, boxShadow: BRILHO.rosa },
    destaque: { backgroundColor: '#E11D48', borderColor: '#FFD1E0', boxShadow: BRILHO.rosaForte },
    ativo: { backgroundColor: '#BE123C', borderColor: CORES.bordaAtiva, boxShadow: BRILHO.rosa },
  }),
  sucesso: StyleSheet.create({
    normal: { backgroundColor: '#059669', borderColor: 'rgba(167, 243, 208, 0.6)', boxShadow: '0 0 18px rgba(16, 185, 129, 0.5)' },
    destaque: { backgroundColor: '#059669', borderColor: '#A7F3D0', boxShadow: '0 0 24px rgba(16, 185, 129, 0.6)' },
    ativo: { backgroundColor: '#047857', borderColor: 'rgba(167, 243, 208, 0.6)' },
  }),
  perigo: StyleSheet.create({
    normal: { backgroundColor: CORES.perigo, borderColor: 'rgba(255, 160, 170, 0.45)' },
    destaque: { backgroundColor: CORES.perigo, borderColor: '#FF8A9A', boxShadow: '0 0 18px rgba(225, 29, 72, 0.55)' },
    ativo: { backgroundColor: '#9F1239', borderColor: 'rgba(255, 160, 170, 0.45)' },
  }),
};

const styles = StyleSheet.create({
  botao: {
    minHeight: 52,
    borderRadius: 15,
    borderWidth: 1.5,
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    alignSelf: 'stretch',
  },
  compacto: { minHeight: 44, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 14 },
  ajustado: { alignSelf: 'auto' },
  cursor: { cursor: 'pointer' } as any,
  bloqueado: { opacity: 0.5 },
  fundo: { ...StyleSheet.absoluteFillObject, borderRadius: 13 },
  conteudo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  icone: { width: 26, height: 26 },
  emoji: { fontSize: 20 },
  texto: { color: '#fff', fontSize: 17, fontWeight: '600', letterSpacing: 0.2, textAlign: 'center' },
  textoCompacto: { fontSize: 15 },
});
