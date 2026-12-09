import React, { useEffect, useState } from 'react';
import {
  Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { Perfil } from '../../services/ProfileService';
import { AmigosSection } from '../amigos/AmigosSection';
import { useAmizades } from '../../hooks/useAmizades';
import {
  avatarPadrao, BotaoPrincipalNeon, CampoNeon, CURSOR_WEB, ROSA_NEON, SOMBRA_TITULO,
} from '../neon';

interface Props {
  visivel: boolean;
  perfil: Perfil | null;
  email: string;
  /** Ex.: "Raquel, esposa de William" (vazio se não tiver cônjuge) */
  relacionamento?: string | null;
  userId: string | null;
  amizades: ReturnType<typeof useAmizades>;
  enviandoFoto: boolean;
  onMudarFoto: () => void;
  /** Salva nome, nickname e idade; lança erro com a mensagem se não der */
  onSalvar: (dados: { nome: string; nickname: string; idade: number }) => Promise<void>;
  onSair: () => void;
  onFechar: () => void;
}

const capitalizar = (t?: string | null) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');

/** Janela "Meu Perfil" no visual neon: foto, dados, edição, amigos e sair da conta. */
export function PerfilModal({
  visivel, perfil, email, relacionamento, userId, amizades, enviandoFoto, onMudarFoto, onSalvar, onSair, onFechar,
}: Props) {
  const estreito = useWindowDimensions().width < 520;
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState('');
  const [nickname, setNickname] = useState('');
  const [idade, setIdade] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState('');
  // Muda quando a foto é trocada, para a imagem nova aparecer (evita a antiga em cache)
  const [versaoFoto, setVersaoFoto] = useState(() => Date.now());

  useEffect(() => { setVersaoFoto(Date.now()); }, [perfil?.avatar_url]);
  useEffect(() => { if (!visivel) { setEditando(false); setAviso(''); } }, [visivel]);

  const iniciarEdicao = () => {
    if (!perfil) return;
    setNome(perfil.nome || '');
    setNickname(perfil.nickname || '');
    setIdade(String(perfil.idade || ''));
    setAviso('');
    setEditando(true);
  };

  const salvar = async () => {
    if (!(Number(idade) >= 18)) return setAviso('É preciso ter 18 anos ou mais.');
    setSalvando(true);
    setAviso('');
    try {
      await onSalvar({ nome, nickname, idade: Number(idade) });
      setEditando(false);
      setAviso('Perfil atualizado!');
    } catch (error: any) {
      setAviso(error.message);
    } finally {
      setSalvando(false);
    }
  };

  const tamanhoFoto = estreito ? 120 : 132;
  const detalhes = perfil
    ? [perfil.idade ? `${perfil.idade} anos` : '', capitalizar(perfil.genero), relacionamento || ''].filter(Boolean).join(' • ')
    : '';

  return (
    <Modal visible={visivel} transparent animationType="fade" onRequestClose={onFechar}>
      <View style={styles.fundo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onFechar} accessibilityLabel="Fechar" />

        {/* Moldura igual à dos cartões de Games: borda em degradê (cinza → rosa) com brilho */}
        <LinearGradient
          colors={['rgba(255, 255, 255, 0.16)', 'rgba(255, 46, 121, 0.55)', '#FF2E79']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.moldura, estreito && { borderRadius: 22 }]}
        >
        <View style={[styles.caixa, estreito && styles.caixaEstreita]}>
          <Pressable onPress={onFechar} hitSlop={10} style={[styles.xis, CURSOR_WEB]} accessibilityRole="button" accessibilityLabel="Fechar">
            {({ hovered }: any) => <Text style={[styles.xisTexto, hovered && { color: ROSA_NEON }]}>✕</Text>}
          </Pressable>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={styles.cabecalho}>
              <Text style={styles.coracao}>♡</Text>
              <Text style={[styles.titulo, estreito && { fontSize: 28 }]}>Meu Perfil</Text>
            </View>

            {perfil && (
              <View style={[styles.perfil, estreito && styles.perfilEstreito]}>
                {/* Foto com anel rosa e "Mudar foto" */}
                <Pressable
                  onPress={onMudarFoto}
                  disabled={enviandoFoto}
                  style={[styles.fotoCaixa, CURSOR_WEB]}
                  accessibilityRole="button"
                  accessibilityLabel="Mudar foto"
                >
                  <View style={[styles.anel, { width: tamanhoFoto + 12, height: tamanhoFoto + 12, borderRadius: (tamanhoFoto + 12) / 2 }]}>
                    <Image
                      source={{ uri: perfil.avatar_url ? `${perfil.avatar_url}?t=${versaoFoto}` : avatarPadrao(perfil.genero) }}
                      style={{ width: tamanhoFoto, height: tamanhoFoto, borderRadius: tamanhoFoto / 2 }}
                    />
                  </View>
                  <View style={styles.mudarFoto}>
                    <Text style={styles.mudarFotoTexto}>{enviandoFoto ? 'Enviando...' : '📷 Mudar foto'}</Text>
                  </View>
                </Pressable>

                {editando ? (
                  <View style={styles.dados}>
                    <CampoNeon rotulo="Nome" value={nome} onChangeText={setNome} placeholder="Nome" estiloCaixa={styles.campo} />
                    <CampoNeon rotulo="Nickname" value={nickname} onChangeText={setNickname} placeholder="Nickname" autoCapitalize="none" estiloCaixa={styles.campo} />
                    <CampoNeon rotulo="Idade" value={idade} onChangeText={setIdade} placeholder="Idade" keyboardType="numeric" estiloCaixa={styles.campo} />
                    <View style={styles.botoesEdicao}>
                      <BotaoPrincipalNeon titulo="Salvar" variante="sucesso" tamanho="xs" raio={10} carregando={salvando} onPress={salvar} />
                      <BotaoPrincipalNeon titulo="Cancelar" variante="contorno" tamanho="xs" raio={10} onPress={() => setEditando(false)} />
                    </View>
                  </View>
                ) : (
                  <View style={[styles.dados, estreito && { alignItems: 'center' }]}>
                    <Text style={[styles.nome, estreito && { textAlign: 'center' }]}>
                      {perfil.nome}
                      {!!perfil.nickname && <Text style={styles.nick}>  • @{perfil.nickname}</Text>}
                    </Text>
                    {!!detalhes && <Text style={[styles.detalhes, estreito && { textAlign: 'center' }]}>{detalhes}</Text>}
                    {!!email && <Text style={styles.email}>{email}</Text>}
                    <Pressable
                      onPress={iniciarEdicao}
                      style={({ hovered, pressed }: any) => [styles.editar, estreito && { alignSelf: 'center' }, (hovered || pressed) && styles.editarRealce, CURSOR_WEB]}
                      accessibilityRole="button"
                    >
                      <Text style={styles.editarTexto}>✎  Editar Perfil</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            )}

            {!!aviso && <Text style={styles.aviso}>{aviso}</Text>}

            {/* Pedidos, busca e lista de amigos */}
            {userId && <AmigosSection userId={userId} amizades={amizades} />}

            <BotaoPrincipalNeon titulo="Sair da Conta" raio={12} onPress={onSair} style={styles.sair} />

            <Pressable onPress={onFechar} style={[styles.fechar, CURSOR_WEB]} accessibilityRole="button">
              {({ hovered }: any) => <Text style={[styles.fecharTexto, hovered && { color: '#fff' }]}>Fechar</Text>}
            </Pressable>
          </ScrollView>
        </View>
        </LinearGradient>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(5, 3, 4, 0.8)', justifyContent: 'center', alignItems: 'center', padding: 14 },
  moldura: {
    width: '100%', maxWidth: 610, maxHeight: '92%',
    borderRadius: 26, padding: 1.5,
    boxShadow: '0 0 30px 3px rgba(255, 46, 121, 0.28)',
  },
  caixa: {
    flexShrink: 1,
    backgroundColor: 'rgba(26, 19, 23, 0.97)',
    borderRadius: 25,
    paddingHorizontal: 34, paddingTop: 30, paddingBottom: 12,
  },
  caixaEstreita: { paddingHorizontal: 18, paddingTop: 24, borderRadius: 21 },
  xis: { position: 'absolute', top: 20, right: 22, zIndex: 2, padding: 4 },
  xisTexto: { color: '#B9A9B1', fontSize: 24 },

  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 24, paddingRight: 30 },
  coracao: {
    color: ROSA_NEON, fontSize: 38, lineHeight: 42,
    textShadowColor: 'rgba(255, 46, 121, 0.9)', textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 10,
  },
  titulo: {
    color: '#fff', fontSize: 34, fontWeight: 'bold',
    textShadowColor: SOMBRA_TITULO, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 14,
  },

  perfil: { flexDirection: 'row', alignItems: 'center', gap: 26 },
  perfilEstreito: { flexDirection: 'column', gap: 18 },
  fotoCaixa: { alignItems: 'center' },
  anel: {
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 3, borderColor: ROSA_NEON, boxShadow: '0 0 18px 2px rgba(255, 46, 121, 0.55)',
  },
  mudarFoto: {
    marginTop: -22, paddingHorizontal: 12, height: 30, borderRadius: 9, justifyContent: 'center',
    backgroundColor: 'rgba(20, 14, 18, 0.92)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  mudarFotoTexto: { color: '#fff', fontSize: 13, fontWeight: '600' },

  dados: { flex: 1, minWidth: 0, alignSelf: 'stretch', justifyContent: 'center' },
  nome: { color: '#fff', fontSize: 24, fontWeight: 'bold' },
  nick: { color: ROSA_NEON, fontSize: 16, fontWeight: '500' },
  detalhes: { color: '#C8B8C0', fontSize: 15.5, marginTop: 6 },
  email: { color: '#9A8A92', fontSize: 13.5, marginTop: 4 },
  editar: {
    alignSelf: 'flex-start', marginTop: 14, paddingHorizontal: 14, height: 34, borderRadius: 8, justifyContent: 'center',
    backgroundColor: 'rgba(22, 101, 52, 0.35)', borderWidth: 1, borderColor: 'rgba(74, 222, 128, 0.55)',
  },
  editarRealce: { borderColor: '#4ADE80', boxShadow: '0 0 12px rgba(74, 222, 128, 0.45)' },
  editarTexto: { color: '#4ADE80', fontSize: 14, fontWeight: '600' },
  campo: { marginBottom: 10 },
  botoesEdicao: { flexDirection: 'row', gap: 10, marginTop: 4 },
  aviso: { color: '#FFB800', textAlign: 'center', marginTop: 14 },

  sair: { marginTop: 22 },
  fechar: { alignSelf: 'center', paddingVertical: 14, paddingHorizontal: 24 },
  fecharTexto: { color: '#B9A9B1', fontSize: 16 },
});
