// v111: إثبات وصول — إشارة من الجهاز بعد استلام الرسالة (بتتسجل عندنا كوقت استلام)
const ACK_URL = 'https://script.google.com/macros/s/AKfycbyav0zaCFaS--W-1Rmyy_fWEsqwTtwYgn4BXNhIsPrq7jTYl1Imv6AMUSbNxMMTHBv7/exec';
self.addEventListener('push', function (e) {
  try {
    var raw = '';
    try { raw = e.data ? e.data.text() : ''; } catch (_) { raw = ''; }
    var d = null;
    try { d = raw ? JSON.parse(raw) : null; } catch (_) { d = null; }
    var dd = (d && d.data) || {};
    var sid = String(dd.sid || ''), dev = String(dd.dev || '');
    var jobs = [];
    // v113: الرسالة بقت data-only (فيها nid) والـSW بيرسم الإشعار بنفسه.
    // الرسائل القديمة (فيها notification) بيسيبها للمتصفح — ممنوع نرسمها هنا عشان مايبقاش فيه إشعارين.
    if (dd.nid) {
      var nTitle = String(dd.title || 'برج 26'), nBody = String(dd.body || '');
      if (nTitle || nBody) jobs.push(self.registration.showNotification(nTitle, {
        body: nBody, tag: String(dd.tag || sid || ('t26_' + Date.now())), renotify: true,
        dir: 'rtl', lang: 'ar', icon: dd.icon || undefined, badge: dd.badge || undefined,
        data: { link: String(dd.link || './') }
      }).catch(function () {}));
    }
    var body = (sid && dev)
      ? JSON.stringify({ ack: 1, sid: sid, dev: dev, at: Date.now() })
      : JSON.stringify({ probe: 1, at: Date.now(), len: raw.length, hasData: !!(d && d.data), keys: d ? Object.keys(d).slice(0, 8) : [] });
    jobs.push(fetch(ACK_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body, keepalive: true }).catch(function () {}));
    e.waitUntil(Promise.all(jobs));
  } catch (_) {}
});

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
  // الإشعار بيظهر تلقائيًا من webpush.notification في الرسالة.
  // ممنوع showNotification هنا: بيخلي نفس الدفع يظهر إشعارين.
  return;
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

const C = 't26-shell-v7';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.indexOf('t26-shell-') === 0 && k !== C).map(k => caches.delete(k))))
    .then(() => clients.claim())
));
// v114: استقبال صورة الإيصال من شير شيت أندرويد (Web Share Target)
const SHARE_CACHE = 't26-share-v1';
function shareTargetPath() {
  try { return new URL('share-target', self.registration.scope).pathname; }
  catch (x) { return '/tower26/share-target'; }
}
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method === 'POST') {
    let su = null;
    try { su = new URL(r.url); } catch (x) { su = null; }
    if (su && su.origin === location.origin && su.pathname === shareTargetPath()) {
      e.respondWith((async () => {
        const go = q => Response.redirect(new URL('./?share=' + q, self.registration.scope).href, 303);
        try {
          const fd = await r.formData();
          const f = fd.get('receipt') || (fd.getAll('receipt') || [])[0];
          if (!f || !f.size) return go('empty');
          if (f.size > 12 * 1024 * 1024) return go('big');
          const key = 'share-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
          const c = await caches.open(SHARE_CACHE);
          await c.put(new URL('__share/' + key, self.registration.scope).href,
            new Response(f, { headers: { 'content-type': f.type || 'image/jpeg' } }));
          return go(key);
        } catch (err) { return go('err'); }
      })());
      return;
    }
    return;
  }
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== location.origin && u.hostname !== 'www.gstatic.com') return;
  if (u.origin === location.origin && /\/version\.json$/.test(u.pathname)) { e.respondWith(fetch(new Request(r, { cache: 'no-store' }))); return; }
  const isNav = (r.mode === 'navigate') || (u.origin === location.origin && (u.pathname.slice(-1) === '/' || u.pathname.slice(-11) === '/index.html'));
  const isFaq = /\/faq\.js$/.test(u.pathname);
  let req = r;
  if (isNav || isFaq) { try { req = new Request(r, { cache: 'no-store' }); } catch (x) { req = r; } }
  e.respondWith(fetch(req).then(res => {
    if (res && res.ok) { const cc = res.clone(); caches.open(C).then(x => x.put(r, cc)).catch(() => {}); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === 'navigate' ? caches.match('index.html', { ignoreSearch: true }) : undefined) || Response.error())));
});
