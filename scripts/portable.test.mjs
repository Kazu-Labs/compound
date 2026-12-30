import assert from "node:assert/strict"
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { createServer } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import { zipSync } from "fflate"
import { captureRequest } from "./capture.mjs"
import { portable, restoreZip } from "./portable.mjs"

async function notebook(t) {
  const dir = await mkdtemp(join(tmpdir(), "compound restore "))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return dir
}

const pdf = Buffer.from("%PDF-1.7")
const media = "attachments/scan-1234abcd-abc.pdf"
const file = "projects/Books/Étude.md"
const note = "[Paper](../../" + media + ")"
const zip = (entries) =>
  Buffer.from(
    zipSync(
      Object.fromEntries(Object.entries(entries).map(([name, text]) => [name, Buffer.from(text)])),
      { level: 0 },
    ),
  )

test("a Compound ZIP restores folders and linked files only after a local preview and confirmation", async (t) => {
  const source = await notebook(t)
  const directory = await notebook(t)
  const text = "---\r\ntitle: Étude\r\n---\r\n\r\n[Paper](" + media + ")\r\n[[Plan]]\r\n"
  await mkdir(join(source, "projects/Books"), { recursive: true })
  await mkdir(join(source, "attachments"))
  await writeFile(join(source, file), text)
  await writeFile(join(source, media), pdf)
  const { archive } = await portable(source)
  const server = createServer((req, res) =>
    captureRequest(req, res, { directory, port: server.address().port }),
  )
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
  t.after(() => server.close())
  const origin = "http://127.0.0.1:" + server.address().port
  const post = (token = "", from = origin, route = "vault") =>
    fetch(origin + "/_compound/" + route, {
      method: "POST",
      headers: { origin: from, "Content-Type": "application/zip", "X-Compound-Confirm": token },
      body: archive,
    })
  assert.equal((await post("", "https://example.org")).status, 403)
  assert.equal((await post("", origin, "notes")).status, 403)
  const res = await post()
  assert.equal(res.headers.get("cache-control"), "no-store")
  const preview = await res.json()
  assert.deepEqual(preview.files, [file])
  assert.deepEqual(preview.attachments, [media])
  assert.equal((await post("stale")).status, 409)
  assert.deepEqual(await readdir(directory), [])
  assert.equal((await post(preview.token)).status, 200)
  assert.equal(await readFile(join(directory, file), "utf8"), text)
  assert.deepEqual(await readFile(join(directory, media)), pdf)
  const again = await (await post()).json()
  assert.deepEqual(again.skipped, [file])
  assert.deepEqual(again.attachments, [])
})

test("hidden, duplicate and unreferenced files never bring their attachments into the notebook", async (t) => {
  const root = await notebook(t)
  await writeFile(join(root, "Étude.md"), "original")
  const archive = zip({
    [file]: note,
    [media]: pdf,
    "private/secret.md": note,
    "notes/hide.md": "---\ndraft: true\n---\n[Paper](../" + media + ")",
    "notes/readme.md": "https://example.org/remote",
    "unexpected.html": "ignore",
  })
  const preview = await restoreZip(root, archive)
  assert.deepEqual(preview.files, ["notes/readme.md"])
  assert.deepEqual(preview.attachments, [])
  await restoreZip(root, archive, preview.token)
  assert.deepEqual(
    (await readdir(root)).map((name) => name.normalize("NFC")).sort(),
    ["notes", "Étude.md"].sort(),
  )
  assert.equal(await readFile(join(root, "Étude.md"), "utf8"), "original")
})

test("matching media is reused and changed media or notes invalidate a preview", async (t) => {
  const root = await notebook(t)
  const archive = zip({ [file]: note, [media]: pdf })
  const { token } = await restoreZip(root, archive)
  const other = zip({ [file]: note, [media]: "%PDF-2.0" })
  await assert.rejects(restoreZip(root, other, token), { status: 409 })
  await mkdir(join(root, "attachments"))
  await writeFile(join(root, media), pdf)
  await assert.rejects(restoreZip(root, archive, token), { status: 409 })
  const reuse = await restoreZip(root, archive)
  assert.equal(reuse.reused, 1)
  assert.deepEqual(reuse.attachments, [])
  await assert.rejects(restoreZip(root, other), /different attachment/)
  assert.deepEqual(await readFile(join(root, media)), pdf)
  await writeFile(join(root, "Étude.md"), "local note")
  await assert.rejects(restoreZip(root, archive, reuse.token), { status: 409 })
})

test("unsafe paths, corrupt data and missing or invalid attachments fail before writes", async (t) => {
  const root = await notebook(t)
  const broken = zip({ [file]: note, [media]: pdf })
  broken[broken.indexOf(pdf) + 5] ^= 1
  await assert.rejects(restoreZip(root, broken), /damaged/)
  for (const archive of [
    zip({ "../walk.md": "text" }),
    zip({ "alias.md": "---\nalias: ../outside\n---\nhello" }),
    zip({ "folder.md": "first", "folder.md/another.md": "second" }),
    zip({ [file]: note }),
    zip({ [file]: note, [media]: "invalid" }),
    Buffer.from("not an archive"),
  ])
    await assert.rejects(restoreZip(root, archive))
  assert.deepEqual(await readdir(root), [])
})

test("ZIP restore checks destination directories for links before creating any files", async (t) => {
  const root = await notebook(t),
    outside = await notebook(t)
  const archive = zip({ [file]: note, [media]: pdf })
  const { token } = await restoreZip(root, archive)
  await symlink(outside, join(root, "projects"), "junction")
  await assert.rejects(restoreZip(root, archive, token), /link/)
  assert.deepEqual(await readdir(outside), [])
  assert.deepEqual(await readdir(root), ["projects"])
})

test("sharing exports just the selected note and its own attachments, with no fallback to the entire notebook", async (t) => {
  const dir = await notebook(t)
  await mkdir(join(dir, "projects/Books"), { recursive: true })
  await mkdir(join(dir, "attachments"))
  await writeFile(join(dir, file), note)
  await writeFile(join(dir, media), pdf)
  await writeFile(join(dir, "projects/other.md"), "Never shared")
  const { unzipSync } = await import("fflate")
  const full = unzipSync((await portable(dir, [file])).archive)
  assert.deepEqual(Object.keys(full), [file, media])
  const reading = unzipSync((await portable(dir, [file], false)).archive)
  assert.deepEqual(Object.keys(reading), [file])
  await assert.rejects(portable(dir, []))
  await assert.rejects(portable(dir, ["notes/unknown.md"]))
})

test("voice recordings linked to synced notes survive ZIP backup and restore", async (t) => {
  const source = await notebook(t)
  const target = await notebook(t)
  const recording = "attachments/voice-" + "a".repeat(24) + ".webm"
  const bytes = Buffer.from("1a45dfa3", "hex")
  await mkdir(join(source, "attachments"))
  await mkdir(join(source, "inbox"))
  await writeFile(join(source, recording), bytes)
  await writeFile(join(source, "inbox/audio.md"), "[Voice](" + recording + ")")
  const { archive } = await portable(source)
  const preview = await restoreZip(target, archive)
  assert.deepEqual(preview.attachments, [recording])
  await restoreZip(target, archive, preview.token)
  assert.deepEqual(await readFile(join(target, recording)), bytes)
})
