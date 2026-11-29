/* Service worker del seguimiento de turnos: solo recibe y muestra los avisos push. */
self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()))

self.addEventListener("push", (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch (_) {
    data = {}
  }
  const called = data.kind === "called"
  event.waitUntil(
    self.registration.showNotification(data.title || "Tu turno", {
      body: data.body || "",
      tag: data.tag || "turno",
      renotify: true,
      icon: "/icons/drizatx-icon-192.png",
      badge: "/icons/drizatx-icon-192.png",
      vibrate: called ? [300, 150, 300, 150, 600] : [200, 100, 200],
      requireInteraction: called,
      data: { url: data.url || "/seguimiento/" },
    }),
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || "/seguimiento/"
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (client.url.includes(url) && "focus" in client) return client.focus()
      }
      return self.clients.openWindow(url)
    }),
  )
})
