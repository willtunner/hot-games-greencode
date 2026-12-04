// src/app/_layout.tsx
import { Stack } from 'expo-router';
import { View } from 'react-native';
import { BotaoVoltar } from '../components/ui/BotaoVoltar';
import { ConviteGlobal } from '../components/convites/ConviteGlobal';

export default function RootLayout() {
  return (
    <>
      <View style={{ flex: 1, backgroundColor: '#121212' }}>
        <BotaoVoltar />
        <Stack screenOptions={{ headerShown: false }} />
      </View>
      {/* Fica fora do Stack: o convite de partida aparece em qualquer tela */}
      <ConviteGlobal />
    </>
  );
}