import React from 'react';
import { View, ScrollView, StyleSheet, type StyleProp, type ViewStyle, type ScrollViewProps } from 'react-native';
import { FundoHome } from '../home/FundoHome';
import { BotaoVoltar } from '../ui/BotaoVoltar';

interface Props {
  children: React.ReactNode;
  /** Mostra o "← Voltar" neon no topo (padrão: sim) */
  voltar?: boolean;
  /** Largura máxima do conteúdo (fica centralizado em telas largas) */
  larguraMaxima?: number;
  /** Centraliza o conteúdo na vertical (padrão: sim) */
  centralizar?: boolean;
  /** Botão no canto superior direito, na mesma linha do Voltar (ex.: engrenagem) */
  acaoTopo?: React.ReactNode;
  /** Linha fina embaixo do topo */
  divisor?: boolean;
  /** "Puxar para atualizar" */
  refreshControl?: ScrollViewProps['refreshControl'];
  style?: StyleProp<ViewStyle>;
}

/**
 * Base das telas no visual novo: fundo escuro com halos rosa/vinho (o mesmo da home),
 * "← Voltar" neon e conteúdo rolável e centralizado.
 *
 * IMPORTANTE: ao migrar uma tela para a TelaNeon, adicione a rota em TELAS_NEON
 * (src/components/ui/BotaoVoltar.tsx) para esconder a barra antiga de "Voltar".
 */
export function TelaNeon({
  children, voltar = true, larguraMaxima = 880, centralizar = true, acaoTopo, divisor, refreshControl, style,
}: Props) {
  return (
    <View style={styles.tela}>
      <FundoHome />
      {(voltar || acaoTopo) && (
        <View style={[styles.topo, divisor && styles.divisor]}>
          <View style={styles.topoVoltar}>{voltar && <BotaoVoltar neon />}</View>
          {!!acaoTopo && <View style={styles.topoAcao}>{acaoTopo}</View>}
        </View>
      )}
      <ScrollView
        style={styles.rolagem}
        contentContainerStyle={[styles.conteudo, centralizar && styles.centro]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        <View style={[styles.miolo, { maxWidth: larguraMaxima }, style]}>{children}</View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#090608' },
  topo: { flexDirection: 'row', alignItems: 'flex-end', paddingBottom: 4 },
  divisor: { borderBottomWidth: 1, borderBottomColor: 'rgba(255, 255, 255, 0.10)', paddingBottom: 10 },
  topoVoltar: { flex: 1 },
  topoAcao: { paddingRight: 18, paddingBottom: 2 },
  rolagem: { flex: 1 },
  conteudo: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 },
  centro: { justifyContent: 'center' },
  miolo: { width: '100%', alignSelf: 'center' },
});
