import { test } from "node:test"
import assert from "node:assert/strict"
import { once } from "node:events"
import { mkdtemp, mkdir, readFile, readdir, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { manage, randomId, recover, recovery, exchange } from "../quartz/static/pocket/channel.js"
import { relay } from "../scripts/relay.mjs"
import { syncService, folderStorage, webdavStorage } from "../scripts/sync-service.mjs"
import { vaultRequest } from "../scripts/vault.mjs"

async function environment(t, options = {}) {
  const root = await mkdtemp(join(tmpdir(), "compound-service-"))
  const folder = join(root, "cloud")
  await mkdir(folder)
  const service = await syncService(root, { storage: folderStorage(folder), ...options })
  const server = relay(null, null, service).listen(0, "127.0.0.1")
  await once(server, "listening")
  t.after(async () => {
    server.close()
    await rm(root, { recursive: true, force: true })
  })
  const origin = "http://127.0.0.1:" + server.address().port
  const { token } = await manage(origin, "create", options.registration)
  const owner = { origin, token, secret: randomId(32), owner: true }
  return { root, folder, owner, origin }
}

test("a single-use invitation separates device access, ownership and recovery", async (t) => {
  const { owner, origin, root, folder } = await environment(t)
  const doc = {
    id: randomId(),
    title: "Hello world",
    text: "Confidential",
    tags: "home",
    starred: true,
    collection: "projects",
  }
  await exchange(owner, [doc], {})
  const stale = await manage(origin, "invite", owner.token)
  const invite = await manage(origin, "invite", owner.token)
  await assert.rejects(manage(origin, "join", stale.token), /expired/)
  await assert.rejects(exchange({ ...owner, token: invite.token }, [], {}), /denied/)
  const phone = await manage(origin, "join", invite.token)
  await assert.rejects(manage(origin, "join", invite.token), /expired/)
  await assert.rejects(manage(origin, "devices", phone.token), /access key/)
  const device = { ...owner, token: phone.token, owner: false }
  const result = await exchange(device, [], {})
  assert.deepEqual(result.apply, [doc])
  const idle = await exchange(device, [doc], result.next)
  const unchanged = await exchange(
    { ...device, etag: idle.etag, fingerprint: idle.fingerprint },
    [doc],
    result.next,
  )
  assert.equal(unchanged.unchanged, true)
  const updated = { ...doc, starred: false, tags: "new" }
  await exchange(
    { ...device, etag: idle.etag, fingerprint: idle.fingerprint },
    [updated],
    result.next,
  )
  const restored = recover(recovery(owner))
  assert.deepEqual(restored, owner)
  assert.deepEqual((await exchange(restored, [], {})).apply, [updated])
  const { devices } = await manage(origin, "devices", owner.token)
  assert.equal(devices.length, 1)
  assert.equal(devices[0].hash, undefined)
  await manage(origin, "revoke", owner.token, devices[0].id)
  await assert.rejects(exchange(device, [], {}), /denied/)
  assert.deepEqual((await exchange(owner, [], {})).apply, [updated])
  const file = await readFile(join(folder, (await readdir(folder))[0]), "utf8")
  const permissions = await readFile(join(root, owner.token.split("_")[0] + ".access"), "utf8")
  for (const value of [owner.secret, owner.token, invite.token, phone.token, doc.title, doc.text])
    assert.equal((file + permissions).includes(value), false)
})
test("registration keys and limits protect separate notebooks", async (t) => {
  const registration = randomId(32)
  const { owner, origin } = await environment(t, { registration, limit: 2 })
  await assert.rejects(manage(origin, "create"), /access key/)
  await assert.rejects(manage("http://untrusted.example", "create", registration), /HTTPS/)
  const other = await manage(origin, "create", registration)
  await assert.rejects(manage(origin, "create", registration), /limit/)
  await exchange(owner, [{ title: "First", text: "Only here", id: randomId() }], {})
  assert.deepEqual((await exchange({ ...owner, token: other.token }, [], {})).apply, [])
  const invite = await manage(origin, "invite", owner.token)
  await manage(origin, "revoke", owner.token, "invite")
  await assert.rejects(manage(origin, "join", invite.token), /expired/)
  assert.throws(() => recover("not a key"))
})
test("optional drafts and media round trip without exposing the device's own draft or following paths", async (t) => {
  const { owner } = await environment(t)
  const device = randomId()
  const share = { drafts: ["Still working"], theme: "dark" }
  const media = { "photo-12345678-abc.jpg": "/9j/" }
  const first = await exchange(owner, [], {}, false, { device, share, media })
  assert.deepEqual(first.shared, [])
  const remote = await exchange(owner, [], {}, false, { device: randomId() })
  assert.deepEqual(remote.shared, [share])
  assert.deepEqual(remote.media, media)
  await exchange(owner, [], {}, false, { device })
  assert.deepEqual((await exchange(owner, [], {})).shared, [])
  await assert.rejects(
    exchange(owner, [], {}, false, { media: { "../secret": "YWJj" } }),
    /attachment/,
  )
})
test("WebDAV refuses missing revisions, redirects and stale updates", async () => {
  const requests = []
  const replies = [
    new Response(null, { status: 404 }),
    new Response(null, { status: 201 }),
    new Response(new Uint8Array(28), { headers: { etag: '"new"' } }),
    new Response(null, { status: 412 }),
    new Response("no etag"),
  ]
  assert.throws(() => webdavStorage("http://dav.example/", "user", "password"))
  const storage = webdavStorage(
    "https://dav.example/notes/",
    "user",
    "password",
    async (url, opts) => {
      assert.equal(url.href, "https://dav.example/notes/book.snapshot")
      assert.equal(opts.redirect, "error")
      requests.push(opts)
      return replies.shift()
    },
  )
  const blank = await storage.load("book")
  await storage.save("book", Buffer.alloc(28), blank.etag)
  assert.equal(requests[1].headers["If-None-Match"], "*")
  const snapshot = await storage.load("book")
  await assert.rejects(storage.save("book", Buffer.alloc(28), snapshot.etag))
  assert.equal(requests[3].headers["If-Match"], '"new"')
  await assert.rejects(storage.load("book"), /strong ETag/)
})
test("automatic collections exclude private, hidden and unrelated files and require explicit media approval", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "compound-auto-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  for (const dir of ["notes", "projects", "projects/private", "attachments"])
    await mkdir(join(root, dir))
  await writeFile(join(root, "projects/private/secret.md"), "secret")
  await writeFile(join(root, "projects/hide.md"), "---\nprivate: true\n---\nsecret")
  await writeFile(join(root, "notes/other.md"), "other")
  const filename = "picture-abc01234-123.png"
  const bytes = Buffer.from("89504e470d0a1a0a", "hex")
  await writeFile(join(root, "attachments", filename), bytes)
  await writeFile(join(root, "projects/work.md"), "![Picture](attachments/" + filename + ")")
  const config = { action: "syncRead", collections: ["projects"], device: randomId(), files: {} }
  const [first, ...others] = await vaultRequest(root, config)
  assert.equal(first.file, "projects/work.md")
  assert.equal(first.media, undefined)
  assert.equal(others.length, 0)
  await writeFile(join(root, "projects/future.md"), "new")
  const next = await vaultRequest(root, config)
  assert.equal(next.length, 2)
  assert.ok(next.some((d) => d.id === first.id))
  const media = await vaultRequest(root, { ...config, action: "syncMedia" })
  assert.deepEqual(media, { [filename]: bytes.toString("base64") })
  await vaultRequest(root, { action: "syncReceive", media })
  await assert.rejects(
    vaultRequest(root, { action: "syncReceive", media: { ["../" + filename]: media[filename] } }),
  )
  await assert.rejects(
    vaultRequest(root, {
      action: "syncReceive",
      media: { [filename]: bytes.toString("base64") + "YWJj" },
    }),
  )
})

test("cloud setup checks the storage backend before any notes are sent", async (t) => {
  const plain = await environment(t, { storage: undefined })
  await assert.rejects(manage(plain.origin, "create-cloud"), /cloud storage/)
  await assert.rejects(exchange(plain.owner, [], {}, false, { restoring: true }), /Relay empty/)
  const cloud = await environment(t)
  const book = await manage(cloud.origin, "create-cloud")
  const owner = { ...cloud.owner, token: book.token }
  await exchange(owner, [], {})
  assert.deepEqual(await readdir(cloud.folder), [book.token.split("_")[0] + ".snapshot"])
})

test("an expired invitation cannot be redeemed", async (t) => {
  const { owner, origin } = await environment(t)
  const invite = await manage(origin, "invite", owner.token)
  const realNow = Date.now
  try {
    Date.now = () => invite.expires + 1
    await assert.rejects(manage(origin, "join", invite.token), /expired/)
  } finally {
    Date.now = realNow
  }
})

test("an auto-synced note keeps its identity when its old path is reused", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "compound-move-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  await mkdir(join(root, "projects"))
  const file = "projects/work.md"
  await writeFile(join(root, file), "First")
  const config = { action: "syncRead", collections: ["projects"], device: randomId(), files: {} }
  const [first] = await vaultRequest(root, config)
  const moved = await vaultRequest(root, {
    action: "move",
    file,
    collection: "notes",
    revision: first.revision,
  })
  config.files[first.id] = moved.file
  await writeFile(join(root, file), "Second")
  const result = await vaultRequest(root, config)
  assert.equal(result.length, 2)
  assert.equal(result.find((d) => d.id === first.id).text, "First")
  const second = result.find((d) => d.text === "Second")
  assert.notEqual(second.id, first.id)
  assert.deepEqual(await vaultRequest(root, config), result)
})

test("a missing shared snapshot cannot be replaced by a new device or a stale write", async (t) => {
  const { owner, folder, origin } = await environment(t)
  await exchange(owner, [{ id: randomId(), title: "Original", text: "Keep me" }], {})
  const invite = await manage(origin, "invite", owner.token)
  const phone = await manage(origin, "join", invite.token)
  await rm(join(folder, (await readdir(folder))[0]))
  for (const config of [owner, { ...owner, token: phone.token }]) {
    await assert.rejects(exchange(config, [], {}), /missing/)
    const put = await fetch(origin + "/snapshot", {
      method: "PUT",
      headers: { Authorization: "Bearer " + config.token, "If-Match": '"empty"' },
      body: new Uint8Array(50),
    })
    assert.equal(put.status, 410)
  }
  assert.deepEqual(await readdir(folder), [])
})

test("sync access records cannot be stored inside the cloud snapshot directory", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "compound-cloud-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  const storage = folderStorage(root)
  await assert.rejects(syncService(root, { storage }), /outside/)
  await assert.rejects(syncService(join(root, "private"), { storage }), /outside/)
})
