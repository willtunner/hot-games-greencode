// Trata os botões da notificação no navegador
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// Push do servidor (funciona com o site fechado): "sua vez de jogar"
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = {}; }
  event.waitUntil(self.registration.showNotification(d.titulo || 'Sua vez de jogar! 🔥', {
    body: d.corpo || 'Não deixe seu parceiro esfriar, sua vez de jogar',
    tag: d.tag, // mesma tag do aviso local: não aparece repetido
    data: { tipo: d.tipo || 'vez', url: d.url || '/game/HotGame' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // "Sua vez de jogar" abre a partida; convite abre o app com Aceitar/Recusar
  const ehVez = event.notification.data?.tipo === 'vez';
  const mensagem = ehVez
    ? { tipo: 'vez' }
    : { tipo: 'convite', conviteId: event.notification.data?.conviteId, acao: event.action || 'abrir' };
  event.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (janelas.length === 0) return self.clients.openWindow(ehVez ? '/game/HotGame' : '/');
    janelas.forEach((j) => j.postMessage(mensagem));
    return janelas[0].focus();
  })());
});