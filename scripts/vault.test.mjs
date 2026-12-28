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

test("history uses revision checks, restores exact contents and keeps the replaced version", async (t) => {
  const { run, get, put } = await setup(t)
  await put(file, "Before\r\n")
  const opened = await run("open", { file })
  const { revision } = await run("edit", { ...opened, file, body: "After", date })
  const target = { file, kind: "history" }
  const [{ id }] = await run("records", target)
  assert.equal((await run("record", { ...target, id })).text, "Before\r\n")
  await assert.rejects(run("recover", { ...target, id, revision: opened.revision }), /changed/)
  await run("recover", { ...target, id, revision })
  assert.equal(await get(file), "Before\r\n")
  assert.equal((await run("records", target)).length, 2)
  await assert.rejects(run("record", { ...target, id: "../other.json" }), /Invalid/)
})
test("trash refuses conflicting files, works in nested folders and restores once", async (t) => {
  const { run, get, put } = await setup(t)
  await put(file, "Original")
  const { revision } = await run("open", { file })
  await assert.rejects(run("trash", { file, revision: "old" }), /changed/)
  const { id } = await run("trash", { file, revision })
  await assert.rejects(get(file), { code: "ENOENT" })
  const kind = "trash"
  assert.equal((await run("records", { kind }))[0].file, file)
  await put("projects/idea.md", "Other")
  await assert.rejects(run("recover", { kind, id }), /uses this name/)
  const second = await run("open", { file: "projects/idea.md" })
  await run("trash", { file: "projects/idea.md", revision: second.revision })
  await run("recover", { kind, id })
  assert.equal(await get(file), "Original")
  await assert.rejects(run("record", { kind, id }))
})
test("daily backups and digest tasks omit private folders, drafts and code examples", async (t) => {
  const { run, put } = await setup(t)
  const text = "- [ ] One task\n- [x] Done\n```\n- [ ] Code\n```"
  await put(file, text)
  await put("private/secret.md", text)
  await put("draft.md", "---\ndraft: true\n---\n" + text)
  assert.deepEqual(await run("tasks", { files: [file, "private/secret.md", "draft.md"] }), [
    { file, task: "One task" },
  ])
  await run("info")
  await run("info")
  const kind = "backups"
  const list = await run("records", { kind })
  assert.equal(list.length, 1)
  assert.deepEqual((await run("record", { kind, id: list[0].id })).entries, [{ file, text }])
})
test("attachments choose the extension from file contents and isolate unsafe filenames", async (t) => {
  const { run, get } = await setup(t)
  const name = "../danger](x).png"
  const data = Buffer.from("%PDF-1.5\n").toString("base64")
  const { markdown } = await run("attachment", { name, data })
  const path = markdown.match(/^\[[^\]]*\]\((attachments\/[a-z0-9-]+\.pdf)\)$/)[1]
  assert.equal(await get(path), "%PDF-1.5\n")
  await assert.rejects(run("attachment", { name, data: "SGVsbG8=" }), /Choose a PNG/)
})

test("Inbox gives duplicate captures independent filenames and retains source metadata", async (t) => {
  const { run, get } = await setup(t)
  const payload = {
    body: "A thought",
    date,
    source: "https://example.org/read",
    title: "An article",
  }
  const first = await run("capture", payload)
  const second = await run("capture", payload)
  assert.notEqual(first.file, second.file)
  assert.match(first.file, /^inbox\/capture-/)
  const raw = await get(first.file)
  assert.equal(parse(raw.split("---")[1]).source, payload.source)
  await assert.rejects(run("capture", { ...payload, source: "file:///test" }))
  await run(first.undo.action, first.undo)
  await assert.rejects(get(first.file), { code: "ENOENT" })
  assert.equal(await get(second.file), raw)
})
test("moves and their undo preserve Markdown, prevent path escapes and detect changes", async (t) => {
  const { run, put, get } = await setup(t)
  await put(file, "A thought\r\n")
  const { revision } = await run("open", { file })
  for (const collection of ["private", "../other", "daily", "notes"])
    await assert.rejects(run("move", { file, revision, collection }))
  const moved = await run("move", { file, revision, collection: "projects" })
  assert.equal(await get(moved.file), "A thought\r\n")
  await assert.rejects(get(file), { code: "ENOENT" })
  await run(moved.undo.action, moved.undo)
  assert.equal(await get(file), "A thought\r\n")
  await put(file, "Newer")
  await assert.rejects(run("move", { file, revision, collection: "archive" }), /changed/)
})
test("an edit, trash action or task completion returns a revision-safe undo", async (t) => {
  const { run, put, get } = await setup(t)
  const raw =
    "---\r\ntitle: Test\r\n---\r\n- [ ] Keep\r\n~~~\r\n- [ ] Code\r\n~~~\r\n1. [ ] Pick\r\n"
  await put(file, raw)
  await put("private/no.md", "- [ ] Hidden")
  await put("notes/draft.md", "---\ndraft: true\n---\n- [ ] Draft")
  const tasks = await run("taskList")
  assert.deepEqual(
    tasks.map((t) => t.task),
    ["Keep", "Pick"],
  )
  await assert.rejects(run("complete", { ...tasks[0], offset: 0 }), /changed/)
  const { undo } = await run("complete", tasks[1])
  assert.equal(await get(file), raw.replace("[ ] Pick", "[x] Pick"))
  await assert.rejects(run("complete", tasks[0]), /changed/)
  await run(undo.action, undo)
  assert.equal(await get(file), raw)
  const edited = await run("edit", { ...(await run("open", { file })), body: "New", file, date })
  await run(edited.undo.action, edited.undo)
  const trashed = await run("trash", { file, revision: tasks[0].revision })
  await run(trashed.undo.action, trashed.undo)
  assert.equal(await get(file), raw)
})
test("the unified task list goes beyond the weekly digest limit", async (t) => {
  const { run, put } = await setup(t)
  await put(file, "- [ ] Task\n".repeat(43))
  assert.equal((await run("taskList")).length, 43)
  assert.equal((await run("tasks", { files: [file] })).length, 20)
})

test("quick tasks create a daily note, append to it and undo without losing an entry", async (t) => {
  const { run, get } = await setup(t)
  const first = await run("addTask", { task: "Review [[plan]]", date, due: "2028-02-29" })
  assert.equal(first.file, "daily/" + date + ".md")
  const original = await get(first.file)
  assert.match(original, /\n- \[ \] Review \[\[plan\]\] 📅 2028-02-29\n$/)
  assert.equal(first.items[0].task, "Review [[plan]]")
  assert.equal(first.items[0].due, "2028-02-29")
  const second = await run("addTask", { task: "Email the team", date })
  assert.equal(await get(first.file), original + "- [ ] Email the team\n")
  assert.equal(second.items.length, 2)
  await assert.rejects(run(first.undo.action, first.undo), /changed/)
  await run(second.undo.action, second.undo)
  assert.equal(await get(first.file), original)
  await run(first.undo.action, first.undo)
  await assert.rejects(get(first.file), { code: "ENOENT" })
})

test("adding a project task preserves Markdown and rejects unsupported destinations", async (t) => {
  const { run, put, get } = await setup(t)
  const project = "projects/Plans/my-plan.md"
  const raw = "---\r\ntitle: Plan # leave this alone\r\n---\r\n\r\nAn idea."
  const task = "Finalize draft"
  await put(project, raw)
  const result = await run("addTask", { project, task, date })
  assert.equal(await get(project), raw + "\r\n- [ ] Finalize draft\r\n")
  await run(result.undo.action, result.undo)
  assert.equal(await get(project), raw)
  await put("projects/hidden.md", "---\nunlisted: true\n---\nhidden")
  await put("projects/code.md", "~~~md\n- [ ] Example")
  await put(file, "leave this alone")
  for (const target of [
    file,
    "projects/hidden.md",
    "projects/code.md",
    "projects/../notes/idea.md",
    "projects/missing.md",
  ])
    await assert.rejects(run("addTask", { project: target, task, date }))
  for (const bad of [
    { task: " " },
    { task: "Two\nlines" },
    { date: "2025-02-29" },
    { due: "2026-02-30" },
    { due: 123 },
  ])
    await assert.rejects(run("addTask", { task, date, ...bad }))
  assert.equal(await get(file), "leave this alone")
  assert.equal(await get("projects/code.md"), "~~~md\n- [ ] Example")
})

test("rescheduling preserves CRLF, whitespace and surrounding text, and refreshes later offsets", async (t) => {
  const { run, put, get } = await setup(t)
  const raw =
    "---\r\ntitle: Agenda\r\n---\r\n\r\n  1. [ ] Call 📞 about 2026-02-05  \r\n* [ ] Next 📅 2026-05-01\r\n"
  await put(file, raw)
  const [first, next] = await run("taskList")
  assert.equal(first.due, "")
  assert.equal(next.due, "2026-05-01")
  await assert.rejects(run("schedule", { ...first, due: "2026-13-01" }))
  const { items } = await run("schedule", { ...first, due: date })
  const scheduled = raw.replace("2026-02-05", "2026-02-05 📅 " + date)
  assert.equal(await get(file), scheduled)
  await assert.rejects(run("complete", next), /changed/)
  const done = await run("complete", items[1])
  assert.equal(await get(file), scheduled.replace("[ ] Next", "[x] Next"))
  await run(done.undo.action, done.undo)
  const moved = await run("schedule", { ...items[0], due: "2027-01-01" })
  assert.equal(await get(file), scheduled.replace(date, "2027-01-01"))
  await run("schedule", { ...moved.items[0], due: "" })
  assert.equal(await get(file), raw)
  await put(file, raw + "External edit")
  await assert.rejects(run("schedule", { ...first, due: date }), /changed/)
  assert.equal(await get(file), raw + "External edit")
})

test("dates in prose, invalid calendar markers and fenced checklists are not deadlines", async (t) => {
  const { run, put } = await setup(t)
  await put(
    file,
    "- [ ] Read 📅 2026-04-05 later\n- [ ] Check 📅 2026-02-29\n~~~md\n- [ ] Example 📅 2026-04-05\n~~~\n+ [ ] Write 📅 2026-04-05\n",
  )
  assert.deepEqual(
    (await run("taskList")).map((t) => [t.task, t.due]),
    [
      ["Read 📅 2026-04-05 later", ""],
      ["Check 📅 2026-02-29", ""],
      ["Write", "2026-04-05"],
    ],
  )
  assert.equal((await run("tasks", { files: [file] })).at(-1).task, "Write 📅 2026-04-05")
})

test("storage status is read-only and manual snapshots can repeat on the same day", async (t) => {
  const { run, put, root } = await setup(t)
  assert.equal((await run("storage")).copies, 0)
  await assert.rejects(run("backupNow"), /Add a note/)
  await put(file, "First version")
  const first = await run("backupNow")
  assert.equal(first.copies, 1)
  assert.ok(first.last > 0)
  assert.equal(path.basename(first.location), path.basename(root))
  await put(file, "Second version")
  const second = await run("backupNow")
  assert.equal(second.copies, 2)
  assert.deepEqual(await run("storage"), second)
})

test("a recurring task keeps the original checkbox, inserts the next occurrence and undoes both", async (t) => {
  const { run, put, get } = await setup(t)
  const text =
    "---\r\ntitle: Work\r\n---\r\n\r\n  - [ ] Check totals 🔁 monthly ⏰ 09:00 📅 2028-01-31\r\n- [ ] Other\r\n"
  await put(file, text)
  const [row] = await run("taskList")
  assert.equal(row.repeat, "monthly")
  assert.equal(row.time, "09:00")
  assert.equal(row.task, "Check totals")
  const { items, undo } = await run("complete", row)
  assert.equal(items[0].due, "2028-02-29")
  assert.equal(items[1].task, "Other")
  assert.match(
    await get(file),
    /  - \[x\] Check totals.*\r\n  - \[ \] Check totals 🔁 monthly ⏰ 09:00 📅 2028-02-29/,
  )
  await run(undo.action, undo)
  assert.equal(await get(file), text)
})
test("time and recurrence are validated and a snooze preserves the repeat rule", async (t) => {
  const { run } = await setup(t)
  for (const invalid of [{ time: "25:90" }, { repeat: "often" }, { time: "10:00", due: "" }]) {
    await assert.rejects(run("addTask", { task: "Test", date, due: date, ...invalid }))
  }
  const {
    items: [row],
  } = await run("addTask", {
    task: "Weekly review",
    date,
    due: date,
    time: "09:00",
    repeat: "weekly",
  })
  const {
    items: [later],
  } = await run("schedule", { ...row, time: "09:15" })
  assert.equal(later.time, "09:15")
  assert.equal(later.repeat, "weekly")
  const {
    items: [next],
  } = await run("complete", later)
  assert.equal(next.due, "2026-05-02")
})
test("only explicitly paired visible paths can enter device sync", async (t) => {
  const { put, run } = await setup(t)
  await put(file, "Selected")
  await put("projects/idea.md", "Same name elsewhere")
  await put("notes/hidden.md", "---\nunlisted: true\n---\nSecret")
  const selected = await run("syncRead", {
    files: { one: file, two: "notes/hidden.md", three: "resources/idea.md" },
  }).catch(() => null)
  assert.equal(selected, null)
  const entries = await run("syncRead", {
    files: {
      ["a".repeat(24)]: file,
      ["b".repeat(24)]: "notes/hidden.md",
      ["c".repeat(24)]: "resources/idea.md",
    },
  })
  assert.deepEqual(
    entries.map((item) => item.text),
    ["Selected"],
  )
  await assert.rejects(run("syncRead", { files: { ["a".repeat(24)]: "private/secret.md" } }))
})
