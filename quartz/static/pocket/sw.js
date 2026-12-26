const version = "compound-pocket-v1"
const assets = ["./", "./index.html", "./pocket.js", "./app.webmanifest", "./icon.png"]
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(version).then((cache) => cache.addAll(assets))),
)
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()))
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    !assets.some((path) => new URL(path, self.registration.scope).href === e.request.url)
  )
    return
  e.respondWith(
    caches.open(version).then(async (cache) => (await cache.match(e.request)) || fetch(e.request)),
  )
})
