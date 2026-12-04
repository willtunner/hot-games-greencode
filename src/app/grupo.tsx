import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAmizades } from '../hooks/useAmizades';
import { AuthService } from '../services/AuthService';
import { GrupoService, SalaGrupo, TipoGrupo } from '../services/GrupoService';
import { ParticipanteService } from '../services/ParticipanteService';
import { rotuloGenero } from './game/Avatar';

const FORMATOS = {
  trisal: { titulo: 'Trisal', vagas: 3, regra: 'São 3 pessoas.' },
  casais: { titulo: 'Casais', vagas: 4, regra: 'São 2 homens e 2 mulheres.' },
};

export default function Grupo() {
  const router = useRouter();
  const params = useLocalSearchParams<{ formato?: string; salaId?: string }>();
  const salaId = params.salaId || null;
  const [userId, setUserId] = useState<string | null>(null);
  const [dados, setDados] = useState<SalaGrupo | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const entrou = useRef(false);
  const { amigos } = useAmizades(userId);

  const tipo: TipoGrupo = dados?.sala.tipo ?? (params.formato === 'casais' ? 'casais' : 'trisal');
  const formato = FORMATOS[tipo];

  useEffect(() => {
    AuthService.obterUsuarioAtual().then(u => setUserId(u?.id ?? null)).catch(console.error);
  }, []);

  const carregar = useCallback(async () => {
    if (!salaId) return;
    try {
      const d = await GrupoService.obter(salaId);
      // Trios com formação definida têm tela própria
      if (d.sala.formacao) {
        router.replace({ pathname: '/trio/participantes', params: { salaId } });
        return;
      }
      setDados(d);
      if (d.sala.iniciada_em && !entrou.current) {
        entrou.current = true;
        await ParticipanteService.salvar(d.sala.dados_jogadores, d.sala.tipo);
        await ParticipanteService.salvarSala(d.sala.id, d.sala.criador_id);
        router.replace('/game/HotGame');
      }
    } catch (error: any) {
      setErro(error.message);
    }
  }, [salaId]);

  useEffect(() => {
    setDados(null);
    setErro('');
    entrou.current = false;
    if (!salaId) return;
    carregar();
    const intervalo = setInterval(carregar, 3000);
    return () => clearInterval(intervalo);
  }, [salaId, carregar]);

  const executar = async (acao: () => Promise<unknown>) => {
    setOcupado(true);
    setErro('');
    try {
      await acao();
      await carregar();
    } catch (error: any) {
      setErro(error.message);
    } finally {
      setOcupado(false);
    }
  };

  const criar = () => executar(async () => {
    const id = await GrupoService.criar(tipo);
    router.replace({ pathname: '/grupo', params: { salaId: id } });
  });

  const jogadores = dados?.sala.dados_jogadores ?? [];
  const convites = dados?.convites ?? [];
  const pendentes = convites.filter(c => c.status === 'pending');
  const souCriador = !!dados && dados.sala.criador_id === userId;
  const completa = jogadores.length === formato.vagas;

  // Amigos que ainda cabem na sala
  const disponiveis = amigos.map(a => a.outro).filter(a => {
    if (jogadores.some(j => j.id === a.id) || pendentes.some(c => c.user_id === a.id)) return false;
    if (jogadores.length + pendentes.length >= formato.vagas) return false;
    if (tipo !== 'casais') return true;
    const genero = a.genero?.toLowerCase();
    const ocupadas = [
      ...jogadores.map(j => j.genero),
      ...pendentes.map(c => amigos.find(x => x.outro.id === c.user_id)?.outro.genero),
    ].filter(g => g?.toLowerCase() === genero).length;
    return ocupadas < 2;
  });

  const botao = (texto: string, acao: () => void, desativado = false) => (
    <TouchableOpacity style={[styles.botao, (ocupado || desativado) && { opacity: 0.5 }]} onPress={acao} disabled={ocupado || desativado}>
      <Text style={styles.txtBotao}>{texto}</Text>
    </TouchableOpacity>
  );

  return (
    <ScrollView style={styles.tela} contentContainerStyle={styles.conteudo}>
      <View style={styles.largura}>
        <Text style={styles.titulo}>{formato.titulo}</Text>
        <Text style={styles.subtitulo}>{formato.regra}</Text>
        {!!erro && <Text style={styles.erro}>{erro}</Text>}

        {!salaId ? botao('Criar sala', criar) : !dados ? <ActivityIndicator color="#e91e63" /> : (
          <>
            <Text style={styles.secao}>Na sala ({jogadores.length}/{formato.vagas})</Text>
            {jogadores.map(j => (
              <View key={j.id} style={styles.linha}>
                <Text style={styles.nome}>{j.nickname}</Text>
                <Text style={styles.detalhe}>{rotuloGenero(j.genero)}</Text>
              </View>
            ))}

            {convites.map(c => (
              <View key={c.user_id} style={styles.linha}>
                <Text style={styles.nome}>{c.nickname}</Text>
                {souCriador ? (
                  <TouchableOpacity onPress={() => executar(() => GrupoService.cancelarConvite(salaId, c.user_id))}>
                    <Text style={styles.link}>{c.status === 'pending' ? 'Aguardando • Cancelar' : 'Recusou • Remover'}</Text>
                  </TouchableOpacity>
                ) : <Text style={styles.detalhe}>{c.status === 'pending' ? 'Aguardando' : 'Recusou'}</Text>}
              </View>
            ))}

            {souCriador && !completa && (
              <>
                <Text style={styles.secao}>Convidar amigos</Text>
                {disponiveis.map(a => (
                  <View key={a.id} style={styles.linha}>
                    <Text style={styles.nome}>{a.nickname || a.nome} • {rotuloGenero(a.genero)}</Text>
                    <TouchableOpacity onPress={() => executar(() => GrupoService.convidar(salaId, a.id))} disabled={ocupado}>
                      <Text style={styles.link}>Convidar</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {!disponiveis.length && <Text style={styles.subtitulo}>Nenhum amigo disponível para as vagas restantes.</Text>}
              </>
            )}

            {souCriador
              ? botao('Começar partida', () => executar(() => GrupoService.iniciar(salaId)), !completa)
              : <Text style={styles.subtitulo}>Aguardando quem criou a sala começar...</Text>}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#121212' },
  conteudo: { padding: 20, alignItems: 'center' },
  largura: { width: '100%', maxWidth: 500 },
  titulo: { fontSize: 28, color: '#fff', fontWeight: 'bold', textAlign: 'center' },
  subtitulo: { color: '#9a9a9a', textAlign: 'center', marginVertical: 10 },
  secao: { color: '#e91e63', fontWeight: 'bold', marginTop: 20, marginBottom: 8 },
  linha: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, backgroundColor: '#1E1E1E', padding: 14, borderRadius: 10, marginBottom: 8 },
  nome: { color: '#fff', fontWeight: 'bold', flexShrink: 1 },
  detalhe: { color: '#9a9a9a' },
  link: { color: '#e91e63', fontWeight: 'bold' },
  botao: { backgroundColor: '#e91e63', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 20 },
  txtBotao: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  erro: { color: '#ffb300', textAlign: 'center', marginVertical: 10 },
});
