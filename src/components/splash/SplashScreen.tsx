import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as NativeSplash from 'expo-splash-screen';
import Constants from 'expo-constants';
import { IMAGENS_HOME, ICONES_HOME } from '../home/imagensHome';
import { carregarRecursos, noMinimo, prepararDados } from '../../services/inicializacao';
import { NeonProgressBar } from './NeonProgressBar';

interface Props {
  /** Chamado depois do fade-out, quando a splash pode sair da tela */
  onTerminar: () => void;
}

// Versão do app (app.json → "version"), mostrada como "v1.0"
const versao = (() => {
  const v = Constants.expoConfig?.version;
  if (!v) return 'v2.0';
  return 'v' + v.replace(/\.0$/, '');
})();

/**
 * Splash do "Jogo de Casais": corações pulsando, título, barra neon e as etapas reais da abertura.
 * Fica por cima do app (no layout raiz) e some com fade; por isso o "voltar" nunca cai nela.
 */
export function SplashScreen({ onTerminar }: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [progresso, setProgresso] = useState(0);
  const [etapa, setEtapa] = useState('Carregando recursos...');
  const opacidade = useRef(new Animated.Value(1)).current;
  const pulso = useRef(new Animated.Value(0)).current;
  const escondeuNativa = useRef(false);

  // Corações e ícone de batimento pulsando
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, []);

  // Etapas reais da abertura (cada uma com tempo mínimo e tempo-limite)
  useEffect(() => {
    let ativo = true;
    const executar = async () => {
      const imagens = [IMAGENS_HOME.coracoes, IMAGENS_HOME.titulo, ...Object.values(ICONES_HOME).map((i: { fonte: any }) => i.fonte)];
      setProgresso(0.12);
      const userId = await noMinimo(carregarRecursos(imagens), 800);
      if (!ativo) return;
      setProgresso(0.4);

      setEtapa('Carregando partida...');
      await noMinimo(prepararDados(userId), 800);
      if (!ativo) return;
      setProgresso(0.85);

      setEtapa('Tudo pronto!');
      await new Promise((r) => setTimeout(r, 150));
      setProgresso(1);
      await new Promise((r) => setTimeout(r, 750)); // tempo da barra chegar ao fim
      if (!ativo) return;

      Animated.timing(opacidade, { toValue: 0, duration: 450, easing: Easing.out(Easing.quad), useNativeDriver: true })
        .start(() => ativo && onTerminar());
    };
    // Segurança extra: se algo travar, a splash sai sozinha em 12s
    const seguranca = setTimeout(() => {
      if (!ativo) return;
      ativo = false;
      onTerminar();
    }, 12000);
    executar().catch(() => ativo && onTerminar());
    return () => { ativo = false; clearTimeout(seguranca); };
  }, []);

  // Esconde a splash nativa assim que o primeiro quadro desta tela aparece
  const aoMontar = () => {
    if (escondeuNativa.current) return;
    escondeuNativa.current = true;
    NativeSplash.hideAsync().catch(() => {});
  };

  const base = Math.min(width, 420);
  const coracoes = Math.min(base * 0.62, height * 0.3);
  const larguraTitulo = base * 0.78;
  const escala = pulso.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] });
  const brilho = pulso.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.75] });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.tela, { opacity: opacidade }]} onLayout={aoMontar}>
      {/* Fundo: preto profundo com vinho no topo e embaixo */}
      <LinearGradient
        colors={['#240814', '#090507', '#090507', '#14050B']}
        locations={[0, 0.35, 0.7, 1]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(255, 42, 122, 0.14)', 'rgba(9, 5, 7, 0)']}
        start={{ x: 1, y: 0 }}
        end={{ x: 0.4, y: 0.45 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(255, 0, 85, 0.16)', 'rgba(9, 5, 7, 0)']}
        start={{ x: 0, y: 1 }}
        end={{ x: 0.55, y: 0.6 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.conteudo, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.centro}>
          {/* Corações com brilho pulsando */}
          <Animated.View style={{ transform: [{ scale: escala }], alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View
              style={[styles.halo, { width: coracoes * 0.7, height: coracoes * 0.7, borderRadius: coracoes, opacity: brilho }]}
            />
            <Image source={IMAGENS_HOME.coracoes} style={{ width: coracoes, height: coracoes }} resizeMode="contain" />
          </Animated.View>

          <Image
            source={IMAGENS_HOME.titulo}
            style={{ width: larguraTitulo, height: larguraTitulo / IMAGENS_HOME.proporcaoTitulo, marginTop: 4 }}
            resizeMode="contain"
            accessibilityRole="header"
            accessibilityLabel="Jogo de Casais"
          />

          <Text style={styles.subtitulo}>O jogo do seu relacionamento</Text>
          <Text style={styles.subtitulo}>Conectando corações</Text>

          <View style={[styles.barraCaixa, { width: Math.min(width - 72, 380) }]}>
            <NeonProgressBar progresso={progresso} />
          </View>

          <Text style={styles.etapa}>{etapa}</Text>
          <View style={styles.iniciando}>
            <Animated.View style={{ transform: [{ scale: escala }] }}>
              <IconePulso />
            </Animated.View>
            <Text style={styles.iniciandoTexto}>Iniciando Jogo de Casais...</Text>
          </View>
        </View>

        <Text style={styles.rodape}>{versao} • Conectando jogadores</Text>
      </View>
    </Animated.View>
  );
}

// Ícone de batimento (linha de eletrocardiograma) desenhado com traços
const PONTOS: [number, number][] = [[0, 9], [5, 9], [8, 3], [11.5, 15], [14.5, 6], [16.5, 9], [21, 9]];
function IconePulso() {
  return (
    <View style={{ width: 21, height: 18 }}>
      {PONTOS.slice(1).map(([x2, y2], i) => {
        const [x1, y1] = PONTOS[i];
        const comprimento = Math.hypot(x2 - x1, y2 - y1);
        const angulo = Math.atan2(y2 - y1, x2 - x1);
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: (x1 + x2) / 2 - comprimento / 2,
              top: (y1 + y2) / 2 - 1,
              width: comprimento + 1,
              height: 2,
              borderRadius: 1,
              backgroundColor: '#FF3B8D',
              transform: [{ rotate: `${angulo}rad` }],
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { zIndex: 1000, elevation: 1000, backgroundColor: '#090507' },
  conteudo: { flex: 1, alignItems: 'center' },
  centro: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  halo: { position: 'absolute', backgroundColor: 'rgba(255, 42, 133, 0.18)', boxShadow: '0 0 60px 30px rgba(255, 42, 133, 0.22)' },
  subtitulo: { color: '#C8B8C0', fontSize: 18, textAlign: 'center', lineHeight: 26 },
  barraCaixa: { marginTop: 44, marginBottom: 20 },
  etapa: { color: '#D8C8D0', fontSize: 16.5, textAlign: 'center' },
  iniciando: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  iniciandoTexto: { color: '#F5E8EE', fontSize: 16.5 },
  rodape: { color: '#7E7077', fontSize: 14, textAlign: 'center' },
});
