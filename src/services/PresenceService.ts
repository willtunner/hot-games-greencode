import { RealtimeChannel } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { supabase } from '../lib/supabase';

// Um único canal para o app inteiro: continua ativo mesmo ao trocar de tela
let canal: RealtimeChannel | null = null;
let usuarioAtual: string | null = null;
let iniciado = false;
let fila: Promise<unknown> = Promise.resolve();
let online: ReadonlySet<string> = new Set();

const ouvintesOnline = new Set<() => void>();
const ouvintesAmizade = new Set<() => void>();
const ouvintesConvite = new Set<() => void>();

const publicar = (ids: string[]) => {
  online = new Set(ids);
  ouvintesOnline.forEach(f => f());
};

// No celular, app em segundo plano = offline. Na web, aba aberta = online
const appVisivel = () => Platform.OS === 'web' || AppState.currentState !== 'background';

const conectar = async (userId: string | null) => {
  if (userId === usuarioAtual) return;
  usuarioAtual = userId;

  if (canal) {
    const antigo = canal;
    canal = null;
    await supabase.removeChannel(antigo);
  }
  publicar([]);
  if (!userId) return;

  const novo = supabase.channel('usuarios-online', { config: { presence: { key: userId } } });
  canal = novo;

  novo
    .on('presence', { event: 'sync' }, () => publicar(Object.keys(novo.presenceState())))
    .on('broadcast', { event: 'amizade' }, ({ payload }) => {
      if (payload?.para === userId) ouvintesAmizade.forEach(f => f());
    })
    .on('broadcast', { event: 'convite' }, ({ payload }) => {
      if (payload?.para === userId) ouvintesConvite.forEach(f => f());
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        if (appVisivel()) await novo.track({ desde: new Date().toISOString() });
      } else if (canal === novo) {
        publicar([]); // conexão caiu: não mostra status desatualizado
      }
    });
};

export const PresenceService = {
  iniciar: () => {
    if (iniciado) return;
    iniciado = true;

    // Dispara logo com a sessão atual e depois a cada login/logout
    supabase.auth.onAuthStateChange((_evento, session) => {
      const id = session?.user.id ?? null;
      // setTimeout evita chamar o Supabase de dentro do próprio callback de auth
      setTimeout(() => {
        fila = fila.then(() => conectar(id)).catch(console.error);
      }, 0);
    });

    AppState.addEventListener('change', (estado) => {
      if (Platform.OS === 'web' || !canal) return;
      if (estado === 'active') canal.track({ desde: new Date().toISOString() });
      if (estado === 'background') canal.untrack();
    });
  },

  assinarOnline: (f: () => void) => {
    ouvintesOnline.add(f);
    return () => { ouvintesOnline.delete(f); };
  },

  obterOnline: () => online,

  // Avisa a outra pessoa para recarregar a lista de amizades
  avisarAmizade: (para: string) => {
    canal?.send({ type: 'broadcast', event: 'amizade', payload: { para } });
  },

  // Convites e salas de jogo
  avisarConvite: (para: string) => {
    canal?.send({ type: 'broadcast', event: 'convite', payload: { para } });
  },

  aoReceberConvite: (f: () => void) => {
    ouvintesConvite.add(f);
    return () => { ouvintesConvite.delete(f); };
  },

  aoReceberAviso: (f: () => void) => {
    ouvintesAmizade.add(f);
    return () => { ouvintesAmizade.delete(f); };
  },
};