// ═══════════════════════════════════════════════════════════════
// Famille Abiome — Service Worker
// Permet d'ouvrir l'application même sans connexion internet.
// Stratégie "stale-while-revalidate" : sert le cache instantanément,
// puis va chercher la nouvelle version en arrière-plan pour la
// prochaine visite (jamais bloqué sur une vieille version).
// ═══════════════════════════════════════════════════════════════

// ⚠️ Change ce numéro à chaque fois que tu republies index.html
// pour forcer les appareils à récupérer la nouvelle version.
const CACHE_NAME = 'homebase-abiome-v4';
const APP_SHELL = ['./', './index.html'];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Seules les requêtes GET du même site (l'app elle-même) passent par le cache.
  // Les appels vers Firebase (données) partent toujours directement sur le réseau :
  // l'app gère déjà elle-même sa file d'attente hors-ligne pour les données.
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) {
    return;
  }

  // Réseau d'abord (version toujours à jour quand on est en ligne),
  // puis cache si pas de réseau ou réseau trop lent (mode hors ligne).
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      try {
        const ctl = new AbortController();
        const to = setTimeout(() => ctl.abort(), 5000);
        const res = await fetch(req, { cache: 'no-cache', signal: ctl.signal });
        clearTimeout(to);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (e) {
        const cached = await cache.match(req);
        if (cached) return cached;
        throw e;
      }
    })
  );
});
