/*
 * Phone notifications in the service worker (apps/push on the server, lib/push here): the built
 * sw.js loads this with importScripts (lib/pwa/pwa-options.ts), so it is plain script, served
 * no-cache like sw.js (vercel.json). The server words every push as {title, body, url, tag}; the
 * icon is the app's own, the badge its shard in silhouette. A tap focuses an open window of the app and takes it to the push's page,
 * or opens the app there.
 */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = typeof data.title === "string" && data.title ? data.title : "Mordheim Chronicler";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof data.body === "string" ? data.body : "",
      tag: typeof data.tag === "string" ? data.tag : undefined,
      icon: "/icon-192.png",
      // the status bar's icon: Android draws it from its alpha alone, so the shard is a white
      // silhouette on transparency (the full-colour icon showed as a white square)
      badge: "/badge-96.png",
      data: { url: typeof data.url === "string" ? data.url : "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // only a page of this app: a path on its own origin
  const raw = (event.notification.data && event.notification.data.url) || "/";
  const target = new URL(raw, self.location.origin);
  const url = target.origin === self.location.origin ? target.href : self.location.origin + "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (open) {
        return open.focus().then((client) => {
          if (!client || client.url === url) return client;
          return client.navigate(url).catch(() => client); // a window this worker doesn't control
        });
      }
      return self.clients.openWindow(url);
    })
  );
});
