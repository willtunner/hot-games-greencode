// Trata os botões da notificação no navegador
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const mensagem = {
    tipo: 'convite',
    conviteId: event.notification.data?.conviteId,
    acao: event.action || 'abrir',
  };
  event.waitUntil((async () => {
    const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (janelas.length === 0) return self.clients.openWindow('/');
    janelas.forEach((j) => j.postMessage(mensagem));
    return janelas[0].focus();
  })());
});