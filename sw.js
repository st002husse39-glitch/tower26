// عامل الخدمة الوحيد على نطاق الجذر: كاش التطبيق + إشعارات FCM
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: "AIzaSyAR1WLDgsyxZmClQhXwWzyhk-YJDQvCV3Q",
  authDomain: "safwa-towers-b26.firebaseapp.com",
  projectId: "safwa-towers-b26",
  storageBucket: "safwa-towers-b26.firebasestorage.app",
  messagingSenderId: "39177856586",
  appId: "1:39177856586:web:40a41d72bc0947caa128b3"
});
const messaging = firebase.messaging();
messaging.onBackgroundMessage(function (payload) {
  const n = (payload && payload.notification) || {};
  const d = (payload && payload.data) || {};
  return self.registration.showNotification(n.title || d.title || 'برج 26', {
    body: n.body || d.body || '',
    tag: d.tag || n.tag || 'tower26',
    dir: 'rtl',
    lang: 'ar',
    data: { link: (payload && payload.fcmOptions && payload.fcmOptions.link) || '/' }
  });
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || '/';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (l) {
    for (const c of l) { if ('focus' in c) return c.focus(); }
    if (clients.openWindow) return clients.openWindow(link);
  }));
});
self.addEventListener('pushsubscriptionchange', function (e) {
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (l) {
    l.forEach(function (c) { c.postMessage({ type: 't26-resubscribe' }); });
  }));
});

const C = 't26-shell-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin && u.hostname !== 'www.gstatic.com') return;
  e.respondWith(fetch(r).then(res => {
    if (res && res.ok) { const c = res.clone(); caches.open(C).then(x => x.put(r, c)).catch(() => {}); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === 'navigate' ? caches.match('index.html', { ignoreSearch: true }) : undefined) || Response.error())));
});
