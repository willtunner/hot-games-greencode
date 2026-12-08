import React, { useRef, useState } from 'react';
import {
  Pressable, View, Text, Image, StyleSheet, Platform,
  type ImageSourcePropType, type GestureResponderEvent,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * Botão da tela inicial com 3 visuais (iguais à referência):
 *  - normal  → igual ao "Meu Perfil": vidro escuro translúcido, borda fina clara
 *  - destaque → igual ao "Casais": fundo escuro, borda rosa brilhante com glow
 *  - ativo   → igual ao "Casal": gradiente rosa choque → vermelho/magenta com glow
 *
 * Quando cada um aparece:
 *  - Web:     mouse por cima = destaque | clicando = ativo
 *  - Celular: tocando = ativo | segurando (long press) = destaque
 */
type Visual = 'normal' | 'destaque' | 'ativo';

const WEB = Platform.OS === 'web';
const TEMPO_SEGURAR = 350; // ms até contar como "segurar" no celular
const ICONE_ALTURA = 40;

// Cores do gradiente do estado ativo (precisa de pelo menos 2 cores)
const GRADIENTE_ATIVO = ['#FF0055', '#E11D48', '#C80E4B'] as const;
// Reflexo de vidro no topo do botão (normal e destaque)
const REFLEXO_VIDRO = ['rgba(255,255,255,0.07)', 'rgba(255,255,255,0)'] as const;

interface Props {
  titulo: string;
  icone: ImageSourcePropType;
  /** Proporção largura/altura do ícone (as imagens não são todas quadradas) */
  proporcaoIcone?: number;
  onPress: () => void;
  /** Ponto verde à direita (ex.: "Meu Perfil" logado) */
  online?: boolean;
  /** Número laranja no canto (pedidos esperando resposta) */
  contador?: number;
}

export function BotaoHome({ titulo, icone, proporcaoIcone = 1, onPress, online, contador }: Props) {
  const [mouseEmCima, setMouseEmCima] = useState(false); // web
  const [pressionado, setPressionado] = useState(false); // web e celular
  const [segurando, setSegurando] = useState(false); // celular
  const segurou = useRef(false);

  // Qual visual mostrar agora
  const visual: Visual = WEB
    ? pressionado ? 'ativo' : mouseEmCima ? 'destaque' : 'normal'
    : segurando ? 'destaque' : pressionado ? 'ativo' : 'normal';

  const aoPressionar = () => {
    segurou.current = false;
    setPressionado(true);
  };
  const aoSoltar = () => {
    setPressionado(false);
    setSegurando(false);
  };
  // Celular: segurar mostra o destaque e não abre a tela (só um toque abre)
  const aoSegurar = (_e: GestureResponderEvent) => {
    segurou.current = true;
    setSegurando(true);
  };
  const aoTocar = () => {
    if (segurou.current) return;
    onPress();
  };

  return (
    <View style={styles.envoltorio}>
      <Pressable
        onPress={aoTocar}
        onPressIn={aoPressionar}
        onPressOut={aoSoltar}
        onLongPress={WEB ? undefined : aoSegurar}
        delayLongPress={TEMPO_SEGURAR}
        onHoverIn={() => setMouseEmCima(true)}
        onHoverOut={() => setMouseEmCima(false)}
        accessibilityRole="button"
        accessibilityLabel={contador ? `${titulo}, ${contador} pendente(s)` : titulo}
        style={[styles.botao, ESTILO[visual], WEB && styles.cursor]}
      >
        {/* Fundo: gradiente vibrante (ativo) ou reflexo de vidro (normal/destaque) */}
        {visual === 'ativo' ? (
          <LinearGradient
            colors={GRADIENTE_ATIVO}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.fundo}
            pointerEvents="none"
          />
        ) : (
          <LinearGradient
            colors={REFLEXO_VIDRO}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={styles.fundo}
            pointerEvents="none"
          />
        )}

        {/* Ícone fixo no canto esquerdo */}
        <View style={styles.iconeCaixa} pointerEvents="none">
          <Image source={icone} style={{ width: ICONE_ALTURA * proporcaoIcone, height: ICONE_ALTURA }} resizeMode="contain" />
        </View>

        {/* Texto centralizado no botão inteiro */}
        <Text style={styles.texto} numberOfLines={1} pointerEvents="none">{titulo}</Text>

        {/* Ponto verde de online */}
        {online && <View style={styles.pontoOnline} pointerEvents="none" />}
      </Pressable>

      {/* Contador de pendências */}
      {!!contador && contador > 0 && (
        <View style={styles.contador} pointerEvents="none">
          <Text style={styles.contadorTexto}>{contador}</Text>
        </View>
      )}
    </View>
  );
}

// Visual de cada estado
const ESTILO = StyleSheet.create({
  normal: {
    backgroundColor: 'rgba(28, 22, 26, 0.78)',
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  destaque: {
    backgroundColor: 'rgba(30, 14, 22, 0.9)',
    borderColor: '#FF2E79',
    boxShadow: '0 0 18px 1px rgba(255, 46, 121, 0.55), inset 0 0 14px rgba(255, 46, 121, 0.18)',
  },
  ativo: {
    backgroundColor: '#E11D48',
    borderColor: 'rgba(255, 170, 200, 0.75)',
    boxShadow: '0 0 24px 2px rgba(255, 0, 85, 0.55)',
  },
});

const styles = StyleSheet.create({
  envoltorio: { width: '100%', position: 'relative' },
  botao: {
    height: 54,
    borderRadius: 15,
    borderWidth: 1.5,
    justifyContent: 'center',
    overflow: 'visible',
  },
  cursor: { cursor: 'pointer' } as any,
  fundo: { ...StyleSheet.absoluteFillObject, borderRadius: 14 },
  // Caixa do ícone: 12px da borda esquerda, ícones de larguras diferentes ficam centralizados nela
  iconeCaixa: { position: 'absolute', left: 12, top: 0, bottom: 0, width: 52, alignItems: 'center', justifyContent: 'center' },
  texto: { color: '#fff', fontSize: 17, fontWeight: '600', letterSpacing: 0.2, textAlign: 'center', paddingHorizontal: 70 },
  pontoOnline: {
    position: 'absolute', right: 18, width: 11, height: 11, borderRadius: 6,
    backgroundColor: '#10B981', boxShadow: '0 0 8px 2px rgba(16, 185, 129, 0.7)',
  },
  contador: {
    position: 'absolute', top: -8, left: -8, minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6,
    backgroundColor: '#FFB800', alignItems: 'center', justifyContent: 'center', zIndex: 10, elevation: 10,
    boxShadow: '0 0 10px rgba(255, 184, 0, 0.6)',
  },
  contadorTexto: { color: '#1a0f00', fontWeight: 'bold', fontSize: 13 },
});
