/* Service worker do Marinheira (PWA)
   - App shell (index.html, manifest, ícones) em cache => o jogo abre offline.
   - index.html: responde do cache na hora e revalida em segundo plano; se o arquivo mudou no servidor,
     guarda a versão nova e avisa o jogo ("Nova versão disponível"). NÃO precisa mexer neste arquivo a cada atualização.
   - config.json NUNCA passa por aqui: o jogo cuida da própria cópia e lê a hora do servidor na resposta.
   - Fontes do Google: guardadas depois do 1º uso (o jogo fica com a mesma aparência offline). */

const VERSION = 'v1';                         // mude SÓ para forçar a limpeza total dos caches
const CACHE = 'marinheira-' + VERSION;
const SCOPE = self.registration.scope;        // funciona em subpasta (https://usuario.github.io/repositorio/)
const abs = p => new URL(p, SCOPE).href;
const INDEX = abs('index.html');
const SHELL = [INDEX, abs('manifest.json'), abs('icons/icon-192.png'), abs('icons/icon-512.png'),
  abs('icons/icon-maskable-512.png'), abs('icons/apple-touch-icon.png')];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map(async url => {
      try {
        const res = await fetch(new Request(url, { cache: 'reload' }));
        if (!res.ok) throw new Error(url + ' -> HTTP ' + res.status);
        await cache.put(url, res);
      } catch (err) { if (url === INDEX) throw err; }   // só o index.html é obrigatório
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k.startsWith('marinheira-') && k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    if (old.length) await notify();             // havia uma versão anterior rodando: avisa que tem coisa nova
  })());
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'check-update') e.waitUntil(revalidate().catch(() => {}));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (/\/config\.json$/.test(url.pathname)) return;          // config remoto: sempre direto na rede
    if (req.mode === 'navigate' || url.href.split(/[?#]/)[0] === INDEX) return e.respondWith(appShell(e));
    return e.respondWith(cacheFirst(req));
  }
  if (FONT_HOSTS.includes(url.hostname)) return e.respondWith(staleWhileRevalidate(e));
});

async function appShell(e) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(INDEX);
  if (cached) { e.waitUntil(revalidate().catch(() => {})); return cached; }
  try {
    const res = await fetch(INDEX, { cache: 'no-cache' });
    if (res.ok) await cache.put(INDEX, res.clone());
    return res;
  } catch (_) { return Response.error(); }
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(e) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(e.request);
  const net = fetch(e.request)
    .then(res => { if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone()); return res; })
    .catch(() => null);
  if (hit) { e.waitUntil(net); return hit; }
  return (await net) || Response.error();
}

// Busca o index.html no servidor (sempre revalidando); se for diferente do guardado, troca e avisa.
async function revalidate() {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(INDEX);
  const fresh = await fetch(INDEX, { cache: 'no-cache' });
  if (!fresh.ok) return;
  if (cached && await same(cached, fresh.clone())) return;
  await cache.put(INDEX, fresh.clone());
  if (cached) await notify();
}

async function same(a, b) {
  const ea = a.headers.get('etag'), eb = b.headers.get('etag');
  if (ea && eb && ea === eb) return true;       // ETag igual => idêntico; se diferir, confere o conteúdo (evita falso alarme)
  const [x, y] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()]);
  if (x.byteLength !== y.byteLength) return false;
  const [dx, dy] = (await Promise.all([crypto.subtle.digest('SHA-256', x), crypto.subtle.digest('SHA-256', y)])).map(d => new Uint8Array(d));
  return dx.every((v, i) => v === dy[i]);
}

async function notify() {
  for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage({ type: 'update-ready' });
}
