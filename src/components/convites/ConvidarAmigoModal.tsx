import React, { useEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Perfil } from '../../services/ProfileService';
import { AbasNeon, AvatarNeon, BotaoPrincipalNeon, BuscaNeon, CURSOR_WEB, ROSA_NEON, SOMBRA_TITULO } from '../neon';

const CORACOES = require('../../../assets/icones/home/app/hearts.png');

interface Props {
  visivel: boolean;
  /** Amigos compatíveis com a vaga */
  amigos: Perfil[];
  online: ReadonlySet<string>;
  ocupado: boolean;
  erro: string;
  onConvidar: (amigo: Perfil) => void;
  onFechar: () => void;
}

type Aba = 'online' | 'offline';

/**
 * Modal "Convidar amigo" no visual neon: busca, abas Online / Offline e convite.
 * Só quem está online (logado, com o app aberto) pode ser convidado; os offline aparecem na outra aba.
 */
export function ConvidarAmigoModal({ visivel, amigos, online, ocupado, erro, onConvidar, onFechar }: Props) {
  const [busca, setBusca] = useState('');
  const [aba, setAba] = useState<Aba>('online');
  const estreito = useWindowDimensions().width < 480; // celular: tudo um pouco menor

  const nome = (a: Perfil) => a.nickname || a.nome || '';
  const porNome = (a: Perfil, b: Perfil) => nome(a).localeCompare(nome(b));
  const listaOnline = useMemo(() => amigos.filter(a => online.has(a.id)).sort(porNome), [amigos, online]);
  const listaOffline = useMemo(() => amigos.filter(a => !online.has(a.id)).sort(porNome), [amigos, online]);

  // Ao abrir: limpa a busca e começa em "Online" (ou "Offline" se ninguém estiver online)
  useEffect(() => {
    if (!visivel) return;
    setBusca('');
    setAba(listaOnline.length === 0 && listaOffline.length > 0 ? 'offline' : 'online');
  }, [visivel]);

  const termo = busca.trim().toLowerCase();
  const lista = (aba === 'online' ? listaOnline : listaOffline).filter(a => !termo || nome(a).toLowerCase().includes(termo));

  const vazio = amigos.length === 0
    ? 'Nenhum amigo compatível com essa formação.'
    : termo
      ? 'Nenhum amigo encontrado.'
      : aba === 'online' ? 'Nenhum amigo online agora.' : 'Nenhum amigo offline.';

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={onFechar}>
      <View style={styles.fundo}>
        {/* Clicar fora fecha */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onFechar} accessibilityLabel="Fechar" />

        <View style={[styles.caixa, estreito && styles.caixaEstreita]}>
          <Pressable onPress={onFechar} hitSlop={10} style={[styles.xis, CURSOR_WEB]} accessibilityRole="button" accessibilityLabel="Fechar">
            {({ hovered }: any) => <Text style={[styles.xisTexto, hovered && { color: ROSA_NEON }]}>✕</Text>}
          </Pressable>

          <View style={styles.cabecalho}>
            <Image source={CORACOES} style={estreito ? styles.coracoesP : styles.coracoes} resizeMode="contain" />
            <View style={styles.cabecalhoTextos}>
              <Text style={[styles.titulo, estreito && { fontSize: 24 }]}>Convidar amigo</Text>
              <Text style={[styles.subtitulo, estreito && { fontSize: 14 }]}>Escolha quem está online para jogar</Text>
            </View>
          </View>

          <BuscaNeon valor={busca} onChange={setBusca} placeholder="Buscar amigo..." style={styles.busca} />

          <AbasNeon<Aba>
            abas={[
              { chave: 'online', titulo: `Online (${listaOnline.length})`, corPonto: '#22C55E' },
              { chave: 'offline', titulo: `Offline (${listaOffline.length})` },
            ]}
            atual={aba}
            onChange={setAba}
          />

          {!!erro && <Text style={styles.erro}>{erro}</Text>}
          {aba === 'offline' && lista.length > 0 && (
            <Text style={styles.dica}>Só dá para convidar quem está online agora. Peça para a pessoa abrir o app e entrar na conta.</Text>
          )}

          <ScrollView style={styles.lista} contentContainerStyle={{ flexGrow: 0 }}>
            {lista.length === 0 && <Text style={styles.vazio}>{vazio}</Text>}
            {lista.map((a, i) => {
              const estaOnline = online.has(a.id);
              return (
                <View key={a.id} style={[styles.item, i > 0 && styles.divisor]}>
                  <AvatarNeon uri={a.avatar_url} genero={a.genero} tamanho={estreito ? 46 : 56} anel={false} status={estaOnline ? 'online' : 'offline'} />
                  <View style={styles.dados}>
                    <Text style={styles.nome} numberOfLines={1}>{nome(a)}</Text>
                    {estaOnline ? (
                      <View style={styles.statusLinha}>
                        <View style={styles.pontoVerde} />
                        <Text style={styles.statusOnline}>Online</Text>
                      </View>
                    ) : (
                      <Text style={styles.statusOffline}>Offline</Text>
                    )}
                  </View>
                  {/* Convite só para quem está logado e com o app aberto agora */}
                  <BotaoPrincipalNeon
                    titulo={estaOnline ? 'Convidar' : 'Offline'}
                    iconeEsquerda={estaOnline ? '+' : undefined}
                    variante={estaOnline ? 'cheio' : 'contorno'}
                    tamanho="sm"
                    desabilitado={ocupado || !estaOnline}
                    onPress={() => estaOnline && onConvidar(a)}
                  />
                </View>
              );
            })}
          </ScrollView>

          <Pressable onPress={onFechar} style={[styles.fechar, CURSOR_WEB]} accessibilityRole="button">
            {({ hovered, pressed }: any) => (
              <Text style={[styles.fecharTexto, (hovered || pressed) && { color: '#FF8FB5' }]}>Fechar</Text>
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(5, 3, 4, 0.78)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  caixa: {
    width: '100%', maxWidth: 580, maxHeight: '90%',
    backgroundColor: 'rgba(26, 19, 23, 0.97)',
    borderRadius: 26, borderWidth: 1.5, borderColor: 'rgba(255, 46, 121, 0.85)',
    boxShadow: '0 0 34px 4px rgba(255, 46, 121, 0.35)',
    paddingHorizontal: 30, paddingTop: 30, paddingBottom: 12,
  },
  caixaEstreita: { paddingHorizontal: 18, paddingTop: 24, borderRadius: 22 },
  xis: { position: 'absolute', top: 18, right: 20, zIndex: 2, padding: 4 },
  xisTexto: { color: '#B9A9B1', fontSize: 22 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 24, paddingRight: 24 },
  coracoes: { width: 82, height: 82 },
  coracoesP: { width: 58, height: 58 },
  cabecalhoTextos: { flex: 1 },
  titulo: {
    color: '#fff', fontSize: 30, fontWeight: 'bold',
    textShadowColor: SOMBRA_TITULO, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 14,
  },
  subtitulo: { color: '#B9A9B1', fontSize: 16, marginTop: 4 },
  busca: { marginBottom: 20 },
  erro: { color: '#FFB800', textAlign: 'center', marginTop: 12 },
  dica: { color: '#8A7A82', fontSize: 13, marginTop: 10 },
  lista: { marginTop: 6 },
  vazio: { color: '#8A7A82', textAlign: 'center', marginVertical: 28, fontSize: 15 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  divisor: { borderTopWidth: 1, borderTopColor: 'rgba(255, 255, 255, 0.09)' },
  dados: { flex: 1 },
  nome: { color: '#fff', fontSize: 18, fontWeight: '600' },
  statusLinha: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  pontoVerde: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#22C55E' },
  statusOnline: { color: '#34D399', fontSize: 15 },
  statusOffline: { color: '#8A7A82', fontSize: 15, marginTop: 3 },
  fechar: { alignSelf: 'center', paddingVertical: 14, paddingHorizontal: 24, marginTop: 4 },
  fecharTexto: {
    color: '#fff', fontSize: 17, fontWeight: '600',
    textShadowColor: 'rgba(255, 46, 121, 0.7)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 10,
  },
});
