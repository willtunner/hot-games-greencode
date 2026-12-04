import { StyleSheet, Text, View } from 'react-native';
import { Avatar, rotuloGenero } from '../../app/game/Avatar';

interface Props {
  nome?: string;
  idade?: number;
  genero?: string;
  avatarUrl?: string;
  pontos: number;
}

export function HeaderJogador({ nome, idade, genero, avatarUrl, pontos }: Props) {
  return (
    <View style={styles.header}>
      <Avatar uri={avatarUrl} nome={nome} tamanho={60} />
      <View style={styles.info}>
        <Text style={styles.nome} numberOfLines={1}>{nome || 'Você'}</Text>
        <Text style={styles.detalhe}>
          {[idade ? `${idade} anos` : '', rotuloGenero(genero)].filter(Boolean).join(' • ')}
        </Text>
      </View>
      <View style={styles.placar}>
        <Text style={styles.pontos}>{pontos}</Text>
        <Text style={styles.legenda}>pontos</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#1E1E1E', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#2E2E2E' },
  info: { flex: 1 },
  nome: { color: '#fff', fontSize: 19, fontWeight: 'bold' },
  detalhe: { color: '#9a9a9a', fontSize: 14, marginTop: 3 },
  placar: { alignItems: 'center', backgroundColor: '#e91e63', borderRadius: 12, paddingVertical: 8, paddingHorizontal: 14, minWidth: 72 },
  pontos: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  legenda: { color: '#fff', fontSize: 11 },
});