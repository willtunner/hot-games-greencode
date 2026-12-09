// Versão WEB (Windows/navegador). No celular o Metro usa notificacoes.native.ts
export type Acao = 'aceitar' | 'recusar' | 'abrir';
export type Permissao = 'default' | 'granted' | 'denied' | 'unsupported';

const suportado = () =>
  typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;

// Devolve null se o public/sw-convites.js não for encontrado
const registro = async (): Promise<any> => {
  try {
    await navigator.serviceWorker.register('/sw-convites.js');
    return await navigator.serviceWorker.ready;
  } catch (error) {
    console.warn('Notificação sem botões: confira o arquivo public/sw-convites.js na raiz do projeto.', error);
    return null;
  }
};

const simples = new Map<string, any>(); // notificações criadas sem o service worker

export const estadoPermissao = (): Permissao =>
  suportado() ? (window as any).Notification.permission : 'unsupported';

// Precisa ser chamado a partir de um clique do usuário
export const pedirPermissao = async (): Promise<Permissao> => {
  if (!suportado()) return 'unsupported';
  return (window as any).Notification.requestPermission();
};

export const iniciarNotificacoes = (aoResponder: (conviteId: string, acao: Acao) => void) => {
  if (!suportado()) return () => {};
  const ouvir = (e: any) => {
    if (e.data?.tipo === 'convite') aoResponder(e.data.conviteId, e.data.acao);
  };
  navigator.serviceWorker.addEventListener('message', ouvir);
  registro();
  return () => navigator.serviceWorker.removeEventListener('message', ouvir);
};

// ---------- Web Push: avisos com o site fechado ----------
// Chave PÚBLICA do Web Push (pode ficar no código; a privada fica só nos segredos da Edge Function).
// Se existir EXPO_PUBLIC_VAPID_PUBLIC_KEY no .env, ela tem prioridade.
const VAPID_PUBLICA = process.env.EXPO_PUBLIC_VAPID_PUBLIC_KEY
  || 'BP6c_kyK12zczur3ouGEasl2IS13qX2Fxmun6KYZJNH07kUHG8z5QP2JhBJmVl8jGLC7LhY2Av4tMvr0QXcdDOs';
let destinoAtual: string | null = null;

const chaveEmBytes = (base64: string) => {
  const b64 = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const bruto = atob(b64);
  return Uint8Array.from(bruto, (c) => c.charCodeAt(0));
};

// Inscreve este navegador para receber push mesmo com o site fechado (precisa da permissão concedida)
export const registrarDispositivo = async () => {
  try {
    if (!suportado() || estadoPermissao() !== 'granted') return;
    if (!VAPID_PUBLICA) {
      console.warn('Push com o site fechado desativado: falta EXPO_PUBLIC_VAPID_PUBLIC_KEY no .env');
      return;
    }
    const reg = await registro();
    if (!reg?.pushManager) return;
    const inscricao = (await reg.pushManager.getSubscription())
      ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveEmBytes(VAPID_PUBLICA) }));
    const dados = inscricao.toJSON();
    const { supabase } = await import('../lib/supabase');
    const { error } = await supabase.rpc('salvar_inscricao_push', { p_tipo: 'web', p_destino: dados.endpoint, p_dados: dados });
    if (error) throw error;
    destinoAtual = dados.endpoint;
  } catch (error) {
    console.warn('Push do navegador indisponível:', error);
  }
};

// Ao sair da conta: este navegador para de receber os avisos dessa pessoa
export const removerDispositivo = async () => {
  if (!destinoAtual) return;
  const { supabase } = await import('../lib/supabase');
  await supabase.rpc('remover_inscricao_push', { p_destino: destinoAtual });
  destinoAtual = null;
};

export const mostrarConvite = async (c: { id: string; nome: string; foto?: string }) => {
  if (estadoPermissao() !== 'granted') return;
  const reg = await registro();
  const body = `${c.nome} está convidando você para uma partida`;

  if (!reg) {
    // Reserva: sem botões; o clique abre o app, onde estão Aceitar e Rejeitar
    const n = new (window as any).Notification('Convite para partida', { body, icon: c.foto, tag: c.id });
    n.onclick = () => { window.focus(); n.close(); };
    simples.set(c.id, n);
    return;
  }

  await reg.showNotification('Convite para partida', {
    body,
    icon: c.foto,
    tag: c.id,
    requireInteraction: true,
    data: { conviteId: c.id },
    actions: [
      { action: 'aceitar', title: 'Aceitar' },
      { action: 'recusar', title: 'Recusar' },
    ],
  });
};

export const fecharConvite = async (id: string) => {
  if (!suportado()) return;
  simples.get(id)?.close();
  simples.delete(id);
  const reg = await registro();
  if (!reg) return;
  (await reg.getNotifications({ tag: id })).forEach((n: any) => n.close());
};

// ---------- Aviso de "sua vez de jogar" ----------
let aoAbrirVez: (() => void) | null = null;

// Clique na notificação de vez: o app vai para a partida
export const iniciarAvisosVez = (aoAbrir: () => void) => {
  aoAbrirVez = aoAbrir;
  if (!suportado()) return () => { aoAbrirVez = null; };
  const ouvir = (e: any) => { if (e.data?.tipo === 'vez') aoAbrirVez?.(); };
  navigator.serviceWorker.addEventListener('message', ouvir);
  registro();
  return () => {
    navigator.serviceWorker.removeEventListener('message', ouvir);
    aoAbrirVez = null;
  };
};

export const mostrarAvisoVez = async (a: { id: string; titulo: string; corpo: string }) => {
  if (estadoPermissao() !== 'granted') return;
  const reg = await registro();
  if (!reg) {
    const n = new (window as any).Notification(a.titulo, { body: a.corpo, tag: a.id });
    n.onclick = () => { window.focus(); n.close(); aoAbrirVez?.(); };
    return;
  }
  await reg.showNotification(a.titulo, { body: a.corpo, tag: a.id, data: { tipo: 'vez' } });
};
