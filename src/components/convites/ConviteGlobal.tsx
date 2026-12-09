import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { Convite, ConviteService } from '../../services/ConviteService';
import { PresenceService } from '../../services/PresenceService';
import { Perfil, ProfileService } from '../../services/ProfileService';
import { ConviteRecebidoModal } from './ConviteRecebidoModal';
import {
  Acao, Permissao, estadoPermissao, fecharConvite, iniciarNotificacoes,
  mostrarConvite, pedirPermissao, registrarDispositivo,
} from '../../services/notificacoes';

// Fica no layout raiz: o convite aparece em qualquer tela
export function ConviteGlobal() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [convite, setConvite] = useState<Convite | null>(null);
  const [remetente, setRemetente] = useState<Perfil | null>(null);
  const [mensagem, setMensagem] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const ultimaCarga = useRef(0);
  const notificado = useRef<string | null>(null);
  const [permissao, setPermissao] = useState<Permissao>(estadoPermissao());
  const [resposta, setResposta] = useState<{ id: string; acao: Acao } | null>(null);
  const enviado = useSyncExternalStore(
    ConviteService.assinarEnviado, ConviteService.obterEnviado, ConviteService.obterEnviado,
  );

  // Leva o jogador para "Quem vai jogar?" já com a sala
  const pathname = usePathname();
  const caminho = useRef(pathname);
  caminho.current = pathname;
  const irParaSala = useCallback((tipo: string, salaId: string) => {
    const pathname = tipo === 'trisal' ? '/trio/participantes' as const
      : tipo === 'casais' ? '/grupo' as const : '/casal/participantes' as const;
    const destino = { pathname, params: { tipo, salaId } };
    if (caminho.current === pathname) router.replace(destino);
    else router.push(destino);
  }, [router]);

  useEffect(() => {
    PresenceService.iniciar();
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setUserId(session?.user.id ?? null));
    const parar = iniciarNotificacoes((id, acao) => setResposta({ id, acao }));
    return () => { data.subscription.unsubscribe(); parar(); };
  }, []);

  useEffect(() => {
    if (userId) registrarDispositivo();
  }, [userId]);

  const carregar = useCallback(async () => {
    const carga = ++ultimaCarga.current;
    try {
      const pendente = userId ? await ConviteService.pendenteParaMim() : null;
      // Quem convidou (foto, nome, idade, gênero...): vem do banco com segurança, mesmo sem acesso direto ao perfil
      const perfil = pendente?.de ? await ProfileService.perfilDeQuemConvidou(pendente.de) : null;
      if (carga !== ultimaCarga.current) return;
      setConvite(pendente);
      setRemetente(perfil);

      if (notificado.current && notificado.current !== pendente?.id) {
        fecharConvite(notificado.current).catch(console.error);
        notificado.current = null;
      }
      if (pendente && notificado.current !== pendente.id) {
        notificado.current = pendente.id;
        mostrarConvite({
          id: pendente.id,
          nome: perfil?.nome || perfil?.nickname || 'Um amigo',
          foto: perfil?.avatar_url,
        }).catch(console.error);
      }
    } catch (error) {
      console.error('Erro ao buscar convite:', error);
    }
  }, [userId]);

  useEffect(() => {
    setMensagem('');
    carregar();
    if (!userId) return;
    const canal = supabase
      .channel(`meus-convites-${userId}-${Date.now()}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'convites_partida', filter: `para=eq.${userId}` },
        () => carregar())
      .subscribe((status) => { if (status === 'SUBSCRIBED') carregar(); });
    const pararAviso = PresenceService.aoReceberConvite(carregar);
    const appState = AppState.addEventListener('change', (e) => { if (e === 'active') carregar(); });
    const reserva = setInterval(carregar, 5000); // caso o tempo real falhe
    return () => {
      clearInterval(reserva);
      pararAviso();
      appState.remove();
      supabase.removeChannel(canal);
    };
  }, [userId, carregar]);

  // Quem convidou: quando o amigo aceita, vai para a sala, esteja onde estiver
  useEffect(() => {
    if (!userId || !enviado) return;
    let ativo = true;
    const verificar = async () => {
      const c = await ConviteService.obter(enviado);
      if (!ativo || !c || c.status === 'pending') return;
      ativo = false;
      ConviteService.limparEnviado();
      if (c.status === 'accepted' && c.sala_id) irParaSala(c.tipo, c.sala_id);
    };
    const parar = ConviteService.observarConvite(enviado, verificar);
    return () => { ativo = false; parar(); };
  }, [userId, enviado, irParaSala]);

  const responder = async (aceitar: boolean, alvo: Convite | null = convite) => {
    if (!alvo) return;
    setOcupado(true);
    setMensagem('');
    try {
      const salaId = await ConviteService.responder(alvo, aceitar);
      fecharConvite(alvo.id).catch(console.error);
      ultimaCarga.current++;
      setConvite(null);
      if (salaId) irParaSala(alvo.tipo, salaId);
    } catch (error: any) {
      setMensagem(error.message);
    } finally {
      setOcupado(false);
    }
  };

  // Botões Aceitar / Recusar da notificação
  useEffect(() => {
    if (!userId || !resposta) return;
    const { id, acao } = resposta;
    setResposta(null);
    if (acao === 'abrir') { carregar(); return; }
    ConviteService.obter(id).then((c) => {
      if (c?.status === 'pending' && c.para === userId) responder(acao === 'aceitar', c);
    }).catch(console.error);
  }, [userId, resposta]);

  const fechar = () => { setConvite(null); setMensagem(''); };

  return (
    <>
    {!!userId && permissao === 'default' && (
      <TouchableOpacity style={styles.ativar} onPress={async () => {
        const p = await pedirPermissao();
        setPermissao(p);
        if (p === 'granted') registrarDispositivo(); // push com o site fechado
      }}>
        <Text style={styles.txt}>🔔 Ativar notificações</Text>
      </TouchableOpacity>
    )}
    <ConviteRecebidoModal
      visivel={!!convite}
      remetente={remetente}
      complemento={convite?.tipo === 'trisal' ? ' de Trio' : convite?.tipo === 'casais' ? ' de Casais' : ''}
      mensagem={mensagem}
      ocupado={ocupado}
      onAceitar={() => responder(true)}
      onRejeitar={() => responder(false)}
      onFechar={fechar}
    />
    </>
  );
}

const styles = StyleSheet.create({
  ativar: { position: 'absolute', bottom: 16, alignSelf: 'center', backgroundColor: '#e91e63', paddingVertical: 10, paddingHorizontal: 18, borderRadius: 20, zIndex: 100, elevation: 10 },
  txt: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});