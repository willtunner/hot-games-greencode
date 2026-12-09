// src/app/_layout.tsx
import { useState } from 'react';
import { Stack } from 'expo-router';
import { View } from 'react-native';
import * as NativeSplash from 'expo-splash-screen';
import { BotaoVoltar } from '../components/ui/BotaoVoltar';
import { ConviteGlobal } from '../components/convites/ConviteGlobal';
import { AvisoVez } from '../components/jogo/AvisoVez';
import { SplashScreen } from '../components/splash/SplashScreen';

// Mantém a splash nativa até a nossa splash desenhar o primeiro quadro
NativeSplash.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [carregando, setCarregando] = useState(true);

  return (
    <>
      <View style={{ flex: 1, backgroundColor: '#121212' }}>
        <BotaoVoltar />
        <Stack screenOptions={{ headerShown: false }} />
      </View>
      {/* Fica fora do Stack: o convite de partida aparece em qualquer tela */}
      <ConviteGlobal />
      {/* Notificação "sua vez de jogar" (em qualquer tela, no celular e na web) */}
      <AvisoVez />
      {/* Splash por cima de tudo; some com fade quando a abertura termina */}
      {carregando && <SplashScreen onTerminar={() => setCarregando(false)} />}
    </>
  );
}
