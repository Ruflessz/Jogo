const CACHE = 'mare-argentea-app';
const ARQUIVOS = ['./', 'index.html', 'manifest.json', 'estilo.css', 'bodoni.woff2',
  'strings.js', 'constantes.js', 'personagens.js', 'graficos.js', 'nuvem.js', 'sistemas.js', 'sistemas.css', 'menu-mare.css', 'menu-mare.js', 'golla3d.js', 'golla.glb', 'jogo.js',
  'icon-192.png', 'icon-512.png',
  'bungee-latin-400-normal.woff2',
  'barlow-semi-condensed-latin-600-normal.woff2', 'barlow-semi-condensed-latin-700-normal.woff2', 'barlow-semi-condensed-latin-700-italic.woff2',
  'sons.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => (k.startsWith('marinheira-') || k.startsWith('mare-')) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.endsWith('/config.json') || /supabase\.(co|in)$/.test(url.hostname)) return;
  const local = url.origin === location.origin;
  if (!local && !/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const salvo = await cache.match(e.request, { ignoreSearch: local });
    const rede = fetch(e.request, local ? { cache: 'no-cache' } : {}).then(r => {
      if (r.ok || r.type === 'opaque') cache.put(e.request, r.clone());
      return r;
    });
    if (!salvo) return rede;
    if (!local) { rede.catch(() => {}); return salvo; }
    return Promise.race([rede, new Promise((_, x) => setTimeout(x, 4000))]).catch(() => salvo);
  })());
});
