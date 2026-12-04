import { StyleSheet, Text, View } from 'react-native';
import { Avatar, rotuloGenero } from '../../app/game/Avatar';

interface Props {
  nome?: string;
  genero?: string;
  orientacao?: string;
  avatarUrl?: string;
  pontos: number;
}

const capitalizar = (t?: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');

export function CardParceiro({ nome, genero, orientacao, avatarUrl, pontos }: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.rotulo}>JOGANDO COM</Text>
      <View style={styles.linha}>
        <Avatar uri={avatarUrl} nome={nome} tamanho={46} />
        <View style={styles.info}>
          <Text style={styles.nome} numberOfLines={1}>{nome || 'Parceiro'}</Text>
          <Text style={styles.detalhe}>
            {[rotuloGenero(genero), capitalizar(orientacao)].filter(Boolean).join(' • ')}
          </Text>
        </View>
        <Text style={styles.pontos}>{pontos} pts</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 10, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: '#2E2E2E' },
  rotulo: { color: '#777', fontSize: 11, fontWeight: 'bold', letterSpacing: 1.5, marginBottom: 10 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  info: { flex: 1 },
  nome: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  detalhe: { color: '#9a9a9a', fontSize: 13, marginTop: 2 },
  pontos: { color: '#e91e63', fontSize: 18, fontWeight: 'bold' },
});