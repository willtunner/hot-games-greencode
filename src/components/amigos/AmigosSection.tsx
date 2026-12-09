import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAmizades } from '../../hooks/useAmizades';
import { Amizade, FriendService, UsuarioBusca } from '../../services/FriendService';
import { AvatarNeon, BotaoPrincipalNeon, BuscaNeon, CURSOR_WEB, ROSA_NEON } from '../neon';

interface Props {
  userId: string;
  amizades: ReturnType<typeof useAmizades>;
}


// Linha de vidro: foto (com ponto verde se online), nome e ações à direita
function Linha({ usuario, online, children }:
  { usuario: UsuarioBusca; online?: boolean; children: React.ReactNode }) {
  return (
    <View style={styles.item}>
      <AvatarNeon uri={usuario.avatar_url} genero={usuario.genero} tamanho={34} anel={false} status={online ? 'online' : undefined} />
      <Text style={styles.nome} numberOfLines={1}>{usuario.nickname || usuario.nome}</Text>
      <View style={styles.acoes}>{children}</View>
    </View>
  );
}

type Tipo = 'perigo' | 'sucesso' | 'neutro' | 'rosa';

// Botão pequeno das linhas (Remover, Aceitar, Recusar...)
function BotaoMini({ titulo, onPress, tipo = 'perigo', disabled = false }:
  { titulo: string; onPress: () => void; tipo?: Tipo; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ hovered, pressed }: any) => [
        styles.mini, MINI[tipo], (hovered || pressed) && styles.miniRealce, disabled && { opacity: 0.5 }, CURSOR_WEB,
      ]}
    >
      <Text style={[styles.miniTexto, { color: COR_TEXTO[tipo] }]}>{titulo}</Text>
    </Pressable>
  );
}

export function AmigosSection({ userId, amizades }: Props) {
  const { amigos, recebidos, enviados, relacoes, erro, recarregar, online, carregado } = amizades;
  const [termo, setTermo] = useState('');
  const [resultados, setResultados] = useState<UsuarioBusca[]>([]);
  const [mensagem, setMensagem] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [verTodos, setVerTodos] = useState(false);

  // Mensagens na própria tela, pois Alert.alert não aparece na versão web
  const executar = async (acao: () => Promise<void>, sucesso?: string) => {
    setOcupado(true);
    setMensagem('');
    try {
      await acao();
      if (sucesso) setMensagem(sucesso);
    } catch (error: any) {
      setMensagem(error.message);
    } finally {
      await recarregar();
      setOcupado(false);
    }
  };

  const buscar = async () => {
    if (!termo.trim() || ocupado) return;
    setOcupado(true);
    setMensagem('');
    setResultados([]);
    try {
      const lista = await FriendService.buscarUsuario(termo);
      setResultados(lista);
      if (lista.length === 0) setMensagem('Amigo não encontrado.');
    } catch (error: any) {
      setMensagem(error.message);
    } finally {
      setOcupado(false);
    }
  };

  const enviar = (id: string) =>
    executar(async () => {
      await amizades.enviar(id);
      setResultados([]);
      setTermo('');
    }, 'Pedido de amizade enviado!');

  const aceitar = (r: Amizade) => executar(() => amizades.aceitar(r), 'Pedido aceito!');
  const apagar = (r: Amizade) => executar(() => amizades.apagar(r));

  const acaoDoResultado = (usuario: UsuarioBusca) => {
    const relacao = relacoes.find(r => r.outro.id === usuario.id);
    if (!relacao) return <BotaoMini titulo="+ Adicionar" tipo="rosa" onPress={() => enviar(usuario.id)} disabled={ocupado} />;
    if (relacao.status === 'accepted') return <Text style={styles.situacao}>Já é seu amigo</Text>;
    if (relacao.status === 'blocked') return <Text style={styles.situacao}>Indisponível</Text>;
    if (relacao.user_id === userId) return <Text style={styles.situacao}>Pedido enviado</Text>;
    return <BotaoMini titulo="Aceitar" tipo="sucesso" onPress={() => aceitar(relacao)} disabled={ocupado} />;
  };

  // Online primeiro; sem "Ver todos" aparecem só os online
  const ordenados = [...amigos].sort((a, b) =>
    Number(online.has(b.outro.id)) - Number(online.has(a.outro.id))
    || (a.outro.nickname || a.outro.nome || '').localeCompare(b.outro.nickname || b.outro.nome || ''));
  const amigosOnline = ordenados.filter(a => online.has(a.outro.id));
  const amigosVisiveis = verTodos ? ordenados : amigosOnline;

  // Até a primeira consulta terminar, não mostra "nenhum amigo" nem pedidos pela metade
  if (!carregado) {
    return (
      <View style={styles.carregando}>
        <ActivityIndicator color={ROSA_NEON} />
        <Text style={styles.situacao}>Carregando amigos...</Text>
      </View>
    );
  }

  return (
    <View>
      {recebidos.length > 0 && (
        <>
          <Text style={styles.titulo}>Pedidos de amizade ({recebidos.length})</Text>
          {recebidos.map(p => (
            <Linha key={p.id} usuario={p.outro}>
              <BotaoMini titulo="Aceitar" tipo="sucesso" onPress={() => aceitar(p)} disabled={ocupado} />
              <BotaoMini titulo="Recusar" onPress={() => apagar(p)} disabled={ocupado} />
            </Linha>
          ))}
        </>
      )}

      <Text style={styles.titulo}>Adicionar amigo</Text>
      <View style={styles.busca}>
        <BuscaNeon
          valor={termo}
          onChange={(t) => { setTermo(t); setMensagem(''); setResultados([]); }}
          onEnviar={buscar}
          placeholder="Nickname ou e-mail..."
          corIcone="#9A8A92"
          style={styles.campoBusca}
        />
        <BotaoPrincipalNeon titulo="Adicionar" iconeEsquerda="+" tamanho="sm" raio={12} onPress={buscar} carregando={ocupado} />
      </View>

      {!!(mensagem || erro) && <Text style={styles.mensagem}>{mensagem || erro}</Text>}

      {resultados.map(u => (
        <Linha key={u.id} usuario={u}>{acaoDoResultado(u)}</Linha>
      ))}

      {enviados.length > 0 && (
        <>
          <Text style={styles.titulo}>Pedidos enviados</Text>
          {enviados.map(p => (
            <Linha key={p.id} usuario={p.outro}>
              <BotaoMini titulo="Cancelar" tipo="neutro" onPress={() => apagar(p)} disabled={ocupado} />
            </Linha>
          ))}
        </>
      )}

      <View style={styles.tituloLinha}>
        <Text style={[styles.titulo, styles.tituloSemMargem]}>
          Amigos ({verTodos ? amigos.length : amigosOnline.length})
          {!verTodos && <Text style={styles.subtituloOnline}>  online</Text>}
        </Text>
        {amigos.length > 0 && (
          <Pressable onPress={() => setVerTodos(v => !v)} hitSlop={8} style={CURSOR_WEB} accessibilityRole="button">
            <Text style={styles.verTodos}>{verTodos ? 'Ver menos' : 'Ver todos'}</Text>
          </Pressable>
        )}
      </View>
      {amigosVisiveis.length > 0 ? (
        amigosVisiveis.map(a => (
          <Linha key={a.id} usuario={a.outro} online={online.has(a.outro.id)}>
            <BotaoMini titulo="Remover" onPress={() => apagar(a)} disabled={ocupado} />
          </Linha>
        ))
      ) : (
        <Text style={styles.vazio}>
          {amigos.length === 0 ? 'Nenhum amigo adicionado.' : 'Nenhum amigo online agora. Toque em "Ver todos" para ver os offline.'}
        </Text>
      )}
    </View>
  );
}

const MINI = StyleSheet.create({
  perigo: { backgroundColor: 'rgba(127, 29, 29, 0.55)', borderColor: 'rgba(239, 68, 68, 0.5)' },
  sucesso: { backgroundColor: 'rgba(22, 101, 52, 0.45)', borderColor: 'rgba(74, 222, 128, 0.5)' },
  neutro: { backgroundColor: 'rgba(255, 255, 255, 0.06)', borderColor: 'rgba(255, 255, 255, 0.2)' },
  rosa: { backgroundColor: 'rgba(255, 0, 85, 0.18)', borderColor: 'rgba(255, 46, 121, 0.7)' },
});
const COR_TEXTO: Record<Tipo, string> = { perigo: '#F87171', sucesso: '#4ADE80', neutro: '#D9CDD3', rosa: '#FF8FB5' };

const styles = StyleSheet.create({
  titulo: { color: '#fff', fontSize: 19, fontWeight: '600', marginTop: 18, marginBottom: 10 },
  tituloLinha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 10 },
  tituloSemMargem: { marginTop: 0, marginBottom: 0 },
  verTodos: { color: ROSA_NEON, fontSize: 14 },
  subtituloOnline: { color: '#4ADE80', fontSize: 14, fontWeight: '500' },
  busca: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  campoBusca: { flex: 1, height: 42, borderRadius: 10, paddingLeft: 12 },
  mensagem: { color: '#FFB800', textAlign: 'center', marginTop: 10 },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10,
    paddingVertical: 9, paddingHorizontal: 10, borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.04)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  nome: { flex: 1, color: '#fff', fontSize: 15.5, fontWeight: '500' },
  acoes: { flexDirection: 'row', gap: 6 },
  mini: { paddingHorizontal: 11, height: 28, borderRadius: 7, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  miniRealce: { boxShadow: '0 0 10px rgba(255, 46, 121, 0.35)' },
  miniTexto: { fontSize: 13, fontWeight: '600' },
  situacao: { color: '#9A8A92', fontSize: 13 },
  carregando: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingVertical: 28 },
  vazio: { color: '#9A8A92', fontStyle: 'italic', textAlign: 'center', marginBottom: 10 },
});
