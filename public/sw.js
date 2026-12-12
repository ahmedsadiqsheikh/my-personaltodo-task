const CACHE_NAME = 'apm-cache-v4';
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        // Navigation fallback so the app shell opens while offline
        if (event.request.mode === 'navigate') {
          const shell = await caches.match('/index.html');
          if (shell) return shell;
        }
        return new Response('Offline', {
          status: 503,
          statusText: 'Offline',
          headers: { 'Content-Type': 'text/plain' },
        });
      })
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : '' };
  }

  const title = payload.title || "Ahmed's Productivity Manager";
  const options = {
    body: payload.body || "It's time for your scheduled task.",
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    requireInteraction: true,
    tag: payload.tag || 'apm-push-reminder',
    data: payload.data || {},
    actions: payload.actions || [
      { action: 'done', title: 'Done' },
      { action: 'missed', title: 'Missed' },
      { action: 'snooze', title: 'Snooze 10m' },
    ],
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const action = event.action || 'open';
  const data = event.notification.data || {};

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            client.focus();
          }
          client.postMessage({
            type: 'NOTIFICATION_ACTION',
            action,
            data,
          });
          return;
        }

        const params = new URLSearchParams();
        if (action) params.set('notifAction', action);
        if (data.seriesId) params.set('seriesId', data.seriesId);
        if (data.occurrenceDate) params.set('occurrenceDate', data.occurrenceDate);
        const targetUrl = params.toString() ? `/?${params.toString()}` : '/';
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
