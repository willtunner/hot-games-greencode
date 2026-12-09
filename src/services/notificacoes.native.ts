// Versão CELULAR (Android/iOS)
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { supabase } from '../lib/supabase';
import type { Acao, Permissao } from './notificacoes';

const CATEGORIA = 'convite_partida';
let tokenAtual: string | null = null;
const tratadas = new Set<string>();

// Avisos de vez já mostrados (o do servidor e o local têm a mesma "chave": aparece só um)
const vezesMostradas = new Set<string>();

Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    const d = n.request.content.data as any;
    if (d?.tipo === 'vez' && d?.chave) {
      const repetido = vezesMostradas.has(d.chave) && n.request.identifier !== d.chave;
      vezesMostradas.add(d.chave);
      if (repetido) return { shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: false, shouldShowList: false };
    }
    return { shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true };
  },
});

// Roda uma única vez, mesmo que seja chamada de vários lugares ao mesmo tempo.
// Nunca rejeita: uma falha aqui não pode impedir o registro do push.
let preparacao: Promise<void> | null = null;

const preparar = (): Promise<void> => {
  if (!preparacao) {
    preparacao = (async () => {
      if (Platform.OS === 'android') {
        try {
          await Notifications.setNotificationChannelAsync('convites', {
            name: 'Convites de partida',
            importance: Notifications.AndroidImportance.MAX,
            // Todos os campos definidos: evita null no lado nativo do Android
            sound: 'default',
            enableVibrate: true,
            vibrationPattern: [0, 250, 250, 250],
            enableLights: true,
            lightColor: '#e91e63',
            showBadge: false,
            bypassDnd: false,
            lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
          });
        } catch (error) {
          console.warn('Canal de notificação não criado:', error);
        }
      }

      try {
        await Notifications.setNotificationCategoryAsync(CATEGORIA, [
          { identifier: 'aceitar', buttonTitle: 'Aceitar', options: { opensAppToForeground: true } },
          { identifier: 'recusar', buttonTitle: 'Recusar', options: { opensAppToForeground: true } },
        ]);
      } catch (error) {
        console.warn('Categoria de notificação não criada:', error);
      }
    })();
  }
  return preparacao;
};

export const estadoPermissao = (): Permissao => 'granted'; // pedida automaticamente
export const pedirPermissao = async (): Promise<Permissao> => 'granted';

export const iniciarNotificacoes = (aoResponder: (conviteId: string, acao: Acao) => void) => {
  const tratar = (r: Notifications.NotificationResponse | null) => {
    const id = r?.notification.request.content.data?.conviteId as string | undefined;
    if (!r || !id) return;
    const chave = `${id}:${r.actionIdentifier}`;
    if (tratadas.has(chave)) return;
    tratadas.add(chave);
    const acao = r.actionIdentifier;
    aoResponder(id, acao === 'aceitar' || acao === 'recusar' ? acao : 'abrir');
  };
  preparar();
  const sub = Notifications.addNotificationResponseReceivedListener(tratar);
  Notifications.getLastNotificationResponseAsync().then(tratar).catch(console.error); // app estava fechado
  return () => sub.remove();
};

export const registrarDispositivo = async () => {
  try {
    await preparar();
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    const { error } = await supabase.rpc('salvar_push_token', { p_token: token });
    if (error) throw error;
    tokenAtual = token;
    // Também na tabela dos avisos de vez (sql/push-vez.sql): push com o app fechado
    const r = await supabase.rpc('salvar_inscricao_push', { p_tipo: 'expo', p_destino: token, p_dados: null });
    if (r.error) console.warn('Aviso de vez com o app fechado indisponível (rode sql/push-vez.sql):', r.error.message);
  } catch (error) {
    console.warn('Push remoto indisponível neste aparelho:', error);
  }
};

export const removerDispositivo = async () => {
  if (!tokenAtual) return;
  await supabase.rpc('remover_push_token', { p_token: tokenAtual });
  await supabase.rpc('remover_inscricao_push', { p_destino: tokenAtual });
  tokenAtual = null;
};

// Com push remoto ativo o servidor já envia; sem ele, mostra um aviso local (app aberto)
export const mostrarConvite = async (c: { id: string; nome: string }) => {
  if (tokenAtual) return;
  await preparar(); // garante canal e categoria antes de agendar
  await Notifications.scheduleNotificationAsync({
    identifier: c.id,
    content: {
      title: 'Convite para partida',
      body: `${c.nome} está convidando você para uma partida`,
      categoryIdentifier: CATEGORIA,
      data: { conviteId: c.id },
    },
    trigger: Platform.OS === 'android' ? { channelId: 'convites' } : null,
  });
};

export const fecharConvite = async (id: string) => {
  await Notifications.dismissNotificationAsync(id);
};

// ---------- Aviso de "sua vez de jogar" ----------
const vezesTratadas = new Set<string>();

// Toque na notificação de vez (inclusive com o app fechado): vai para a partida
export const iniciarAvisosVez = (aoAbrir: () => void) => {
  const tratar = (r: Notifications.NotificationResponse | null) => {
    const content = r?.notification.request.content;
    if (!r || content?.data?.tipo !== 'vez') return;
    const chave = r.notification.request.identifier;
    if (vezesTratadas.has(chave)) return;
    vezesTratadas.add(chave);
    aoAbrir();
  };
  preparar();
  const sub = Notifications.addNotificationResponseReceivedListener(tratar);
  Notifications.getLastNotificationResponseAsync().then(tratar).catch(console.error);
  return () => sub.remove();
};

export const mostrarAvisoVez = async (a: { id: string; titulo: string; corpo: string }) => {
  if (vezesMostradas.has(a.id)) return; // o push do servidor já mostrou
  // Com o app em segundo plano e push remoto ativo, quem avisa é o servidor
  if (tokenAtual && AppState.currentState !== 'active') return;
  vezesMostradas.add(a.id);
  await preparar();
  await Notifications.scheduleNotificationAsync({
    identifier: a.id,
    content: { title: a.titulo, body: a.corpo, data: { tipo: 'vez', chave: a.id } },
    trigger: Platform.OS === 'android' ? { channelId: 'convites' } : null,
  });
};
