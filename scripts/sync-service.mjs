// One process owns this directory. Keep the access records on private local disk,
// even when encrypted snapshots are stored with a different provider.
import { createHash, randomBytes, randomUUID } from "node:crypto"
import { mkdir, readFile, readdir, realpath, rename, stat, writeFile } from "node:fs/promises"
import { isAbsolute, join, relative, sep } from "node:path"

const random = (bytes = 32) => randomBytes(bytes).toString("hex")
const hash = (token) => createHash("sha256").update(token).digest("hex")
const empty = { etag: '"empty"', data: "" }
async function read(file) {
  try {
    return JSON.parse(await readFile(file, "utf8"))
  } catch (error) {
    if (error.code !== "ENOENT") throw error
  }
}
async function atomic(file, value) {
  const temp = file + "." + randomUUID()
  await writeFile(temp, JSON.stringify(value), { flag: "wx", mode: 0o600 })
  await rename(temp, file)
}

export function folderStorage(directory) {
  const path = (id) => join(directory, id + ".snapshot")
  return {
    directory,
    load: async (id) => (await read(path(id))) ?? empty,
    save: (id, data) =>
      atomic(path(id), { etag: '"' + random() + '"', data: data.toString("base64") }),
  }
}

// Require strong validators. A failed precondition must never become an unconditional write.
export function webdavStorage(address, username, password, send = fetch) {
  const base = new URL(address)
  if (
    base.protocol !== "https:" ||
    base.username ||
    base.password ||
    base.search ||
    base.hash ||
    !base.pathname.endsWith("/") ||
    !username ||
    !password
  )
    throw Error("Use an HTTPS WebDAV folder ending in / and supply an account and app password.")
  const request = (id, method, headers = {}, body) =>
    send(new URL(id + ".snapshot", base), {
      method,
      body,
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        ...headers,
        Authorization: "Basic " + Buffer.from(username + ":" + password).toString("base64"),
      },
    })
  return {
    async load(id) {
      const response = await request(id, "GET")
      if (response.status === 404) return empty
      const etag = response.headers.get("etag")
      if (response.status !== 200 || !/^"[^"]+"$/.test(etag) || etag === empty.etag)
        throw Error("WebDAV requires a strong ETag.")
      const data = Buffer.from(await response.arrayBuffer())
      if (data.length < 28 || data.length > 3000000) throw Error("Invalid snapshot size.")
      return { etag, data: data.toString("base64") }
    },
    async save(id, data, etag) {
      const response = await request(
        id,
        "PUT",
        etag === empty.etag ? { "If-None-Match": "*" } : { "If-Match": etag },
        data,
      )
      if (!response.ok) throw Error("WebDAV write failed.")
    },
  }
}

export async function syncService(directory, { storage, limit = 100, registration = "" } = {}) {
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    (registration && !/^[-\w]{32,128}$/.test(registration))
  )
    throw Error("Check the notebook limit and registration token.")
  await mkdir(directory, { recursive: true, mode: 0o700 })
  if (storage?.directory) {
    const folder = await realpath(storage.directory)
    if (!(await stat(folder)).isDirectory()) throw Error("Choose an existing cloud folder.")
    const path = relative(folder, await realpath(directory))
    if (!isAbsolute(path) && path !== ".." && !path.startsWith(".." + sep))
      throw Error("Keep access records outside the cloud folder.")
  }
  const backend = storage ?? folderStorage(directory)
  const busy = new Set()
  return async function handle(req, res, name, reply) {
    const bearer = req.headers.authorization?.match(/^Bearer ([-\w]{32,128})$/)?.[1]
    const create = name === "create" || name === "create-cloud"
    if (name === "create-cloud" && !storage) return reply(422)
    if (create && registration && hash(bearer || "") !== hash(registration)) return reply(401)
    const id = create ? random(12) : bearer?.match(/^([a-f0-9]{24})_[a-f0-9]{64}$/)?.[1]
    if (!id) return reply(401)
    const file = join(directory, id + ".access")
    const lock = create ? "create" : id
    const json = (value) => {
      res.setHeader("Content-Type", "application/json")
      reply(200, JSON.stringify(value))
    }
    if (busy.has(lock)) return reply(409)
    busy.add(lock)
    try {
      const book = await read(file)
      const token = () => id + "_" + random()
      if (create) {
        if (req.method !== "POST" || req.headers["x-compound-sync"] !== "1") return reply(400)
        if (book || (await readdir(directory)).filter((n) => n.endsWith(".access")).length >= limit)
          return reply(429)
        const owner = token()
        await atomic(file, { owner: hash(owner), devices: [] })
        return json({ token: owner })
      }
      if (!book) return reply(401)
      const digest = hash(bearer)
      const owner = digest === book.owner
      if (name === "snapshot") {
        if (!owner && !book.devices.some((d) => d.hash === digest)) return reply(401)
        return await snapshot(req, res, reply, backend, id, {
          // A missing cloud file must never be silently replaced by a fresh
          // phone or another client without local sync history.
          requireExisting: book.initialized || !owner,
          onSaved: async () => {
            if (book.initialized) return
            book.initialized = true
            await atomic(file, book)
          },
        })
      }
      if (req.method !== "POST") return reply(405)
      if (name === "join") {
        if (book.invite?.hash !== digest || book.invite.expires <= Date.now()) return reply(401)
        const access = token()
        book.devices.push({ id: random(12), added: Date.now(), hash: hash(access) })
        delete book.invite
        await atomic(file, book)
        return json({ token: access })
      }
      if (!owner) return reply(401)
      if (name === "invite") {
        if (book.devices.length >= 16) return reply(429)
        const invite = token()
        const expires = Date.now() + 600000
        book.invite = { hash: hash(invite), expires }
        await atomic(file, book)
        return json({ token: invite, expires })
      }
      if (name === "revoke") {
        const target = req.headers["x-compound-device"]
        if (target === "invite") delete book.invite
        else book.devices = book.devices.filter((d) => d.id !== target)
        await atomic(file, book)
      } else if (name !== "devices") return reply(404)
      return json({
        devices: book.devices.map(({ id, added }) => ({ id, added })),
        expires: book.invite?.expires > Date.now() ? book.invite.expires : 0,
      })
    } finally {
      busy.delete(lock)
    }
  }
}

export async function snapshot(req, res, reply, storage, id, { requireExisting, onSaved } = {}) {
  if (req.method === "GET") {
    const { etag, data } = await storage.load(id)
    if (requireExisting && !data) return reply(410)
    res.setHeader("ETag", etag)
    if (req.headers["if-none-match"] === etag) return reply(304)
    res.setHeader("Content-Type", "application/octet-stream")
    return reply(200, Buffer.from(data, "base64"))
  }
  if (req.method !== "PUT") return reply(405)
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > 3000000) return reply(413)
    chunks.push(chunk)
  }
  if (total < 28) return reply(400)
  const { etag, data } = await storage.load(id)
  if (requireExisting && !data) return reply(410)
  if (req.headers["if-match"] !== etag) return reply(412)
  await storage.save(id, Buffer.concat(chunks), etag)
  await onSaved?.()
  return reply(204)
}
