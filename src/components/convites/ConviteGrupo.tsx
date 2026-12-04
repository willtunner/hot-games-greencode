import React, { useCallback, useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { ConviteDeGrupo, GrupoService } from '../../services/GrupoService';
import { PresenceService } from '../../services/PresenceService';

// Convite para trisal ou casais: aparece em qualquer tela com o app aberto
export function ConviteGrupo() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [convite, setConvite] = useState<ConviteDeGrupo | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  const carregar = useCallback(async () => {
    if (!userId) return setConvite(null);
    try {
      setConvite((await GrupoService.meusConvites())[0] ?? null);
    } catch (error) {
      console.error('Erro ao buscar convite de grupo:', error);
    }
  }, [userId]);

  useEffect(() => {
    carregar();
    if (!userId) return;
    const parar = PresenceService.aoReceberConvite(carregar);
    const intervalo = setInterval(carregar, 5000);
    return () => { clearInterval(intervalo); parar(); };
  }, [userId, carregar]);

  const responder = async (aceitar: boolean) => {
    if (!convite) return;
    setOcupado(true);
    setErro('');
    try {
      await GrupoService.responder(convite.sala_id, aceitar);
      setConvite(null);
      if (aceitar) router.push({ pathname: '/grupo', params: { salaId: convite.sala_id } });
    } catch (error: any) {
      setErro(error.message);
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Modal visible={!!convite} transparent animationType="fade">
      <View style={styles.fundo}>
        <View style={styles.caixa}>
          <Text style={styles.titulo}>
            {convite?.de} convidou você para uma partida de {convite?.tipo === 'casais' ? 'Casais' : 'Trisal'}
          </Text>
          {!!erro && <Text style={styles.erro}>{erro}</Text>}
          <View style={styles.botoes}>
            <TouchableOpacity style={[styles.botao, { backgroundColor: '#e91e63' }]} onPress={() => responder(true)} disabled={ocupado}>
              <Text style={styles.txt}>Aceitar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.botao, { backgroundColor: '#444' }]} onPress={() => responder(false)} disabled={ocupado}>
              <Text style={styles.txt}>Rejeitar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center' },
  caixa: { backgroundColor: '#1E1E1E', padding: 24, borderRadius: 14, width: '90%', maxWidth: 400 },
  titulo: { color: '#fff', fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  erro: { color: '#ffb300', textAlign: 'center', marginTop: 10 },
  botoes: { flexDirection: 'row', gap: 12, marginTop: 20 },
  botao: { flex: 1, padding: 14, borderRadius: 10, alignItems: 'center' },
  txt: { color: '#fff', fontWeight: 'bold' },
});
