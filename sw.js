/* Jarvis Finance — service worker do app do iPhone (2.0).
   1) Abre mesmo sem internet: guarda os arquivos do app (só do próprio site; nunca dados nem chamadas ao GitHub ou à IA).
      Com internet, sempre busca a versão nova primeiro.
   2) Mostra as notificações que o Jarvis do computador manda (Web Push). */
const VERSAO = '2.2.0';
const CACHE = 'jarvis-app-' + VERSAO;
const BASE = ['./', 'index.html', 'estilo.css', 'core.js', 'sync.js', 'agente.js', 'contas.js', 'ui-contas.js', 'ui-hoje.js', 'ui.js', 'icone-180.png', 'manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(BASE.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('jarvis-app-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin) return; // GitHub, IA, clima: sempre direto na internet
  e.respondWith(
    fetch(r).then(resp => {
      if (resp && resp.ok && resp.type === 'basic') { const copia = resp.clone(); caches.open(CACHE).then(c => c.put(r, copia)).catch(() => {}); }
      return resp;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(x => x || (r.mode === 'navigate' ? caches.match('index.html') : undefined)).then(x => x || Response.error()))
  );
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { titulo: 'Jarvis', texto: e.data ? e.data.text() : '' }; }
  const opcoes = { body: String(d.texto || ''), icon: 'icone-180.png', badge: 'icone-180.png', data: { url: String(d.url || './') } };
  if (d.tag) opcoes.tag = String(d.tag);
  e.waitUntil(self.registration.showNotification(String(d.titulo || 'Jarvis'), opcoes));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const alvo = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.startsWith(self.registration.scope) && 'focus' in w) return w.focus();
    return self.clients.openWindow ? self.clients.openWindow(alvo) : null;
  }));
});
