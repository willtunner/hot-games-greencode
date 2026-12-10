import { StyleSheet, Text, View } from 'react-native';
import { rotuloGenero } from '../../app/game/Avatar';
import { AvatarNeon, CartaoNeon } from '../neon';
import { corDoJogador } from './corJogador';
import { LinhaLocal, type Localizacao } from './LinhaLocal';

export interface Parceiro {
  id: string;
  nome?: string;
  genero?: string;
  orientacao?: string;
  avatarUrl?: string;
  pontos: number;
  /** É quem está usando o app: mostra "(você)" */
  souEu?: boolean;
  /** Quem criou a partida: borda amarela */
  dono?: boolean;
  /** Junto de quem está ou se está à distância */
  local?: Localizacao | null;
}

const capitalizar = (t?: string) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');

/**
 * "JOGANDO COM": os demais jogadores (abaixo do meu perfil), cada um no seu cartão com os pontos.
 * Borda: amarela para quem criou a partida, azul para homem, rosa para mulher.
 */
export function CardParceiro({ parceiros }: { parceiros: Parceiro[] }) {
  if (!parceiros.length) return null;
  return (
    <View style={styles.area}>
      <Text style={styles.rotulo}>JOGANDO COM</Text>
      {parceiros.map(p => {
        const cor = corDoJogador(!!p.dono, p.genero);
        return (
        <CartaoNeon key={p.id} dourado={p.dono} brilho={cor} style={styles.card}>
          <View style={styles.linha}>
          <AvatarNeon uri={p.avatarUrl} genero={p.genero} tamanho={52} corAnel={cor} />
          <View style={styles.info}>
            <Text style={styles.nome} numberOfLines={1}>
              {p.nome || 'Parceiro'}{p.souEu && <Text style={styles.voce}>  (você)</Text>}
            </Text>
            <Text style={styles.detalhe}>
              {[rotuloGenero(p.genero), capitalizar(p.orientacao)].filter(Boolean).join(' • ')}
            </Text>
            <LinhaLocal local={p.local} />
          </View>
          <Text style={[styles.pontos, { color: cor, textShadowColor: `${cor}88` }]}>{p.pontos} pts</Text>
          </View>
        </CartaoNeon>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { marginTop: 18, gap: 12 },
  card: { padding: 14 },
  rotulo: { color: '#9A8A92', fontSize: 12, fontWeight: 'bold', letterSpacing: 2, marginLeft: 4 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  info: { flex: 1, minWidth: 0 },
  nome: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  voce: { color: '#B9A9B1', fontSize: 13, fontWeight: '500' },
  detalhe: { color: '#B9A9B1', fontSize: 14, marginTop: 3 },
  pontos: {
    fontSize: 20, fontWeight: 'bold',
    textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8,
  },
});
