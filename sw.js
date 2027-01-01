// Offline-Modus: hält eine Kopie der App auf dem Gerät.
// Mit Internet kommt immer die neueste Version. Ohne oder mit sehr langsamem Internet kommt die Kopie.
// Nach einem neuen Icon die Zahl erhöhen, index.html erneuert sich von selbst.
const NAME = 'trainingsplan-', CACHE = NAME + '1';
const ROOT = new URL('./', self.location).href;
const ICONS = ['icon-180.png', 'icon-512.png'].map(f => ROOT + f);
const WAIT = 1500;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll([ROOT, ...ICONS].map(u => new Request(u, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // Nur eigene alte Kopien löschen: andere Seiten unter derselben Adresse haben auch welche
    for (const k of await caches.keys()) if (k.startsWith(NAME) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// Erst wenn die Seite ganz da ist, ersetzt sie die Kopie
async function fresh() {
  const r = await fetch(ROOT, { cache: 'no-cache' });
  if (!r.ok || r.redirected) throw new Error('Antwort ' + r.status);
  const body = await r.arrayBuffer();
  const page = () => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  try { await (await caches.open(CACHE)).put(ROOT, page()); } catch {}
  return page();
}

async function page(net) {
  const kept = await caches.match(ROOT);
  if (!kept) return net;
  const late = new Promise(ok => setTimeout(ok, WAIT, kept));
  return Promise.race([net.catch(() => kept), late]);
}

async function icon(url) {
  const kept = await caches.match(url);
  if (kept) return kept;
  const r = await fetch(url);
  if (r.ok) { try { await (await caches.open(CACHE)).put(url, r.clone()); } catch {} }
  return r;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url.split(/[?#]/)[0];
  if (e.request.mode === 'navigate' && (url === ROOT || url === ROOT + 'index.html')) {
    const net = fresh();
    e.waitUntil(net.catch(() => {}));
    e.respondWith(page(net));
  } else if (ICONS.includes(url)) e.respondWith(icon(url));
});
