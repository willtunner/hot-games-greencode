import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface Props {
  /** Progresso alvo, de 0 a 1. A barra anda até ele suavemente. */
  progresso: number;
  /** Tempo da animação até o novo alvo (ms) */
  duracao?: number;
  altura?: number;
  style?: StyleProp<ViewStyle>;
}

const BORDA = 3; // espaço entre a borda do trilho e o preenchimento

/** Barra de progresso neon (trilho escuro, preenchimento rosa com brilho e faísca na ponta). */
export function NeonProgressBar({ progresso, duracao = 700, altura = 16, style }: Props) {
  const valor = useRef(new Animated.Value(0)).current;
  const [largura, setLargura] = useState(0);

  useEffect(() => {
    const animacao = Animated.timing(valor, {
      toValue: Math.max(0, Math.min(1, progresso)),
      duration: duracao,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false, // anima a largura
    });
    animacao.start();
    return () => animacao.stop();
  }, [progresso, duracao]);

  const interna = Math.max(0, largura - BORDA * 2);
  const alturaInterna = altura - BORDA * 2;
  const larguraPreenchida = valor.interpolate({ inputRange: [0, 1], outputRange: [0, interna] });
  const pontaX = valor.interpolate({ inputRange: [0, 1], outputRange: [BORDA - 9, BORDA + interna - 9] });
  const visivel = valor.interpolate({ inputRange: [0, 0.02, 1], outputRange: [0, 1, 1] });

  return (
    <View
      style={[styles.trilho, { height: altura }, style]}
      onLayout={(e) => setLargura(e.nativeEvent.layout.width)}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progresso * 100) }}
    >
      <Animated.View
        style={[
          styles.preenchimento,
          { left: BORDA, top: BORDA - 1, height: alturaInterna, borderRadius: alturaInterna / 2, width: larguraPreenchida, opacity: visivel },
        ]}
      >
        <LinearGradient
          colors={['#C2185B', '#FF1E7A', '#FF4D94']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[StyleSheet.absoluteFill, { borderRadius: alturaInterna / 2 }]}
        />
        {/* Reflexo claro em cima do preenchimento */}
        <View style={[styles.reflexo, { borderRadius: alturaInterna / 2 }]} />
      </Animated.View>

      {/* Faísca na ponta */}
      <Animated.View pointerEvents="none" style={[styles.ponta, { top: altura / 2 - 10 - BORDA / 2, transform: [{ translateX: pontaX }], opacity: visivel }]}>
        <Animated.Text style={styles.faisca}>✦</Animated.Text>
        <View style={[styles.brilhinho, { top: -8, left: 14 }]} />
        <View style={[styles.brilhinho, { top: 20, left: 22, width: 3, height: 3 }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  trilho: {
    width: '100%',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#3A3238',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    overflow: 'visible',
  },
  preenchimento: {
    position: 'absolute',
    overflow: 'hidden',
    boxShadow: '0 0 12px 1px rgba(255, 30, 122, 0.6)',
  },
  reflexo: {
    position: 'absolute', left: 4, right: 4, top: 1, height: '35%',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  ponta: { position: 'absolute', left: 0, width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  faisca: {
    color: '#FFF0F6', fontSize: 15,
    textShadowColor: 'rgba(255, 77, 148, 1)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8,
  },
  brilhinho: { position: 'absolute', width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(255, 140, 185, 0.9)' },
});
