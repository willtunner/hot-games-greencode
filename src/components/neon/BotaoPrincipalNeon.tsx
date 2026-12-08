import React from 'react';
import { Pressable, View, Text, StyleSheet, ActivityIndicator, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { CURSOR_WEB, GRADIENTE_ATIVO, ROSA_NEON } from './estilosNeon';
import { useInteracaoNeon } from './useInteracaoNeon';

interface Props {
  titulo: string;
  onPress: () => void;
  /** cheio = rosa com degradê (ação principal) | contorno = borda clara (ação secundária) | sucesso = verde (aceitar) */
  variante?: 'cheio' | 'contorno' | 'sucesso';
  tamanho?: 'lg' | 'md' | 'sm';
  /** Símbolo antes do texto (ex.: "+") */
  iconeEsquerda?: string;
  /** Desenha o ícone da esquerda dentro de um círculo (ex.: ✓ do "Aceitar") */
  iconeCirculado?: boolean;
  /** Símbolo depois do texto (ex.: "▷") */
  iconeDireita?: string;
  /** Anel rosa fino em volta do botão */
  anel?: boolean;
  desabilitado?: boolean;
  carregando?: boolean;
  style?: StyleProp<ViewStyle>;
}

const ALTURA = { lg: 58, md: 50, sm: 40 };
const FONTE = { lg: 19, md: 17, sm: 15 };
const GRADIENTE_SUCESSO = ['#2BD47A', '#16A34A', '#0E8F63'] as const;

/**
 * Botão em pílula no padrão neon (Continuar, Adicionar amigo, Convidar...).
 * Mesmos estados da home: mouse por cima/segurando = brilho mais forte, clicando = degradê ativo.
 */
export function BotaoPrincipalNeon({
  titulo, onPress, variante = 'cheio', tamanho = 'md', iconeEsquerda, iconeCirculado, iconeDireita,
  anel, desabilitado, carregando, style,
}: Props) {
  const bloqueado = !!desabilitado || !!carregando;
  const { visual, props } = useInteracaoNeon(onPress, { desabilitado: bloqueado });
  const sucesso = variante === 'sucesso';
  const cheio = variante === 'cheio' || sucesso;
  const altura = ALTURA[tamanho];
  const comDegrade = cheio || visual === 'ativo';

  const botao = (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ disabled: bloqueado, busy: !!carregando }}
      style={[
        styles.base,
        { height: altura, borderRadius: altura / 2, paddingHorizontal: tamanho === 'sm' ? 18 : 26 },
        sucesso ? SUCESSO[visual] : cheio ? CHEIO[visual] : CONTORNO[visual],
        CURSOR_WEB,
        bloqueado && styles.bloqueado,
      ]}
    >
      {comDegrade && (
        <LinearGradient
          colors={sucesso ? GRADIENTE_SUCESSO : GRADIENTE_ATIVO}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: altura / 2 }]}
          pointerEvents="none"
        />
      )}
      {carregando ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <View style={styles.linha} pointerEvents="none">
          {!!iconeEsquerda && (iconeCirculado ? (
            <View style={styles.circulo}><Text style={styles.simboloCirculo}>{iconeEsquerda}</Text></View>
          ) : (
            <Text style={[styles.simbolo, { fontSize: FONTE[tamanho] + 5 }]}>{iconeEsquerda}</Text>
          ))}
          <Text style={[styles.texto, { fontSize: FONTE[tamanho] }]} numberOfLines={1}>{titulo}</Text>
          {!!iconeDireita && <Text style={[styles.simbolo, { fontSize: FONTE[tamanho] + 2 }]}>{iconeDireita}</Text>}
        </View>
      )}
    </Pressable>
  );

  if (!anel) return <View style={style}>{botao}</View>;
  return (
    <View style={style}>
      <View style={[styles.anel, visual === 'destaque' && styles.anelForte]}>{botao}</View>
    </View>
  );
}

const CHEIO = StyleSheet.create({
  normal: { borderColor: 'rgba(255, 170, 200, 0.45)', boxShadow: '0 0 16px 1px rgba(255, 0, 85, 0.45)' },
  destaque: { borderColor: 'rgba(255, 205, 222, 0.9)', boxShadow: '0 0 28px 4px rgba(255, 0, 85, 0.65)' },
  ativo: { borderColor: 'rgba(255, 170, 200, 0.75)', boxShadow: '0 0 12px rgba(255, 0, 85, 0.4)', transform: [{ scale: 0.97 }] },
});

const SUCESSO = StyleSheet.create({
  normal: { borderColor: 'rgba(150, 255, 200, 0.45)', boxShadow: '0 0 16px 1px rgba(34, 197, 94, 0.45)' },
  destaque: { borderColor: 'rgba(190, 255, 220, 0.9)', boxShadow: '0 0 28px 4px rgba(34, 197, 94, 0.6)' },
  ativo: { borderColor: 'rgba(150, 255, 200, 0.75)', boxShadow: '0 0 12px rgba(34, 197, 94, 0.4)', transform: [{ scale: 0.97 }] },
});

const CONTORNO = StyleSheet.create({
  normal: { backgroundColor: 'rgba(255, 255, 255, 0.03)', borderColor: 'rgba(255, 255, 255, 0.35)' },
  destaque: { backgroundColor: 'rgba(255, 46, 121, 0.08)', borderColor: ROSA_NEON, boxShadow: '0 0 14px rgba(255, 46, 121, 0.5)' },
  ativo: { borderColor: 'rgba(255, 170, 200, 0.75)', boxShadow: '0 0 18px rgba(255, 0, 85, 0.5)', transform: [{ scale: 0.97 }] },
});

const styles = StyleSheet.create({
  base: { borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
  bloqueado: { opacity: 0.45 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  texto: { color: '#fff', fontWeight: '600', letterSpacing: 0.2 },
  simbolo: { color: '#fff', fontWeight: '400', marginTop: -2 },
  circulo: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 1.8, borderColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
  },
  simboloCirculo: { color: '#fff', fontSize: 12, fontWeight: 'bold', marginTop: -1 },
  anel: {
    padding: 4, borderRadius: 999, borderWidth: 1,
    borderColor: 'rgba(255, 46, 121, 0.35)', backgroundColor: 'rgba(255, 46, 121, 0.06)',
  },
  anelForte: { borderColor: 'rgba(255, 46, 121, 0.7)' },
});
