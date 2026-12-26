// Shows a ring even when the page is closed. A tap opens the page.
const RESULTS = "/ring/results";
const BUZZ = [600, 300, 600, 300, 600, 300, 600];

async function record(ring) {
  const cache = await caches.open("ring-test");
  const saved = await cache.match(RESULTS);
  const rings = saved ? await saved.json() : [];
  rings.push(ring);
  await cache.put(RESULTS, new Response(JSON.stringify(rings)));
  for (const page of await self.clients.matchAll({ includeUncontrolled: true })) page.postMessage("ring");
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  const message = event.data.json();
  if (message.call) {
    const { title, body } = message;
    return event.waitUntil(self.registration.showNotification(title, { body, icon: "/bear.png", tag: "call", renotify: true, vibrate: BUZZ, requireInteraction: true, data: "/?ring" }));
  }
  const { ring, of, sentAt } = message;
  const late = Math.max(0, Math.round((Date.now() - sentAt) / 1000));
  event.waitUntil(
    Promise.all([
      self.registration.showNotification("Stay on the line is calling", {
        body: `Test ring ${ring} of ${of}. It took ${late} seconds to reach you.`,
        tag: `ring-${ring}`,
        vibrate: BUZZ,
        data: "/ring",
        requireInteraction: true,
      }),
      record({ ring, late }).catch(() => {}),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const to = new URL(event.notification.data, self.location.origin);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((pages) => {
      const page = pages.find(({ url }) => new URL(url).pathname === to.pathname);
      if (!page) return self.clients.openWindow(to.href);
      page.postMessage("tapped");
      return page.focus();
    }),
  );
});
