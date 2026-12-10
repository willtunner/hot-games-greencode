import { Image, StyleSheet, Text, View } from 'react-native';

const ICONE_LOCAL = require('../../../assets/icons/app/local.png');
const ICONE_DISTANCIA = require('../../../assets/icons/app/distancia.png');

/** Onde o jogador está na partida: "Junto de: Ana" (casa) ou "À distância" (globo). */
export interface Localizacao {
  junto: string[]; // nomes de quem está no mesmo lugar (vazio = à distância)
  todos?: boolean; // todos os outros estão juntos
}

export function LinhaLocal({ local }: { local?: Localizacao | null }) {
  if (!local) return null;
  const distancia = local.junto.length === 0;
  return (
    <View style={styles.linha}>
      <Image source={distancia ? ICONE_DISTANCIA : ICONE_LOCAL} style={styles.icone} />
      <Text style={styles.texto} numberOfLines={2}>
        {distancia ? 'À distância' : <>Junto de: <Text style={styles.nomes}>{local.todos ? 'Todos' : local.junto.join(', ')}</Text></>}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  icone: { width: 18, height: 18 },
  texto: { color: '#B9A9B1', fontSize: 13.5, flexShrink: 1 },
  nomes: { color: '#fff', fontWeight: '600' },
});
