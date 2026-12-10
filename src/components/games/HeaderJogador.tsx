import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { rotuloGenero } from '../../app/game/Avatar';
import { AvatarNeon, CartaoNeon, GRADIENTE_ATIVO } from '../neon';
import { corDoJogador } from './corJogador';
import { LinhaLocal, type Localizacao } from './LinhaLocal';

interface Props {
  nome?: string;
  idade?: number;
  genero?: string;
  avatarUrl?: string;
  pontos: number;
  /** Quem criou a partida: cartão amarelo; senão azul (homem) ou rosa (mulher) */
  dono?: boolean;
  /** Mostra "(você)" ao lado do nome */
  souEu?: boolean;
  /** Junto de quem está ou se está à distância */
  local?: Localizacao | null;
}

/** Cartão de cima do jogo: o meu perfil, com os meus pontos em destaque. */
export function HeaderJogador({ nome, idade, genero, avatarUrl, pontos, dono = true, souEu, local }: Props) {
  const cor = corDoJogador(dono, genero);
  return (
    <CartaoNeon dourado={dono} brilho={cor} style={styles.header}>
      <AvatarNeon uri={avatarUrl} genero={genero} tamanho={62} corAnel={cor} />
      <View style={styles.info}>
        <Text style={styles.nome} numberOfLines={1}>
          {nome || 'Você'}{souEu && <Text style={styles.voce}>  (você)</Text>}
        </Text>
        <Text style={styles.detalhe}>
          {[idade ? `${idade} anos` : '', rotuloGenero(genero)].filter(Boolean).join(' • ')}
        </Text>
        <LinhaLocal local={local} />
      </View>
      <View style={styles.placar}>
        <LinearGradient colors={GRADIENTE_ATIVO} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 14 }]} />
        <Text style={styles.pontos}>{pontos}</Text>
        <Text style={styles.legenda}>pontos</Text>
      </View>
    </CartaoNeon>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  info: { flex: 1, minWidth: 0 },
  nome: { color: '#fff', fontSize: 21, fontWeight: 'bold' },
  voce: { color: '#B9A9B1', fontSize: 14, fontWeight: '500' },
  detalhe: { color: '#B9A9B1', fontSize: 15, marginTop: 4 },
  placar: {
    alignItems: 'center', justifyContent: 'center', borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16, minWidth: 80,
    overflow: 'hidden', boxShadow: '0 0 16px rgba(255, 0, 85, 0.45)',
  },
  pontos: { color: '#fff', fontSize: 26, fontWeight: 'bold' },
  legenda: { color: '#fff', fontSize: 12 },
});
