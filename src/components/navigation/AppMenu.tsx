import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { usePathname, useRouter } from 'expo-router';

const MENU_ITEMS = [
  { rota: '/home', label: 'Início' },
  { rota: '/participantes', label: 'Participantes' },
  { rota: '/historico', label: 'Histórico' },
  { rota: '/config', label: 'Config' },
];

export function AppMenu() {
  const { width } = useWindowDimensions();
  const isWebDesktop = width >= 768; // Ponto de quebra para Web/Tablet
  const router = useRouter();
  const pathname = usePathname();

  return (
    <View style={[styles.container, isWebDesktop ? styles.sideMenu : styles.bottomTab]}>
      {MENU_ITEMS.map((item) => {
        const isActive = pathname.includes(item.rota);
        return (
          <TouchableOpacity
            key={item.rota}
            style={[styles.item, isActive && styles.itemActive]}
            onPress={() => router.push(item.rota as any)}
          >
            <Text style={[styles.texto, isActive && styles.textoActive]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#1E1E1E',
  },
  // Estilos Mobile (Bottom Tab)
  bottomTab: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 15,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  // Estilos Desktop (Side Menu)
  sideMenu: {
    width: 250,
    height: '100%',
    flexDirection: 'column',
    paddingTop: 50,
    paddingHorizontal: 20,
    borderRightWidth: 1,
    borderRightColor: '#333',
  },
  item: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemActive: {
    backgroundColor: '#e91e63', // Cor temática do app
  },
  texto: {
    color: '#aaa',
    fontSize: 16,
    fontWeight: '500',
  },
  textoActive: {
    color: '#fff',
    fontWeight: 'bold',
  },
});