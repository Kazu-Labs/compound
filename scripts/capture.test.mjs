import { attach } from "./attachments.mjs"
import { portable } from "./portable.mjs"
import { unzipSync, strFromU8 } from "fflate"
import assert from "node:assert/strict"
import test from "node:test"
import { createServer } from "node:http"
import { mkdtemp, readFile, rm, symlink, mkdir, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { parse } from "yaml"
import { captureRequest, createNote } from "./capture.mjs"
import { prepareNote } from "./note.mjs"

const note = {
  title: 'Reading: "A Book"',
  date: "2026-01-23",
  body: "Try [[reading]] and [[reading|this]] or [[other#heading]].",
  tags: "Books, #books, Essays",
  collection: "notes",
}

async function vault(t) {
  const dir = await mkdtemp(path.join(tmpdir(), "compound-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}

test("Markdown downloads and local saves have the same metadata and links", async (t) => {
  const dir = await vault(t)
  const file = await createNote(dir, note)
  assert.equal(file, "notes/reading-a-book.md")
  const markdown = await readFile(path.join(dir, file), "utf8")
  assert.equal(markdown, prepareNote(note).markdown)
  const data = parse(markdown.split("---\n")[1])
  assert.deepEqual(data, {
    title: note.title,
    date: note.date,
    source: null,
    area: null,
    tags: ["books", "essays"],
    links: ["reading", "other"],
  })
  assert.ok(markdown.endsWith(note.body + "\n"))
  assert.equal(await createNote(dir, { ...note, collection: "projects" }), null)
})

test("daily notes are unique and never overwritten", async (t) => {
  const dir = await vault(t)
  const daily = { ...note, collection: "daily" }
  assert.equal(await createNote(dir, daily), "daily/2026-01-23.md")
  assert.equal(await createNote(dir, { ...daily, body: "Replacement" }), null)
  assert.match(await readFile(path.join(dir, "daily/2026-01-23.md"), "utf8"), /Try/)
})

test("invalid titles, dates, empty text and unknown collections are rejected", () => {
  for (const field of [
    { title: "..." },
    { title: "index" },
    { date: "2026-02-30" },
    { body: "  " },
    { collection: "../elsewhere" },
  ]) {
    assert.throws(() => prepareNote({ ...note, ...field }))
  }
  assert.equal(prepareNote({ ...note, title: " 学習 ノート " }).slug, "学習-ノート")
})

test("collection symlinks cannot redirect writes", async (t) => {
  const dir = await vault(t)
  await mkdir(path.join(dir, "other"))
  await symlink(path.join(dir, "other"), path.join(dir, "notes"), "junction")
  await assert.rejects(createNote(dir, note), /Invalid directory/)
})

test("only same-origin local JSON submissions can create a file", async (t) => {
  const directory = await vault(t)
  const server = createServer((req, res) =>
    captureRequest(req, res, { directory, port: server.address().port }),
  )
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  t.after(() => server.close())
  const url = "http://127.0.0.1:" + server.address().port
  async function send(origin, type = "application/json", payload = note) {
    const response = await fetch(url, {
      method: "POST",
      headers: { origin, "content-type": type },
      body: JSON.stringify(payload),
    })
    await response.text()
    return response.status
  }
  assert.equal(await send("https://example.org"), 403)
  assert.equal(await send(url, "text/plain"), 403)
  assert.equal(await send(url, "application/json", { ...note, body: "x".repeat(100001) }), 413)
  assert.equal(await send(url), 201)
  assert.equal(await send(url), 409)
})

test("notebook tools require a same-origin local POST, including read-only backup requests", async (t) => {
  const directory = await vault(t)
  const server = createServer((req, res) =>
    captureRequest(req, res, { directory, port: server.address().port }),
  )
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  t.after(() => server.close())
  const origin = "http://127.0.0.1:" + server.address().port
  const address = origin + "/_compound/vault"
  const post = (from) =>
    fetch(address, {
      method: "POST",
      headers: { origin: from, "content-type": "application/json" },
      body: JSON.stringify({ action: "backup" }),
    })
  assert.equal((await fetch(address)).status, 403)
  assert.equal((await post("https://example.org")).status, 403)
  const result = await post(origin)
  assert.equal(result.status, 200)
  assert.equal(result.headers.get("cache-control"), "no-store")
  assert.deepEqual((await result.json()).entries, [])
})

test("portable ZIP requires local origin, preserves note folders and bundles only linked media", async (t) => {
  const directory = await vault(t)
  const server = createServer((req, res) =>
    captureRequest(req, res, { directory, port: server.address().port }),
  )
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  t.after(() => server.close())
  const origin = "http://127.0.0.1:" + server.address().port
  const post = (from) =>
    fetch(origin + "/_compound/vault", {
      method: "POST",
      headers: { origin: from, "content-type": "application/json" },
      body: JSON.stringify({ action: "exportZip" }),
    })
  assert.equal((await post("https://example.org")).status, 403)
  assert.equal((await post(origin)).status, 400)
  const pdf = Buffer.from("%PDF-1.7")
  const add = async (name) =>
    (await attach(directory, { name, data: pdf.toString("base64") })).markdown
  const visible = await add("reference.pdf")
  const secret = await add("private.pdf")
  const example = await add("demo.pdf")
  const media = visible.split("(")[1].slice(0, -1)
  const folder = path.join(directory, "notes/deep")
  await mkdir(folder, { recursive: true })
  await mkdir(path.join(directory, "private"))
  const raw = visible + "\n" + visible + "\n`" + example + "`\n"
  await writeFile(path.join(folder, "example.md"), raw)
  await writeFile(path.join(directory, "private/secret.md"), secret)
  await writeFile(path.join(directory, "draft.md"), "---\ndraft: true\n---\n" + secret)
  const res = await post(origin)
  assert.equal(res.status, 200)
  assert.equal(res.headers.get("content-type"), "application/zip")
  assert.equal(res.headers.get("cache-control"), "no-store")
  assert.equal(res.headers.get("x-note-count"), "1")
  assert.equal(res.headers.get("x-attachment-count"), "1")
  const entries = unzipSync(new Uint8Array(await res.arrayBuffer()))
  assert.deepEqual(Object.keys(entries).sort(), [media, "notes/deep/example.md"])
  assert.deepEqual(Buffer.from(entries[media]), pdf)
  assert.equal(strFromU8(entries["notes/deep/example.md"]), raw.replaceAll(media, "../../" + media))
  assert.equal(await readFile(path.join(folder, "example.md"), "utf8"), raw)
  await rm(path.join(directory, media))
  assert.equal((await post(origin)).status, 400)
})
test("portable exports refuse redirects through symbolic links", async (t) => {
  const root = await vault(t)
  await mkdir(path.join(root, "private"))
  await symlink(path.join(root, "private"), path.join(root, "attachments"), "junction")
  await writeFile(path.join(root, "private/scan-01234567-abc.pdf"), "private")
  await writeFile(path.join(root, "public.md"), "[Scan](attachments/scan-01234567-abc.pdf)")
  await assert.rejects(portable(root), /Cannot include/)
})
