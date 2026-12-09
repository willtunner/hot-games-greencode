import React from 'react';
import {
  Pressable, View, Text, Image, StyleSheet,
  type ImageSourcePropType, type StyleProp, type ViewStyle,
} from 'react-native';
import { ESTILO_NEON, CURSOR_WEB } from './estilosNeon';
import { useInteracaoNeon } from './useInteracaoNeon';
import { FundoBotaoNeon } from './FundoBotaoNeon';

interface Props {
  titulo: string;
  onPress: () => void;
  /** Ícone neon fixo à esquerda (opcional) */
  icone?: ImageSourcePropType;
  /** Proporção largura/altura do ícone (altura padrão 45) */
  proporcaoIcone?: number;
  alturaIcone?: number;
  /** Altura do botão (padrão 64) */
  altura?: number;
  /** Deixa o botão no visual "ativo" (opção escolhida) */
  selecionado?: boolean;
  desabilitado?: boolean;
  style?: StyleProp<ViewStyle>;
}

const RAIO = 16;

/**
 * Botão de opção no padrão neon: ícone à esquerda, texto centralizado e os 3 estados da tela inicial.
 * Ocupa toda a largura do pai — use dentro da <GradeNeon> para várias opções lado a lado.
 */
export function BotaoOpcaoNeon({
  titulo, onPress, icone, proporcaoIcone = 1, alturaIcone = 45, altura = 64,
  selecionado, desabilitado, style,
}: Props) {
  const { visual, props } = useInteracaoNeon(onPress, { selecionado, desabilitado });
  const margemTexto = icone ? 78 : 18;

  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ selected: !!selecionado, disabled: !!desabilitado }}
      style={[styles.botao, { height: altura }, ESTILO_NEON[visual], CURSOR_WEB, desabilitado && styles.desabilitado, style]}
    >
      <FundoBotaoNeon visual={visual} raio={RAIO - 1} />

      {icone && (
        <View style={styles.iconeCaixa} pointerEvents="none">
          <Image
            source={icone}
            style={{ width: alturaIcone * proporcaoIcone, height: alturaIcone }}
            resizeMode="contain"
          />
        </View>
      )}

      <Text style={[styles.texto, { paddingHorizontal: margemTexto }]} numberOfLines={1} pointerEvents="none">
        {titulo}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  botao: {
    width: '100%',
    borderRadius: RAIO,
    borderWidth: 1.5,
    justifyContent: 'center',
    overflow: 'visible',
  },
  desabilitado: { opacity: 0.45 },
  iconeCaixa: {
    position: 'absolute', left: 12, top: 0, bottom: 0, width: 56,
    alignItems: 'center', justifyContent: 'center',
  },
  texto: { color: '#fff', fontSize: 18, fontWeight: '600', letterSpacing: 0.2, textAlign: 'center' },
});
