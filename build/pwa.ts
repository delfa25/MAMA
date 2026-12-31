import { createHash } from 'node:crypto'
import type { Plugin } from 'vite'

// Le manifeste de fichiers est produit à chaque build avec les noms hachés de Vite.
export function mamaPwa(): Plugin {
  return {
    name: 'mama-pwa',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = [...new Set([
        '/', '/index.html', '/manifest.webmanifest', '/mama-mark.svg',
        '/icons/mama-192.png', '/icons/mama-512.png', '/icons/mama-maskable-512.png',
        '/icons/apple-touch-icon.png', '/models/mama_self.glb',
        ...Object.keys(bundle).map((name) => '/' + name),
      ])]
      const version = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 12)
      const worker = `
const CACHE = 'mama-shell-${version}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
});
self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys
      .filter(key => key.startsWith('mama-shell-') && key !== CACHE)
      .map(key => caches.delete(key)))),
    self.clients.claim()
  ]));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.open(CACHE).then(cache => cache.match('/index.html'))));
    return;
  }
  if (FILES.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(request).then(hit => hit || fetch(request))));
  }
});
`
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker })
    },
  }
}
