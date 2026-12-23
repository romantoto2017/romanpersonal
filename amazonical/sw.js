// Deja el juego guardado en el teléfono: con internet busca la última versión, sin internet usa la guardada.
const CAJA = 'amazonical-3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith('amazonical-') && k !== CAJA).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.status === 200) { const c = r.clone(); e.waitUntil(caches.open(CAJA).then((k) => k.put(u.origin + u.pathname, c)).catch(() => {})); } return r; }).catch(() => caches.match(u.origin + u.pathname).then((r) => r || Response.error())));
});
// La primera vez la página carga antes que este archivo: cuando termina, le manda la lista de lo que usó.
self.addEventListener('message', (e) => e.waitUntil(caches.open(CAJA).then(async (k) => { for (const u of e.data) if (!(await k.match(u))) await k.add(u).catch(() => {}); })));
