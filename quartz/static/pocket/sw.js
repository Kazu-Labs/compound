const version = "compound-pocket-v7"
const assets = [
  "./",
  "./pocket.js",
  "./mobile.js",
  "./channel.js",
  "./schedule.js",
  "./app.webmanifest",
  "./icon.png",
]
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(version).then((cache) => cache.addAll(assets))),
)
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (/^compound-pocket-v[0-9]+$/.test(k) && k !== version) await caches.delete(k)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener("fetch", (e) => {
  if (
    e.request.method === "POST" &&
    e.request.url === new URL("share", self.registration.scope).href
  ) {
    e.respondWith(
      (async () => {
        const data = await e.request.formData()
        const value = ["title", "text", "url"]
          .map((k) => data.get(k))
          .filter(Boolean)
          .join("\n")
        return Response.redirect(
          self.registration.scope + "#share=" + encodeURIComponent(value.slice(0, 10000)),
          303,
        )
      })(),
    )
    return
  }
  // Share redirects can include the capture in a fragment. Only look up the app shell.
  // Some static hosts redirect index.html. Redirected cache responses cannot
  // satisfy an offline navigation, so both addresses use the directory entry.
  const scope = self.registration.scope
  const url = e.request.url.split("#")[0]
  const resource = url === scope + "index.html" ? scope : url
  if (
    e.request.method !== "GET" ||
    !assets.some((path) => new URL(path, self.registration.scope).href === resource)
  )
    return
  e.respondWith(
    caches.open(version).then(async (cache) => (await cache.match(resource)) || fetch(e.request)),
  )
})
