import React, { useState } from 'react';
import { View, TextInput, Text, Pressable, StyleSheet, Platform, type StyleProp, type ViewStyle } from 'react-native';
import { ROSA_NEON } from './estilosNeon';

interface Props {
  valor: string;
  onChange: (texto: string) => void;
  placeholder?: string;
  /** Cor da lupa (padrão: rosa) */
  corIcone?: string;
  /** Mostra um ✕ para apagar o texto */
  limpavel?: boolean;
  /** Ao apertar Enter / "buscar" no teclado */
  onEnviar?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Campo de busca em pílula com lupa rosa. */
export function BuscaNeon({ valor, onChange, placeholder = 'Buscar...', corIcone = ROSA_NEON, limpavel, onEnviar, style }: Props) {
  const [foco, setFoco] = useState(false);
  return (
    <View style={[styles.caixa, foco && styles.foco, style]}>
      {/* Lupa desenhada (círculo + cabo) */}
      <View style={styles.lupa} pointerEvents="none">
        <View style={[styles.lente, { borderColor: corIcone }]} />
        <View style={[styles.cabo, { backgroundColor: corIcone }]} />
      </View>
      <TextInput
        value={valor}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#7D6F76"
        onFocus={() => setFoco(true)}
        onBlur={() => setFoco(false)}
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.campo, SEM_CONTORNO_WEB]}
        accessibilityLabel={placeholder}
        onSubmitEditing={onEnviar}
        returnKeyType={onEnviar ? 'search' : undefined}
      />
      {limpavel && !!valor && (
        <Pressable onPress={() => onChange('')} hitSlop={8} style={styles.limpar} accessibilityRole="button" accessibilityLabel="Limpar busca">
          <Text style={styles.limparTexto}>✕</Text>
        </Pressable>
      )}
    </View>
  );
}

const SEM_CONTORNO_WEB = (Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) as any;

const styles = StyleSheet.create({
  caixa: {
    flexDirection: 'row', alignItems: 'center', height: 50, borderRadius: 25, paddingLeft: 18, paddingRight: 12,
    backgroundColor: 'rgba(8, 5, 7, 0.75)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  foco: { borderColor: ROSA_NEON, boxShadow: '0 0 12px rgba(255, 46, 121, 0.35)' },
  lupa: { width: 22, height: 22, marginRight: 10 },
  lente: { position: 'absolute', left: 1, top: 1, width: 15, height: 15, borderRadius: 8, borderWidth: 2, borderColor: ROSA_NEON },
  cabo: {
    position: 'absolute', left: 14, top: 15, width: 7, height: 2.2, borderRadius: 1,
    backgroundColor: ROSA_NEON, transform: [{ rotate: '45deg' }],
  },
  limpar: { paddingHorizontal: 8, paddingVertical: 4 },
  limparTexto: { color: '#9A8A92', fontSize: 16 },
  campo: { flex: 1, height: '100%', color: '#fff', fontSize: 16 },
});
