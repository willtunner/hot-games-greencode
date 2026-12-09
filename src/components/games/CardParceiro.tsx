import { StyleSheet, Text, View } from 'react-native';
import { rotuloGenero } from '../../app/game/Avatar';
import { AvatarNeon, CartaoNeon, ROSA_NEON } from '../neon';

export interface Parceiro {
  id: string;
  nome?: string;
  genero?: string;
  orientacao?: string;
  avatarUrl?: string;
  pontos: number;
  /** É quem está usando o app: mostra "(você)" */
  souEu?: boolean;
}

const capitalizar = (t?: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');

/** Cartão "JOGANDO COM": os demais jogadores da partida (abaixo do dono), cada um com os pontos. */
export function CardParceiro({ parceiros }: { parceiros: Parceiro[] }) {
  if (!parceiros.length) return null;
  return (
    <CartaoNeon style={styles.card}>
      <Text style={styles.rotulo}>JOGANDO COM</Text>
      {parceiros.map((p, i) => (
        <View key={p.id} style={[styles.linha, i > 0 && styles.divisor]}>
          <AvatarNeon uri={p.avatarUrl} genero={p.genero} tamanho={52} />
          <View style={styles.info}>
            <Text style={styles.nome} numberOfLines={1}>
              {p.nome || 'Parceiro'}{p.souEu && <Text style={styles.voce}>  (você)</Text>}
            </Text>
            <Text style={styles.detalhe}>
              {[rotuloGenero(p.genero), capitalizar(p.orientacao)].filter(Boolean).join(' • ')}
            </Text>
          </View>
          <Text style={styles.pontos}>{p.pontos} pts</Text>
        </View>
      ))}
    </CartaoNeon>
  );
}

const styles = StyleSheet.create({
  card: { marginTop: 14, padding: 16 },
  rotulo: { color: '#9A8A92', fontSize: 12, fontWeight: 'bold', letterSpacing: 2, marginBottom: 12 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  divisor: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.08)' },
  info: { flex: 1, minWidth: 0 },
  nome: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  voce: { color: '#B9A9B1', fontSize: 13, fontWeight: '500' },
  detalhe: { color: '#B9A9B1', fontSize: 14, marginTop: 3 },
  pontos: {
    color: ROSA_NEON, fontSize: 20, fontWeight: 'bold',
    textShadowColor: 'rgba(255, 46, 121, 0.5)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8,
  },
});
