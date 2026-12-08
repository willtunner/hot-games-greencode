import React from 'react';
import { Pressable, View, Text, Image, StyleSheet, type ImageSourcePropType } from 'react-native';
import { ESTILO_NEON, CURSOR_WEB } from '../neon/estilosNeon';
import { useInteracaoNeon } from '../neon/useInteracaoNeon';
import { FundoBotaoNeon } from '../neon/FundoBotaoNeon';

/**
 * Botão da tela inicial com 3 visuais (iguais à referência):
 *  - normal  → igual ao "Meu Perfil": vidro escuro translúcido, borda fina clara
 *  - destaque → igual ao "Casais": fundo escuro, borda rosa brilhante com glow
 *  - ativo   → igual ao "Casal": gradiente rosa choque → vermelho/magenta com glow
 *
 * Quando cada um aparece:
 *  - Web:     mouse por cima = destaque | clicando = ativo
 *  - Celular: tocando = ativo | segurando (long press) = destaque
 */
const ICONE_ALTURA = 40;

interface Props {
  titulo: string;
  icone: ImageSourcePropType;
  /** Proporção largura/altura do ícone (as imagens não são todas quadradas) */
  proporcaoIcone?: number;
  onPress: () => void;
  /** Ponto verde à direita (ex.: "Meu Perfil" logado) */
  online?: boolean;
  /** Número laranja no canto (pedidos esperando resposta) */
  contador?: number;
}

export function BotaoHome({ titulo, icone, proporcaoIcone = 1, onPress, online, contador }: Props) {
  // Estados normal / destaque / ativo compartilhados com as outras telas (components/neon)
  const { visual, props } = useInteracaoNeon(onPress);

  return (
    <View style={styles.envoltorio}>
      <Pressable
        {...props}
        accessibilityRole="button"
        accessibilityLabel={contador ? `${titulo}, ${contador} pendente(s)` : titulo}
        style={[styles.botao, ESTILO_NEON[visual], CURSOR_WEB]}
      >
        <FundoBotaoNeon visual={visual} raio={14} />

        {/* Ícone fixo no canto esquerdo */}
        <View style={styles.iconeCaixa} pointerEvents="none">
          <Image source={icone} style={{ width: ICONE_ALTURA * proporcaoIcone, height: ICONE_ALTURA }} resizeMode="contain" />
        </View>

        {/* Texto centralizado no botão inteiro */}
        <Text style={styles.texto} numberOfLines={1} pointerEvents="none">{titulo}</Text>

        {/* Ponto verde de online */}
        {online && <View style={styles.pontoOnline} pointerEvents="none" />}
      </Pressable>

      {/* Contador de pendências */}
      {!!contador && contador > 0 && (
        <View style={styles.contador} pointerEvents="none">
          <Text style={styles.contadorTexto}>{contador}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  envoltorio: { width: '100%', position: 'relative' },
  botao: {
    height: 54,
    borderRadius: 15,
    borderWidth: 1.5,
    justifyContent: 'center',
    overflow: 'visible',
  },
  // Caixa do ícone: 12px da borda esquerda, ícones de larguras diferentes ficam centralizados nela
  iconeCaixa: { position: 'absolute', left: 12, top: 0, bottom: 0, width: 52, alignItems: 'center', justifyContent: 'center' },
  texto: { color: '#fff', fontSize: 17, fontWeight: '600', letterSpacing: 0.2, textAlign: 'center', paddingHorizontal: 70 },
  pontoOnline: {
    position: 'absolute', right: 18, width: 11, height: 11, borderRadius: 6,
    backgroundColor: '#10B981', boxShadow: '0 0 8px 2px rgba(16, 185, 129, 0.7)',
  },
  contador: {
    position: 'absolute', top: -8, left: -8, minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6,
    backgroundColor: '#FFB800', alignItems: 'center', justifyContent: 'center', zIndex: 10, elevation: 10,
    boxShadow: '0 0 10px rgba(255, 184, 0, 0.6)',
  },
  contadorTexto: { color: '#1a0f00', fontWeight: 'bold', fontSize: 13 },
});
