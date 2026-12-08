import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, useWindowDimensions } from 'react-native';
import { FundoHome } from '../home/FundoHome';

export const LOGO_GREENCODE = require('../../../assets/icones/home/app/logo-greencode.png');
const PROPORCAO_LOGO = 1.058; // largura / altura da imagem

interface Props {
  /** Tempo com a logo na tela (ms), sem contar a entrada */
  duracao?: number;
  /** Chamado quando a logo terminou e a splash do jogo pode aparecer */
  onTerminar: () => void;
  /** Chamado no primeiro quadro (para esconder a splash nativa) */
  onMontar?: () => void;
}

/**
 * Abertura com a logo GreenCode sobre o fundo da home.
 * No celular ela continua exatamente a splash nativa (mesma logo e mesma cor de fundo),
 * então a troca não aparece; na web a logo entra com fade.
 */
export function MarcaGreenCode({ duracao = 1400, onTerminar, onMontar }: Props) {
  const { width } = useWindowDimensions();
  const web = Platform.OS === 'web';
  const entrada = useRef(new Animated.Value(web ? 0 : 1)).current;
  const brilho = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let ativo = true;
    Animated.parallel([
      Animated.timing(entrada, { toValue: 1, duration: web ? 600 : 0, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(brilho, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]).start();
    const timer = setTimeout(() => ativo && onTerminar(), duracao + (web ? 600 : 0));
    return () => { ativo = false; clearTimeout(timer); };
  }, []);

  const largura = Math.min(width * 0.62, 300);
  const escala = Animated.add(
    entrada.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }),
    brilho.interpolate({ inputRange: [0, 1], outputRange: [0, 0.03] }),
  );

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.tela]} onLayout={onMontar}>
      <FundoHome />
      <Animated.View style={[styles.centro, { opacity: entrada, transform: [{ scale: escala }] }]}>
        <Image
          source={LOGO_GREENCODE}
          style={{ width: largura, height: largura / PROPORCAO_LOGO }}
          resizeMode="contain"
          accessibilityLabel="GreenCode"
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tela: { backgroundColor: '#090608' },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
