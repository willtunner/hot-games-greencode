import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../lib/supabase';
import { Amizade, FriendService } from '../services/FriendService';
import { PresenceService } from '../services/PresenceService';

export function useAmizades(userId: string | null) {
  const [relacoes, setRelacoes] = useState<Amizade[]>([]);
  const [erro, setErro] = useState('');
  // true depois da primeira consulta (para mostrar "carregando" em vez de "nenhum amigo")
  const [carregado, setCarregado] = useState(false);
  const ultimaCarga = useRef(0);
  const online = useSyncExternalStore(
    PresenceService.assinarOnline,
    PresenceService.obterOnline,
    PresenceService.obterOnline,
  );

  const recarregar = useCallback(async () => {
    const carga = ++ultimaCarga.current; // ignora respostas antigas que cheguem atrasadas
    if (!userId) {
      setRelacoes([]);
      setErro('');
      setCarregado(true);
      return;
    }
    try {
      const lista = await FriendService.listar(userId);
      if (carga !== ultimaCarga.current) return;
      setRelacoes(lista);
      setErro('');
      setCarregado(true);
    } catch (error: any) {
      if (carga === ultimaCarga.current) {
        setErro(error.message);
        setCarregado(true);
      }
    }
  }, [userId]);

  useEffect(() => {
    PresenceService.iniciar();
    setRelacoes([]);
    setCarregado(false);
    recarregar();
    if (!userId) return;

    // Tempo real: o RLS garante que INSERT/UPDATE só chegam para os envolvidos
    const canal = supabase
      .channel(`amizades-${userId}-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, () => {
        recarregar();
      })
      .subscribe((status) => {
        // Recarrega ao conectar/reconectar para não perder nada
        if (status === 'SUBSCRIBED') recarregar();
      });

    // Aviso direto da outra pessoa (reforço do tempo real do banco)
    const pararAviso = PresenceService.aoReceberAviso(recarregar);

    // Recarrega quando o app volta do segundo plano
    const appState = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') recarregar();
    });

    return () => {
      appState.remove();
      pararAviso();
      supabase.removeChannel(canal);
    };
  }, [userId, recarregar]);

  const enviar = async (friendId: string) => {
    if (!userId) return;
    await FriendService.enviarPedido(userId, friendId);
    PresenceService.avisarAmizade(friendId);
  };

  const aceitar = async (relacao: Amizade) => {
    await FriendService.aceitarPedido(relacao.id);
    ultimaCarga.current++; // descarta cargas iniciadas antes do aceite
    // Move para "Amigos" na hora, sem esperar a próxima consulta
    setRelacoes(lista => lista.map(r => r.id === relacao.id ? { ...r, status: 'accepted' } : r));
    PresenceService.avisarAmizade(relacao.outro.id);
  };

  const apagar = async (relacao: Amizade) => {
    await FriendService.apagar(relacao.id);
    ultimaCarga.current++;
    setRelacoes(lista => lista.filter(r => r.id !== relacao.id));
    PresenceService.avisarAmizade(relacao.outro.id);
  };

  return {
    online,
    enviar,
    aceitar,
    apagar,
    amigos: relacoes.filter(r => r.status === 'accepted'),
    recebidos: relacoes.filter(r => r.status === 'pending' && r.friend_id === userId),
    enviados: relacoes.filter(r => r.status === 'pending' && r.user_id === userId),
    relacoes,
    erro,
    carregado,
    recarregar,
  };
}