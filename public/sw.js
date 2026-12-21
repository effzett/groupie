// Groupie Service Worker: hält alle Dateien der App vor, damit sie ohne Netz läuft.
// Strategie „erst Speicher, dann still aktualisieren“ (stale-while-revalidate):
// Die App startet sofort aus dem Speicher – auch bei fehlendem oder sehr schwachem Empfang –
// und holt im Hintergrund die neueste Fassung für den nächsten Start.
// Pro Ordner (Scope) ein eigener Speicher, damit sich groupie/, groupie/test/ und groupie/test2/
// auf derselben Website nicht gegenseitig die Offline-Dateien löschen.
const PRAEFIX = 'groupie:' + self.registration.scope + ':';
const CACHE = PRAEFIX + 'v3';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest', './wortmarke.svg', './favicon.svg', './icon-192.png'])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PRAEFIX) && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // GroupieTour liegt im Unterordner tour/ und ist eine eigene App – nicht abfangen.
  if (new URL(req.url).pathname.startsWith(new URL('tour/', self.registration.scope).pathname)) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const gespeichert = await cache.match(req, { ignoreSearch: true });
      const ausNetz = fetch(req)
        .then((res) => { if (res.ok) cache.put(req, res.clone()); return res; })
        .catch(() => null);
      if (gespeichert) { e.waitUntil(ausNetz); return gespeichert; }
      const res = await ausNetz;
      return res || (await cache.match('./index.html')) || Response.error();
    }),
  );
});
