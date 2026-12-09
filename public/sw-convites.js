// Trata os botões da notificação no navegador
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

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