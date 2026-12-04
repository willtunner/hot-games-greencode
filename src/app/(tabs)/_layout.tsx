import { Slot } from "expo-router";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { AppMenu } from "../../components/navigation/AppMenu";

export default function TabsLayout() {
  const { width } = useWindowDimensions();

  // Ponto de quebra: se a tela for maior que 768px, vira menu lateral (Web/Tablet)
  const isWebDesktop = width >= 768;

  return (
    <View style={[styles.container, isWebDesktop ? styles.row : styles.column]}>
      {/* Se for Desktop/Web, o menu aparece na esquerda */}
      {isWebDesktop && <AppMenu />}

      {/* Conteúdo da tela atual */}
      <View style={styles.content}>
        <Slot />
      </View>

      {/* Se for Mobile, o menu aparece embaixo */}
      {!isWebDesktop && <AppMenu />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#121212",
  },
  row: {
    flexDirection: "row", // Menu Esquerda, Conteúdo Direita
  },
  column: {
    flexDirection: "column", // Conteúdo Cima, Menu Baixo
  },
  content: {
    flex: 1,
  },
});
