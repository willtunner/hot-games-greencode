import React from 'react';
import { View, Text, Image, StyleSheet, ActivityIndicator } from 'react-native';
import { BotaoPrincipalNeon, ROSA_NEON } from '../neon';

// Ícone da vaga conforme o gênero de quem falta (otimizados em assets/icones/sex-roons/app)
const ICONE_VAGA = {
  homem: require('../../../assets/icones/sex-roons/app/add-ele.png'),
  mulher: require('../../../assets/icones/sex-roons/app/add-ela.png'),
};

interface Props {
  /** Gênero da vaga: define o ícone e o texto ("um amigo" / "uma amiga") */
  genero: 'homem' | 'mulher';
  onAdicionar: () => void;
  /** Nome de quem foi convidado e ainda não respondeu */
  aguardando?: string | null;
  onCancelar?: () => void;
  desabilitado?: boolean;
}

/** Conteúdo do cartão de participante vazio: círculo pontilhado com o ícone e o botão de adicionar. */
export function VagaParticipante({ genero, onAdicionar, aguardando, onCancelar, desabilitado }: Props) {
  const ela = genero === 'mulher';

  return (
    <View style={styles.caixa}>
      <View style={styles.area} pointerEvents="none">
        {/* Enfeites em volta do círculo */}
        <Text style={[styles.mais, { top: 2, right: 18 }]}>+</Text>
        <Text style={[styles.mais, { bottom: 18, left: 16 }]}>+</Text>
        <View style={[styles.pontinho, { top: 40, right: 8 }]} />
        <View style={[styles.pontinho, { bottom: 44, left: 6 }]} />

        <View style={styles.tracejado}>
          <View style={styles.miolo}>
            <Image source={ICONE_VAGA[genero]} style={styles.icone} resizeMode="contain" />
          </View>
        </View>
      </View>

      {aguardando ? (
        <>
          <Text style={styles.titulo}>Convite enviado</Text>
          <View style={styles.esperaLinha}>
            <ActivityIndicator size="small" color={ROSA_NEON} />
            <Text style={styles.texto}>Aguardando {aguardando} aceitar...</Text>
          </View>
          <BotaoPrincipalNeon titulo="Cancelar convite" variante="contorno" tamanho="sm" onPress={() => onCancelar?.()} />
        </>
      ) : (
        <>
          <Text style={styles.titulo}>Vaga disponível</Text>
          <Text style={[styles.texto, styles.textoEspaco]}>{ela ? 'Convide uma amiga para jogar' : 'Convide um amigo para jogar'}</Text>
          <BotaoPrincipalNeon
            titulo={ela ? 'Adicionar amiga' : 'Adicionar amigo'}
            iconeEsquerda="+"
            anel
            desabilitado={desabilitado}
            onPress={onAdicionar}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  caixa: { alignItems: 'center', paddingVertical: 6 },
  area: { width: 168, height: 150, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  tracejado: {
    width: 128, height: 128, borderRadius: 64,
    borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(255, 120, 165, 0.75)',
    alignItems: 'center', justifyContent: 'center',
  },
  // Fundo do círculo na mesma cor da referência (cinza translúcido)
  miolo: {
    width: 108, height: 108, borderRadius: 54, backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center', justifyContent: 'center',
  },
  icone: { width: 92, height: 92 },
  mais: { position: 'absolute', color: 'rgba(255, 255, 255, 0.35)', fontSize: 20, fontWeight: '300' },
  pontinho: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255, 255, 255, 0.25)' },
  titulo: {
    color: '#FF8FB5', fontSize: 21, fontWeight: 'bold', textAlign: 'center',
    textShadowColor: 'rgba(255, 46, 121, 0.45)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 10,
  },
  texto: { color: '#B9A9B1', fontSize: 15, textAlign: 'center' },
  textoEspaco: { marginTop: 6, marginBottom: 18 },
  esperaLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, marginBottom: 18 },
});
