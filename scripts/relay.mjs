// One private relay per notebook. Only encrypted snapshots and their revision leave clients.
import { snapshot, syncService, folderStorage, webdavStorage } from "./sync-service.mjs"
import { createServer } from "node:http"
import { randomUUID, timingSafeEqual } from "node:crypto"
import { readFile, writeFile, rename } from "node:fs/promises"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"
const types = {
  "index.html": "text/html; charset=utf-8",
  "pocket.js": "text/javascript",
  "mobile.js": "text/javascript",
  "schedule.js": "text/javascript",
  "channel.js": "text/javascript",
  "app.webmanifest": "application/manifest+json",
  "sw.js": "text/javascript",
  "icon.png": "image/png",
}
export function relay(file, token, service) {
  if (!service && !/^[a-zA-Z0-9_-]{32,128}$/.test(token || ""))
    throw Error("Set COMPOUND_RELAY_TOKEN to a random URL-safe secret of at least 32 characters.")
  let writing = false
  return createServer(async (req, res) => {
    const reply = (code, data = "") => {
      res.writeHead(code)
      res.end(data)
    }
    try {
      res.setHeader("Cache-Control", "no-store")
      res.setHeader("X-Content-Type-Options", "nosniff")
      res.setHeader("Referrer-Policy", "no-referrer")
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; media-src 'self' blob: data:; connect-src 'self' blob:; img-src 'self' data:; style-src 'self' 'unsafe-inline'",
      )
      const name = req.url.split("?")[0].slice(1) || "index.html"
      if (req.method === "GET" && Object.hasOwn(types, name)) {
        res.setHeader("Content-Type", types[name])
        return reply(
          200,
          await readFile(new URL("../quartz/static/pocket/" + name, import.meta.url)),
        )
      }
      if (
        name !== "snapshot" &&
        !(
          service &&
          ["create", "create-cloud", "join", "invite", "devices", "revoke"].includes(name)
        )
      )
        return reply(404)
      res.setHeader("Access-Control-Allow-Origin", "*")
      res.setHeader(
        "Access-Control-Allow-Headers",
        "authorization, if-match, if-none-match, content-type, x-compound-sync, x-compound-device",
      )
      res.setHeader("Access-Control-Allow-Methods", "GET, PUT, POST")
      res.setHeader("Access-Control-Expose-Headers", "ETag")
      if (req.method === "OPTIONS") return reply(204)
      if (service) return await service(req, res, name, reply)
      const auth = Buffer.from(req.headers.authorization || "")
      const expected = Buffer.from("Bearer " + token)
      if (auth.length !== expected.length || !timingSafeEqual(auth, expected)) return reply(401)
      const load = async () => {
        try {
          return JSON.parse(await readFile(file, "utf8"))
        } catch (e) {
          if (e.code === "ENOENT") return { etag: '"empty"', data: "" }
          throw e
        }
      }
      if (writing) return reply(409)
      writing = true
      try {
        return await snapshot(req, res, reply, {
          load,
          async save(id, bytes) {
            const temp = file + "." + randomUUID()
            await writeFile(
              temp,
              JSON.stringify({ etag: '"' + randomUUID() + '"', data: bytes.toString("base64") }),
              { mode: 0o600, flag: "wx" },
            )
            await rename(temp, file)
          },
        })
      } finally {
        writing = false
      }
    } catch {
      return reply(500)
    }
  })
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.env.COMPOUND_RELAY_FILE
  const env = process.env
  if (env.COMPOUND_WEBDAV_URL && env.COMPOUND_CLOUD_FOLDER)
    throw Error("Choose a cloud folder or WebDAV.")
  const service = env.COMPOUND_SYNC_DIR
    ? await syncService(resolve(env.COMPOUND_SYNC_DIR), {
        registration: env.COMPOUND_REGISTRATION_TOKEN,
        limit: Number(env.COMPOUND_BOOK_LIMIT || 100),
        storage: env.COMPOUND_WEBDAV_URL
          ? webdavStorage(
              env.COMPOUND_WEBDAV_URL,
              env.COMPOUND_WEBDAV_USER,
              env.COMPOUND_WEBDAV_PASSWORD,
            )
          : env.COMPOUND_CLOUD_FOLDER
            ? folderStorage(resolve(env.COMPOUND_CLOUD_FOLDER))
            : undefined,
      })
    : undefined
  if (!file && !service)
    throw Error("Set COMPOUND_RELAY_FILE to a file outside your notebook and web root.")
  const port = Number(process.env.PORT || 8787)
  relay(file && resolve(file), process.env.COMPOUND_RELAY_TOKEN, service).listen(
    port,
    "127.0.0.1",
    () => console.log("Private relay listening on loopback port " + port),
  )
}
