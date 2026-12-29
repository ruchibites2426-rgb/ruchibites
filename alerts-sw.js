// Shows a new order alert on the owner's phone, also while the orders page is closed. It does not store or load pages.
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(clients.claim()));
addEventListener('push', (e) => {
  let d = {};
  try {
    const m = e.data.json();
    d = { ...m.notification, ...m.data };
  } catch {}
  e.waitUntil(
    registration.showNotification(d.title || 'New order', {
      body: d.body || 'Open the orders page to see it.',
      tag: d.tag || 'order',
      renotify: true,
      requireInteraction: true,
      vibrate: [300, 150, 300, 150, 300],
      icon: 'img/icon-192.png',
    }),
  );
});
addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    (async () => {
      const page = new URL('orders.html', registration.scope).href;
      const open = (await clients.matchAll({ type: 'window', includeUncontrolled: true })).find(
        (c) => c.url.split(/[?#]/)[0] === page,
      );
      return open ? open.focus() : clients.openWindow(page);
    })(),
  );
});
