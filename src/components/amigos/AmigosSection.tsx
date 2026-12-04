import React, { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useAmizades } from '../../hooks/useAmizades';
import { Amizade, FriendService, UsuarioBusca } from '../../services/FriendService';

interface Props {
  userId: string;
  amizades: ReturnType<typeof useAmizades>;
}

const imagemPadrao = (genero: string) =>
  genero === 'homem'
    ? 'https://cdn-icons-png.flaticon.com/512/4322/4322991.png'
    : 'https://cdn-icons-png.flaticon.com/512/4322/4322990.png';

function Linha({ usuario, online, children }:
  { usuario: UsuarioBusca; online?: boolean; children: React.ReactNode }) {
  return (
    <View style={styles.item}>
      <View style={styles.info}>
        <View>
          <Image source={{ uri: usuario.avatar_url || imagemPadrao(usuario.genero) }} style={styles.avatar} />
          {online && <View style={styles.pontoOnline} accessibilityLabel="Online" />}
        </View>
        <Text style={styles.nome} numberOfLines={1}>{usuario.nickname || usuario.nome}</Text>
      </View>
      <View style={styles.acoes}>{children}</View>
    </View>
  );
}

function Botao({ titulo, onPress, cor = '#e91e63', disabled = false }:
  { titulo: string; onPress: () => void; cor?: string; disabled?: boolean }) {
  return (
    <TouchableOpacity
      style={[styles.botao, { backgroundColor: cor, opacity: disabled ? 0.5 : 1 }]}
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={styles.txtBotao}>{titulo}</Text>
    </TouchableOpacity>
  );
}

export function AmigosSection({ userId, amizades }: Props) {
  const { amigos, recebidos, enviados, relacoes, erro, recarregar, online } = amizades;
  const [termo, setTermo] = useState('');
  const [resultados, setResultados] = useState<UsuarioBusca[]>([]);
  const [mensagem, setMensagem] = useState('');
  const [ocupado, setOcupado] = useState(false);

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
    if (!relacao) return <Botao titulo="+ Adicionar" onPress={() => enviar(usuario.id)} disabled={ocupado} />;
    if (relacao.status === 'accepted') return <Text style={styles.situacao}>Já é seu amigo</Text>;
    if (relacao.status === 'blocked') return <Text style={styles.situacao}>Indisponível</Text>;
    if (relacao.user_id === userId) return <Text style={styles.situacao}>Pedido enviado</Text>;
    return <Botao titulo="Aceitar" cor="#4CAF50" onPress={() => aceitar(relacao)} disabled={ocupado} />;
  };

  return (
    <View>
      {!!(mensagem || erro) && <Text style={styles.mensagem}>{mensagem || erro}</Text>}

      {recebidos.length > 0 && (
        <>
          <Text style={styles.titulo}>Pedidos de amizade ({recebidos.length})</Text>
          {recebidos.map(p => (
            <Linha key={p.id} usuario={p.outro}>
              <Botao titulo="Aceitar" cor="#4CAF50" onPress={() => aceitar(p)} disabled={ocupado} />
              <Botao titulo="Recusar" cor="#b71c1c" onPress={() => apagar(p)} disabled={ocupado} />
            </Linha>
          ))}
        </>
      )}

      <Text style={styles.titulo}>Adicionar amigo</Text>
      <View style={styles.busca}>
        <TextInput
          style={styles.input}
          placeholder="Nickname ou e-mail"
          placeholderTextColor="#999"
          autoCapitalize="none"
          autoCorrect={false}
          value={termo}
          onChangeText={(t) => { setTermo(t); setMensagem(''); setResultados([]); }}
          onSubmitEditing={buscar}
          returnKeyType="search"
        />
        <TouchableOpacity style={styles.btnBuscar} onPress={buscar} disabled={ocupado}>
          {ocupado ? <ActivityIndicator color="#fff" /> : <Text style={styles.txtBotao}>Buscar</Text>}
        </TouchableOpacity>
      </View>

      {resultados.map(u => (
        <Linha key={u.id} usuario={u}>{acaoDoResultado(u)}</Linha>
      ))}

      {enviados.length > 0 && (
        <>
          <Text style={styles.titulo}>Pedidos enviados</Text>
          {enviados.map(p => (
            <Linha key={p.id} usuario={p.outro}>
              <Botao titulo="Cancelar" cor="#555" onPress={() => apagar(p)} disabled={ocupado} />
            </Linha>
          ))}
        </>
      )}

      <Text style={styles.titulo}>Amigos</Text>
      {amigos.length > 0 ? (
        amigos.map(a => (
          <Linha key={a.id} usuario={a.outro} online={online.has(a.outro.id)}>
            <Botao titulo="Remover" cor="#b71c1c" onPress={() => apagar(a)} disabled={ocupado} />
          </Linha>
        ))
      ) : (
        <Text style={styles.vazio}>Nenhum amigo adicionado.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  titulo: { color: '#fff', fontSize: 20, fontWeight: 'bold', marginTop: 10, marginBottom: 10 },
  busca: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  input: { flex: 1, backgroundColor: '#121212', color: '#fff', padding: 10, borderRadius: 8, borderWidth: 1, borderColor: '#333' },
  btnBuscar: { backgroundColor: '#e91e63', paddingHorizontal: 15, justifyContent: 'center', borderRadius: 8 },
  mensagem: { color: '#ffb300', textAlign: 'center', marginBottom: 10 },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#2A2A2A', padding: 10, borderRadius: 8, marginBottom: 8, gap: 8 },
  info: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  pontoOnline: { position: 'absolute', right: -1, bottom: -1, width: 13, height: 13, borderRadius: 7, backgroundColor: '#4CAF50', borderWidth: 2, borderColor: '#2A2A2A' },
  nome: { color: '#fff', fontSize: 16, flexShrink: 1 },
  acoes: { flexDirection: 'row', gap: 6 },
  botao: { padding: 8, borderRadius: 6 },
  txtBotao: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  situacao: { color: '#aaa', fontSize: 13 },
  vazio: { color: '#aaa', fontStyle: 'italic', textAlign: 'center', marginBottom: 10 },
});