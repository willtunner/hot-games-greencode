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
  genero: 'homem' | 'mulher' | 'livre';
  onAdicionar: () => void;
  /** Nome de quem foi convidado e ainda não respondeu */
  aguardando?: string | null;
  /** Sem ele, o botão "Cancelar convite" não aparece */
  onCancelar?: () => void;
  desabilitado?: boolean;
  /** false: mostra só "Vaga aberta", sem o botão de adicionar (quem não pode convidar) */
  mostrarBotao?: boolean;
  /** Aviso curto acima do texto (ex.: "Fulana recusou o convite.") */
  aviso?: string | null;
  /** Círculo e textos um pouco menores (cartões estreitos) */
  compacto?: boolean;
}

/** Conteúdo do cartão de participante vazio: círculo pontilhado com o ícone e o botão de adicionar. */
export function VagaParticipante({ genero, onAdicionar, aguardando, onCancelar, desabilitado, mostrarBotao = true, aviso, compacto }: Props) {
  const ela = genero === 'mulher';

  return (
    <View style={styles.caixa}>
      <View style={[styles.area, compacto && { transform: [{ scale: 0.85 }], marginVertical: -10 }]} pointerEvents="none">
        {/* Enfeites em volta do círculo */}
        <Text style={[styles.mais, { top: 2, right: 18 }]}>+</Text>
        <Text style={[styles.mais, { bottom: 18, left: 16 }]}>+</Text>
        <View style={[styles.pontinho, { top: 40, right: 8 }]} />
        <View style={[styles.pontinho, { bottom: 44, left: 6 }]} />

        <View style={styles.tracejado}>
          <View style={styles.miolo}>
            <Image source={ICONE_VAGA[genero === 'mulher' ? 'mulher' : 'homem']} style={styles.icone} resizeMode="contain" />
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
          {onCancelar && (
            <BotaoPrincipalNeon titulo="Cancelar convite" variante="contorno" tamanho="sm" desabilitado={desabilitado} onPress={onCancelar} />
          )}
        </>
      ) : (
        <>
          {!!aviso && <Text style={styles.aviso}>{aviso}</Text>}
          <Text style={[styles.titulo, compacto && { fontSize: 19 }]}>{mostrarBotao ? 'Vaga disponível' : 'Vaga aberta'}</Text>
          <Text style={[styles.texto, styles.textoEspaco]}>
            {!mostrarBotao ? 'Aguardando o convite de quem criou a sala' : ela ? 'Convide uma amiga para jogar' : 'Convide um amigo para jogar'}
          </Text>
          {mostrarBotao && <BotaoPrincipalNeon
            titulo={ela ? 'Adicionar amiga' : 'Adicionar amigo'}
            iconeEsquerda="+"
            anel
            tamanho={compacto ? 'sm' : 'md'}
            desabilitado={desabilitado}
            onPress={onAdicionar}
          />}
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
  aviso: { color: '#FFB800', fontSize: 14, textAlign: 'center', marginBottom: 8 },
  texto: { color: '#B9A9B1', fontSize: 15, textAlign: 'center' },
  textoEspaco: { marginTop: 6, marginBottom: 18 },
  esperaLinha: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, marginBottom: 18 },
});
