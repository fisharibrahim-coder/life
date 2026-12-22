const CACHE = 'life-v57';
const SHELL = ['./', './index.html', './app.js', './plan.js', './extras.js', './dayplan.js', './certs.js', './compress.js', './vendor/pdf/pdf-lib.min.js', './vendor/pdf/fflate.js', './manifest.webmanifest', './vendor/adhan.js', './vendor/supabase.js', './player.js', './quran.js', './adhkar.js', './fish3d.js', './tasbeeh.js', './vendor/three/three.module.min.js', './vendor/three/RoomEnvironment.js', './vendor/three/RoundedBoxGeometry.js', './icons/fishoo.png',
  './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'quran-v1' && k !== 'dua-audio-v2' && k !== 'fishoo-voice-v1').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.hostname.endsWith('supabase.co')) return; // live data: always network
  // Quran pages, word meanings and recitations never change: keep them for offline reading
  if (u.hostname.endsWith('quranicaudio.com') || (u.hostname.endsWith('hisnmuslim.com') && u.pathname.includes('/audio/'))) return; // long audio streams: straight from the network
  if (u.hostname === 'api.quran.com' || u.hostname === 'verses.quran.com') {
    e.respondWith(caches.open('quran-v1').then(c => c.match(r).then(m => m || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))));
    return;
  }
  // own files: network first so updates arrive, cache as offline fallback
  if (u.origin === location.origin) {
    e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); return res; })
      .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('./index.html'))));
    return;
  }
  // adhan audio and fonts: cache first
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); return res; })));
});

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (_) { d = { title: 'Life', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Life', {
    body: d.body || '', tag: d.tag, renotify: true, requireInteraction: d.tag === 'prayer', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if ('focus' in c) { c.postMessage({ go: url }); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
