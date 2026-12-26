import assert from "node:assert/strict"
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import test from "node:test"
import { parse } from "yaml"
import { vaultRequest } from "./vault.mjs"

async function setup(t) {
  const base = await mkdtemp(path.join(tmpdir(), "compound vault "))
  t.after(() => rm(base, { recursive: true, force: true }))
  const root = path.join(base, "content")
  await mkdir(root)
  const run = (action, fields = {}) => vaultRequest(root, { action, ...fields })
  const get = (file) => readFile(path.join(root, file), "utf8")
  const put = async (file, text) => {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true })
    await writeFile(path.join(root, file), text)
  }
  async function safetyCopy() {
    const dir = path.join(base, ".compound/recovery")
    const [file] = await readdir(dir)
    return JSON.parse(await readFile(path.join(dir, file), "utf8"))
  }
  return { run, root, get, put, safetyCopy }
}

const file = "notes/idea.md"
const date = "2026-04-25"

test("editing keeps filenames, other YAML fields, manual links and line endings", async (t) => {
  const { run, put, get } = await setup(t)
  await put(
    file,
    "---\r\ntitle: First\r\ntriaged: true\r\nsource: Book\r\nlinks: [old, manual]\r\ntags: [one]\r\n---\r\n\r\nSee [[old]].\r\n",
  )
  const opened = await run("open", { file })
  assert.equal(opened.body, "See [[old]].")
  assert.equal(opened.tags, "one")
  await run("edit", {
    file,
    ...opened,
    title: "New: title",
    body: "See [[new]]",
    tags: "two, #three",
    date,
  })
  const text = await get(file)
  assert.ok(text.endsWith("\r\n\r\nSee [[new]]\r\n"))
  assert.deepEqual(parse(text.split("---")[1]), {
    title: "New: title",
    triaged: true,
    source: "Book",
    date,
    links: ["manual", "new"],
    tags: ["two", "three"],
  })
  await assert.rejects(run("edit", { file, ...opened, date }), /changed on disk/)
  assert.equal(await get(file), text)
})
test("plain Markdown gains editable metadata and daily dates are preserved", async (t) => {
  const { run, put } = await setup(t)
  await put(file, "Hello\n")
  let fields = await run("open", { file })
  await run("edit", { ...fields, file, date, body: "World" })
  assert.equal((await run("open", { file })).body, "World")
  const daily = "daily/2025-01-01.md"
  await put(daily, "---\ndate: 2025-01-01\n---\nFirst")
  fields = await run("open", { file: daily })
  await run("edit", { ...fields, file: daily, date, body: "Second" })
  assert.match((await run("backup")).entries.find((e) => e.file === daily).text, /2025-01-01/)
})
test("imports preview first, keep subfolders and skip vault-wide filename collisions", async (t) => {
  const { run, put, get } = await setup(t)
  await put("areas/first.md", "keep")
  const entries = ["Books/My idea.md", "my-idea.md", "FIRST.md", "index.md"].map((file) => ({
    file,
    text: "Text",
  }))
  const preview = await run("transfer", { entries })
  assert.deepEqual(preview.files, ["notes/Books/My idea.md"])
  assert.equal(preview.skipped.length, 3)
  await assert.rejects(get(preview.files[0]), { code: "ENOENT" })
  await run("transfer", { entries, confirm: preview.token })
  assert.equal(await get(preview.files[0]), "Text")
  assert.equal(await get("areas/first.md"), "keep")
})
test("restore only replaces changed notes with explicit approval and keeps a safety copy", async (t) => {
  const { run, put, get, safetyCopy } = await setup(t)
  await put(file, "before")
  const backup = await run("backup")
  await put(file, "after")
  const restore = { ...backup, restore: true }
  assert.equal((await run("transfer", restore)).files.length, 0)
  restore.overwrite = true
  const { token, replace } = await run("transfer", restore)
  assert.equal(replace, 1)
  await put(file, "newer")
  await assert.rejects(run("transfer", { ...restore, confirm: token }), /changed/)
  const next = await run("transfer", restore)
  await run("transfer", { ...restore, confirm: next.token })
  assert.equal(await get(file), "before")
  assert.deepEqual((await safetyCopy()).entries, [{ file, text: "newer" }])
})
test("private, hidden, draft, password-protected and template notes stay out of backups", async (t) => {
  const { run, put } = await setup(t)
  await put(file, "shown")
  for (const name of ["index.md", "private/test.md", "templates/base.md", ".local/one.md"])
    await put(name, "secret")
  for (const key of ["draft", "unlisted", "password"])
    await put("notes/" + key + ".md", "---\n" + key + ": true\n---\nsecret")
  assert.deepEqual((await run("backup")).entries, [{ file, text: "shown" }])
  await assert.rejects(run("open", { file: "private/test.md" }))
  await assert.rejects(run("open", { file: "notes/password.md" }))
})
test("malformed backups, excluded paths and directory symlinks are rejected", async (t) => {
  const { run, root, put } = await setup(t)
  for (const name of [
    "../x.md",
    "/outside.md",
    "x\\y.md",
    "file.html",
    "private/foo.md",
    "templates/foo.md",
    "nested/.git/doc.md",
  ]) {
    await assert.rejects(run("transfer", { entries: [{ file: name, text: "unsafe" }] }))
  }
  await assert.rejects(
    run("transfer", { entries: [{ file, text: "bad" }], restore: true, format: "other" }),
  )
  await assert.rejects(
    run("transfer", { entries: [{ file, text: "---\ntags: [\n---\nOops" }] }),
    /YAML/,
  )
  await put("private/secret.md", "keep")
  await symlink(path.join(root, "private"), path.join(root, "notes"), "junction")
  const entries = [{ file: "redirect.md", text: "Test" }]
  const { token } = await run("transfer", { entries })
  await assert.rejects(run("transfer", { entries, confirm: token }), /symbolic/)
  assert.deepEqual(await readdir(path.join(root, "private")), ["secret.md"])
})

test("daily captures create once, append in order and preserve independent dates", async (t) => {
  const { run, get, put } = await setup(t)
  await run("daily", { date, body: "Morning [[plan]]" })
  await run("daily", { date, body: "## Weekly reflection\n\nEvening" })
  const text = await get("daily/" + date + ".md")
  assert.match(text, /Morning \[\[plan\]\]\n\n## Weekly reflection\n\nEvening/)
  await assert.rejects(run("daily", { date: "2026-02-30", body: "no" }))
  await put("notes/2026-01-02.md", "reserved")
  await assert.rejects(run("daily", { date: "2026-01-02", body: "no" }), /Another collection/)
})
test("a confirmed connection appends once and never changes the target", async (t) => {
  const { run, get, put } = await setup(t)
  await put(file, "My text")
  const target = "areas/books.md"
  await put(target, "My books")
  await run("connect", { file, target, date })
  await run("connect", { file, target, date })
  assert.equal((await run("open", { file })).body, "My text\n\n[[books]]")
  assert.equal(await get(target), "My books")
  await assert.rejects(run("connect", { file, target: "../unsafe.md", date }))
})
