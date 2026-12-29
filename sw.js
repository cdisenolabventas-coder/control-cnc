/* Service worker OPCIONAL del Centro de Control CNC MX.
   Colócalo junto a index.html para que la app abra sin internet.
   Los datos nunca pasan por aquí: Google Drive y el inicio de sesión siempre van directo a la red. */
const CACHE = 'ccmx-shell-v7';
const SHELL = ['./', './index.html', './simulador.html', './envios.html', './herramientas/tablas-charcuteria.html', './herramientas/cajas-mdf-laser.html', './herramientas/caja-vino.html', './herramientas/letreros-luminosos.html', './herramientas/vectorizador-cnc.html', './herramientas/muebles-parametricos.html', './herramientas/costillas-cnc.html',
  'https://cdn.tailwindcss.com',
  'https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js'];

const LIBRERIAS = ['cdn.tailwindcss.com', 'unpkg.com', 'cdn.jsdelivr.net', 'cdnjs.cloudflare.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u =>
    fetch(u, { mode: u.includes('unpkg.com') ? 'cors' : u.startsWith('http') ? 'no-cors' : 'same-origin' }).then(r => c.put(u, r)).catch(() => {})
  ))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/googleapis\.com|accounts\.google\.com|gstatic\.com/.test(url.hostname)) return; // siempre red
  // Página: red primero (para recibir actualizaciones), caché si no hay conexión
  // Páginas (app y simuladores en iframe o pestaña): siempre red primero, sin caché del navegador,
  // para que cada actualización publicada llegue también al celular. Sin conexión: la última copia.
  const pagina = e.request.mode === 'navigate' || e.request.destination === 'iframe' || /\.html?$/.test(url.pathname) || url.pathname.endsWith('/');
  if (pagina && url.origin === location.origin) {
    const key = url.pathname.endsWith('/') ? './index.html' : '.' + url.pathname.slice(url.pathname.lastIndexOf('/'));
    e.respondWith(fetch(e.request, { cache: 'no-store' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(key, cp)); } return r; })
      .catch(() => caches.match(key).then(h => h || caches.match('./index.html'))));
    return;
  }
  // Solo se guardan librerías fijas y archivos de este sitio. Facturas, tipo de cambio y cualquier
  // otro servicio van siempre a la red: nunca quedan copias en el dispositivo ni datos viejos.
  if (url.origin !== location.origin && !LIBRERIAS.includes(url.hostname)) return;
  // Librerías: caché primero
  // Si la página pide la librería con verificación de integridad (modo cors), una copia opaca no sirve: se va a la red.
  e.respondWith(caches.match(e.request).then(hit => (hit && !(e.request.mode === 'cors' && hit.type === 'opaque')) ? hit : fetch(e.request).then(r => {
    if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  })));
});
