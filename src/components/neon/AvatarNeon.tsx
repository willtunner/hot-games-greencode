import React from 'react';
import { View, Image, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { ROSA_NEON } from './estilosNeon';

// Imagem padrão quando a pessoa não tem foto
export const avatarPadrao = (genero?: string | null) =>
  genero?.toLowerCase() === 'homem'
    ? 'https://cdn-icons-png.flaticon.com/512/4322/4322991.png'
    : 'https://cdn-icons-png.flaticon.com/512/4322/4322990.png';

interface Props {
  uri?: string | null;
  genero?: string | null;
  tamanho?: number;
  /** Anel rosa com brilho em volta da foto */
  anel?: boolean;
  /** Cor do anel (padrão: rosa) */
  corAnel?: string;
  /** Bolinha verde (online) ou cinza (offline) no canto */
  status?: 'online' | 'offline';
  style?: StyleProp<ViewStyle>;
}

export function AvatarNeon({ uri, genero, tamanho = 46, anel = true, corAnel, status, style }: Props) {
  const ponto = Math.max(11, Math.round(tamanho * 0.24));
  return (
    <View style={[{ width: tamanho, height: tamanho }, style]}>
      <Image
        source={{ uri: uri || avatarPadrao(genero) }}
        style={[
          { width: tamanho, height: tamanho, borderRadius: tamanho / 2 },
          anel && styles.anel,
          anel && !!corAnel && { borderColor: corAnel, boxShadow: `0 0 12px 1px ${corAnel}99` },
        ]}
      />
      {status && (
        <View
          style={[
            styles.ponto,
            { width: ponto, height: ponto, borderRadius: ponto / 2 },
            status === 'online' ? styles.online : styles.offline,
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  anel: { borderWidth: 2, borderColor: ROSA_NEON, boxShadow: '0 0 12px 1px rgba(255, 46, 121, 0.6)' },
  ponto: { position: 'absolute', right: 0, bottom: 0, borderWidth: 2, borderColor: '#1A1317' },
  online: { backgroundColor: '#22C55E', boxShadow: '0 0 6px rgba(34, 197, 94, 0.8)' },
  offline: { backgroundColor: '#7A6E74' },
});
