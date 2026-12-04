import { Stack } from 'expo-router';

export default function CasalLayout() {
  // Apenas um Stack invisível. Sem menu, sem abas.
  return <Stack screenOptions={{ headerShown: false }} />;
}