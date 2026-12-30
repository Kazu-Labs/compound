import { syncOrigin } from "./sync-origin.mjs"
import { finishTask } from "../quartz/static/pocket/schedule.js"
import { calendarDay, captureText, dueSuffix, unfinished } from "./workflows.mjs"
import { createHash, randomUUID } from "node:crypto"
import { readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises"
import path from "node:path"
import { slugifyFilePath } from "@quartz-community/utils/path"
import { isMap, parseDocument } from "yaml"
import {
  dailyBackup,
  safeFolder,
  storage,
  snapshot,
  records,
  readRecord,
  restored,
} from "./snapshots.mjs"
import { attach, receiveMedia, readMedia } from "./attachments.mjs"
import { walkContent } from "./lib.mjs"
import { collections, prepareNote, wikiLinks } from "./note.mjs"

export class VaultError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

const hash = (text) => createHash("sha256").update(text).digest("hex")
const conflict = () =>
  new VaultError("This note changed on disk. Copy your draft or reload the latest version.", 409)
const format = "compound-markdown-v1"
export const maxBytes = 32 * 1024 * 1024
const checkName = (part) =>
  !/^[. ]|[. ]$|[<>:"|?*\\#%\x00-\x1f]|^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)|^(?:private|templates)$/i.test(
    part,
  ) && Buffer.byteLength(part) <= 250

function safePath(file) {
  if (typeof file !== "string" || !file.endsWith(".md")) return false
  const parts = file.split("/")
  return parts.every((part) => part && checkName(part))
}
function validPath(file) {
  if (!safePath(file)) return false
  const slug = slugifyFilePath(file).split("/").pop()
  return !!slug && slug !== "index" && !collections.includes(slug)
}

// Only manage Markdown notes. Never follow symlinks or descend into excluded folders.
function inventory(root) {
  return walkContent(root).map((name) => path.relative(root, name).split(path.sep).join("/"))
}
export function noteKey(file) {
  return slugifyFilePath(path.basename(file)).normalize("NFC").toLowerCase()
}
async function source(root, file) {
  const name = path.join(root, file)
  if ((await realpath(name)) !== name) throw new VaultError("Cannot open a symbolic link.")
  const bytes = await readFile(name)
  const text = bytes.toString("utf8")
  if (!bytes.equals(Buffer.from(text)))
    throw new VaultError("Use UTF-8 encoding for Markdown files.")
  return text
}

function parseNote(text, file) {
  const normalized = text.replaceAll("\r\n", "\n")
  const parts = normalized.match(/^---[ \t]*\n([\s\S]*?)^---[ \t]*(?:\n|$)/m)
  const header = parts?.index === 0 ? parts : null
  if (!header && /^---\s*\n/.test(normalized))
    throw new VaultError("Check the YAML header in " + file)
  const doc = parseDocument(header?.[1] || "")
  if (doc.errors.length || (doc.contents && !isMap(doc.contents)))
    throw new VaultError("Check the YAML header in " + file)
  const meta = doc.toJS({ maxAliasCount: 20 }) ?? {}
  if (!doc.contents) doc.contents = doc.createNode({})
  if (isMap(doc.contents)) doc.contents.flow = false
  const tags = Array.isArray(meta.tags) ? meta.tags.join(", ") : String(meta.tags ?? "")
  const title = String(meta.title || path.basename(file, ".md"))
  const body = normalized
    .slice(header?.[0].length ?? 0)
    .replace(/^\n/, "")
    .replace(/\n$/, "")
  return { doc, meta, title, tags, body }
}

function edited(text, input, previous) {
  const { title, tags, body, file, date } = input
  if (
    typeof body !== "string" ||
    !body.trim() ||
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 160 ||
    typeof tags !== "string" ||
    tags.length > 500 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
  )
    throw new VaultError("Check the title, tags and note text.")
  const { doc, meta } = previous
  if (previous.title !== title || !meta.title) doc.set("title", title.trim())
  if (previous.tags !== tags)
    doc.set("tags", [
      ...new Set(
        tags
          .split(",")
          .map((s) => s.trim().replace(/^#/, ""))
          .filter(Boolean),
      ),
    ])
  // Keep manually declared relationships when removing an inline link.
  const old = new Set(wikiLinks(previous.body))
  const extra = Array.isArray(meta.links) ? meta.links.filter((s) => !old.has(s)) : []
  if (!meta.links || Array.isArray(meta.links))
    doc.set("links", [...new Set([...extra, ...wikiLinks(body)])])
  if (!file.startsWith("daily/") || !meta.date) doc.set("date", date)
  const result = "---\n" + doc.toString({ lineWidth: 0 }) + "---\n\n" + body + "\n"
  return text.includes("\r\n") ? result.replaceAll("\n", "\r\n") : result
}

function undoEdit(file, id, text, label = "Changes saved") {
  return id
    ? { action: "recover", kind: "history", file, id, revision: hash(text), label }
    : undefined
}
async function replace(root, file, text, revision) {
  const target = path.join(root, file)
  const temp = path.join(path.dirname(target), "." + randomUUID() + ".tmp")
  try {
    await writeFile(temp, text, { flag: "wx", mode: (await stat(target)).mode })
    const before = await source(root, file)
    if (hash(before) !== revision) throw conflict()
    if (before === text) return
    const id = await snapshot(root, file, before)
    if (hash(await source(root, file)) !== revision) throw conflict()
    await rename(temp, target)
    return id
  } finally {
    await rm(temp, { force: true })
  }
}

// Only pristine examples from the shipped notebook can be moved by Start fresh.
const samples = new Map([
  ["areas/reading.md", "9971fad0fac42f9884815c06c82dbc7a682cb8dc10384293ec61a43cce1c735c"],
  ["daily/2026-08-31.md", "26ec36d1de4a95caa2836faa5034f2648dc8b67344dd57e08832d598022a0937"],
  [
    "notes/asymmetric-positioning.md",
    "29ab2e773efcddd491d7916e30a53cbeae7ef02abdb930504531af388b0b5e28",
  ],
  [
    "notes/deception-in-conflict.md",
    "7bc2dd4bda9d4fad0193f5a4454cf1e17bad81dfb350480c1f342ebbfa65ba2e",
  ],
  [
    "projects/compound-vault-mvp.md",
    "66c2213146db7e2fb57b1f239a4e68d766fc01b06882754d425040274c3f3003",
  ],
  [
    "resources/the-art-of-war.md",
    "4b1e5db91be1704c1732e88afd6f5ee759a45f5606e98f85b817671c6a40ada6",
  ],
])

async function pristine(root, files) {
  const found = []
  for (const [file, digest] of samples) {
    if (
      files.includes(file) &&
      hash((await source(root, file)).replaceAll("\r\n", "\n")) === digest
    )
      found.push(file)
  }
  return found
}

async function recovery(root, entries) {
  const dir = await storage(root, "recovery")
  const name = "before-" + Date.now() + "-" + randomUUID().slice(0, 8) + ".json"
  await writeFile(path.join(dir, name), JSON.stringify({ format, entries }), {
    flag: "wx",
    mode: 0o600,
  })
}

function hidden(meta) {
  return meta.draft || meta.unlisted || meta.encrypted || meta.password
}

async function planTransfer(root, files, input) {
  const { entries, restore, overwrite } = input
  if (!Array.isArray(entries) || !entries.length || (restore && input.format !== format))
    throw new VaultError("Select Markdown files or a Compound backup.")
  const taken = new Set(files.map(noteKey))
  const paths = new Set(files)
  const skipped = []
  const changes = []
  const originals = []
  const seen = new Set()
  for (const entry of entries) {
    const name = entry?.file
    const text = entry?.text
    if (!safePath(name) || typeof text !== "string" || text.includes("\0"))
      throw new VaultError("This selection contains an unsupported file or path.")
    const file = restore ? name : "notes/" + name
    const key = noteKey(file)
    if (!validPath(file) || seen.has(key) || (taken.has(key) && !(restore && paths.has(file)))) {
      skipped.push(name)
      continue
    }
    seen.add(key)
    const { meta } = parseNote(text, file)
    if (hidden(meta)) {
      skipped.push(name)
      continue
    }
    // Alias redirects generate output paths. Only accept simple relative aliases.
    for (const alias of [meta.alias, meta.aliases, meta.permalink].flat()) {
      if (
        alias != null &&
        (typeof alias !== "string" || !alias.split("/").every((part) => part && checkName(part)))
      )
        throw new VaultError("Review aliases or permalinks in " + file + " before importing.")
    }
    let revision = null
    if (taken.has(key)) {
      const old = await source(root, file)
      if (old === text || !overwrite || hidden(parseNote(old, file).meta)) {
        skipped.push(name)
        continue
      }
      originals.push({ file, text: old })
      revision = hash(old)
    }
    changes.push({ file, text, revision })
  }
  const token = hash(JSON.stringify(changes))
  const preview = {
    files: changes.map((change) => change.file),
    skipped,
    replace: originals.length,
    token,
  }
  return { changes, originals, preview }
}

// ZIP restores can only add new notes. Keep the same path, alias and visibility
// checks as JSON restores without exposing an overwrite option.
export function planAdditions(root, entries) {
  return planTransfer(root, inventory(root), { entries, format, restore: true })
}

async function transfer(root, files, input) {
  const { changes, originals, preview } = await planTransfer(root, files, input)
  if (!input.confirm) return preview
  if (input.confirm !== preview.token)
    throw new VaultError("Your notebook changed. Review the files again.", 409)
  if (originals.length) await recovery(root, originals)
  for (const { file, text, revision } of changes) {
    if (revision) await replace(root, file, text, revision)
    else {
      await safeFolder(root, file.split("/").slice(0, -1))
      await writeFile(path.join(root, file), text, { flag: "wx", mode: 0o600 })
    }
  }
  return preview
}

function taskRows(file, text, revision = hash(text)) {
  return unfinished(text).map(({ end, suffix, ...row }) => ({ file, revision, ...row }))
}

function checkDue(due) {
  if (due !== "" && !calendarDay(due)) throw new VaultError("Choose a valid due date.")
}

async function addTask(root, files, { task, due = "", date, project, time, repeat }) {
  if (
    typeof task !== "string" ||
    !task.trim() ||
    task.length > 500 ||
    /[\r\n\0\u2028\u2029]/.test(task)
  )
    throw new VaultError("Enter one task, up to 500 characters.")
  if (!calendarDay(date)) throw new VaultError("Check today’s date.")
  checkDue(due)
  const file = project ?? "daily/" + date + ".md"
  if (
    project != null &&
    (!validPath(file) || !file.startsWith("projects/") || !files.includes(file))
  )
    throw new VaultError("This project is unavailable.")
  const entry = "- [ ] " + task.trim() + dueSuffix(due, time, repeat)
  if (!files.includes(file)) {
    if (files.some((name) => noteKey(name) === date))
      throw new VaultError(
        "Another collection already has a note named " + date + ". Rename it first.",
      )
    const { markdown } = prepareNote({
      title: "Daily log · " + date,
      collection: "daily",
      date,
      tags: "daily",
      body: entry,
    })
    await safeFolder(root, ["daily"])
    await writeFile(path.join(root, file), markdown, { flag: "wx", mode: 0o600 })
    return {
      file,
      items: taskRows(file, markdown),
      undo: { action: "trash", file, revision: hash(markdown), label: "Task added" },
    }
  }
  const text = await source(root, file)
  if (hidden(parseNote(text, file).meta))
    throw new VaultError("Cannot add a task to a hidden note.")
  const newline = text.includes("\r\n") ? "\r\n" : "\n"
  const next = text + (text.endsWith("\n") || !text ? "" : newline) + entry + newline
  const items = taskRows(file, next)
  if (!items.length || items.at(-1).offset < text.length)
    throw new VaultError("Close the code block at the end of the note before adding a task.")
  const id = await replace(root, file, next, hash(text))
  return { file, items, undo: undoEdit(file, id, next, "Task added") }
}

export async function vaultRequest(directory, input) {
  const root = await realpath(directory)
  const files = inventory(root)
  switch (input.action) {
    case "syncReceive": {
      try {
        await receiveMedia(root, input.media)
      } catch {
        throw new VaultError(
          "Check synced attachments for an unsupported format or filename conflict.",
        )
      }
      return {}
    }
    case "syncMedia":
    case "syncRead": {
      const selected = Object.entries(input.files)
      const paired = new Set(Object.values(input.files))
      const assigned = new Set(Object.keys(input.files))
      if (Array.isArray(input.collections) && /^[a-f0-9]{24}$/.test(input.device))
        for (const file of files) {
          const collection = file.split("/")[0]
          if (
            validPath(file) &&
            collections.includes(collection) &&
            input.collections.includes(collection) &&
            !paired.has(file)
          ) {
            // A moved note keeps its ID. Reusing its old path must create a new note,
            // with the same ID on retries until the client stores the mapping.
            const seed = input.device + ":" + file
            let id = hash(seed).slice(0, 24)
            for (let i = 1; assigned.has(id); i++) id = hash(seed + "\0" + i).slice(0, 24)
            assigned.add(id)
            selected.push([id, file])
          }
        }
      if (selected.length > 2500) throw new VaultError("Sync up to 2,500 notes.")
      const result = []
      let bytes = 0
      for (const [id, name] of selected) {
        if (!/^[a-f0-9]{24}$/.test(id) || !validPath(name))
          throw new VaultError("Check paired files.")
        const file = files.includes(name) ? name : null
        if (!file || !validPath(file)) continue
        const text = await source(root, file)
        const { meta, title, body, tags } = parseNote(text, file)
        if (hidden(meta) || meta.private || !body.trim()) continue
        bytes += Buffer.byteLength(text)
        if (bytes > 3000000) throw new VaultError("Sync up to 3 MB of notes.")
        result.push({
          id,
          title,
          text: body,
          tags,
          file,
          slug: slugifyFilePath(file),
          revision: hash(text),
        })
      }
      if (input.action === "syncMedia") {
        try {
          return await readMedia(
            root,
            result.map((item) => item.text),
          )
        } catch {
          throw new VaultError(
            "Check the selected attachments. Include up to 2.2 MB of local images, recordings or PDFs.",
          )
        }
      }
      return result
    }
    case "storage":
    case "backupNow": {
      if (input.action === "backupNow") {
        const created = await dailyBackup(
          root,
          () => vaultRequest(root, { action: "backup" }),
          true,
        )
        if (!created) throw new VaultError("Add a note before making a backup.")
      }
      const backups = await records(root, "backups")
      return {
        location: root,
        external: !!process.env.COMPOUND_EXTERNAL,
        copies: backups.length,
        last: backups[0]?.date,
      }
    }
    case "info": {
      const id = hash(root + ":" + (await stat(root)).birthtimeMs)
      let backupWarning = "",
        lastBackup
      try {
        lastBackup = await dailyBackup(root, () => vaultRequest(root, { action: "backup" }))
      } catch {
        backupWarning = "Automatic backup unavailable. Copy your notes folder to keep a backup."
      }
      return {
        id,
        syncOrigin: process.env.COMPOUND_SYNC_URL || syncOrigin,
        external: !!process.env.COMPOUND_EXTERNAL,
        examples: (await pristine(root, files)).length,
        backupWarning,
        lastBackup,
      }
    }
    case "capture": {
      let item
      try {
        item = captureText(input)
      } catch {
        throw new VaultError("Enter a thought or a valid web address, up to 100,000 characters.")
      }
      const { file, markdown } = item
      await safeFolder(root, ["inbox"])
      await writeFile(path.join(root, file), markdown, { flag: "wx", mode: 0o600 })
      return {
        file,
        undo: { action: "trash", file, revision: hash(markdown), label: "Saved to Inbox" },
      }
    }
    case "move": {
      const { file, collection, revision } = input
      const previous = typeof file === "string" ? file.split("/")[0] : ""
      const allowed = (name) => collections.includes(name) && name !== "daily"
      if (
        !validPath(file) ||
        !files.includes(file) ||
        !allowed(previous) ||
        file.split("/").length !== 2 ||
        !allowed(collection) ||
        previous === collection
      )
        throw new VaultError("Choose another collection.")
      const target = collection + "/" + path.basename(file)
      if (files.some((f) => f !== file && noteKey(f) === noteKey(target)))
        throw new VaultError("Another note has this filename.")
      const text = await source(root, file)
      if (hash(text) !== revision || hidden(parseNote(text, file).meta)) throw conflict()
      await safeFolder(root, [collection])
      await snapshot(root, file, text)
      // An interrupted move may leave two copies. Never overwrite the destination.
      await writeFile(path.join(root, target), text, { flag: "wx", mode: 0o600 })
      if (
        hash(await source(root, file)) !== revision ||
        hash(await source(root, target)) !== revision
      )
        throw conflict()
      await rm(path.join(root, file))
      return {
        file: target,
        fromSlug: slugifyFilePath(file),
        toSlug: slugifyFilePath(target),
        undo: { action: "move", file: target, collection: previous, revision, label: "Note moved" },
      }
    }
    case "addTask":
      return addTask(root, files, input)
    case "schedule":
    case "complete": {
      const { file, revision, offset, due } = input
      if (!files.includes(file) || !validPath(file))
        throw new VaultError("This task is unavailable.")
      const text = await source(root, file)
      if (hash(text) !== revision || hidden(parseNote(text, file).meta)) throw conflict()
      const row = unfinished(text).find((task) => task.offset === offset)
      if (!row) throw conflict()
      const complete = input.action === "complete"
      if (!complete) checkDue(due)
      const next = complete
        ? finishTask(text, row)
        : text.slice(0, row.suffix) + dueSuffix(due, input.time, input.repeat) + text.slice(row.end)
      const id = await replace(root, file, next, revision)
      const label = complete ? "Task completed" : due ? "Due date updated" : "Due date removed"
      // Scheduling can shift every following offset in this file.
      return {
        file,
        revision: hash(next),
        items: taskRows(file, next),
        undo: undoEdit(file, id, next, label),
      }
    }
    case "tasks":
    case "taskList": {
      const digest = input.action === "tasks"
      const chosen = input.files ? new Set(input.files) : null
      const scope = files.filter((f) => (!chosen || chosen.has(f)) && validPath(f))
      const items = []
      for (let i = 0; i < scope.length; i += 16) {
        const batch = await Promise.all(
          scope.slice(i, i + 16).map(async (file) => {
            const text = await source(root, file)
            if (!text.includes("[ ]") || hidden(parseNote(text, file).meta)) return []
            if (digest)
              return unfinished(text).map(({ task, due }) => ({
                file,
                task: (task + dueSuffix(due)).slice(0, 180),
              }))
            return taskRows(file, text)
          }),
        )
        items.push(...batch.flat())
        if (digest && items.length >= 20) return items.slice(0, 20)
      }
      return items
    }

    case "attachment":
      try {
        return await attach(root, input)
      } catch {
        throw new VaultError(
          "Choose a PNG, JPG, GIF, WebP or PDF up to 12 MB and check folder permissions.",
        )
      }
    case "records":
      if (input.kind === "history") await vaultRequest(root, { action: "open", file: input.file })
      return records(root, input.kind, input.file)
    case "record":
    case "recover": {
      const { kind, id } = input
      if (kind === "history") await vaultRequest(root, { action: "open", file: input.file })
      const copy = await readRecord(root, kind, input.file, id)
      if (kind === "backups" && input.action === "record") return copy
      const { file, text } = copy
      if (!validPath(file) || typeof text !== "string" || hidden(parseNote(text, file).meta))
        throw new VaultError("Invalid saved note.")
      if (input.action === "record") return { file, text }
      if (kind === "history" && file === input.file && files.includes(file)) {
        const now = await source(root, file)
        if (hidden(parseNote(now, file).meta) || hash(now) !== input.revision) throw conflict()
        await replace(root, file, text, input.revision)
      } else if (kind === "trash") {
        if (files.some((f) => noteKey(f) === noteKey(file)))
          throw new VaultError("Another note uses this name. Rename it before restoring.", 409)
        await safeFolder(root, file.split("/").slice(0, -1))
        await writeFile(path.join(root, file), text, { flag: "wx", mode: 0o600 })
        await restored(root, id)
      } else throw new VaultError("Unable to restore this copy.")
      return { file }
    }
    case "trash": {
      const { file, revision } = input
      if (!validPath(file) || !files.includes(file)) throw new VaultError("Note unavailable.")
      const text = await source(root, file)
      if (hidden(parseNote(text, file).meta) || hash(text) !== revision) throw conflict()
      const id = await snapshot(root, file, text, true)
      if (hash(await source(root, file)) !== revision) throw conflict()
      await rm(path.join(root, file))
      return { file, id, undo: { action: "recover", kind: "trash", id, label: "Moved to Trash" } }
    }
    case "fresh": {
      const examples = await pristine(root, files)
      const entries = []
      for (const file of examples) entries.push({ file, text: await source(root, file) })
      if (entries.length) {
        await recovery(root, entries)
        for (const { file } of entries) {
          if (hash((await source(root, file)).replaceAll("\r\n", "\n")) !== samples.get(file))
            throw conflict()
          await rm(path.join(root, file))
        }
      }
      return { count: entries.length }
    }
    case "daily":
    case "connect": {
      const { date } = input
      const daily = input.action === "daily"
      const file = daily ? "daily/" + date + ".md" : input.file
      let entry
      if (daily) {
        const { markdown } = prepareNote({
          title: "Daily log · " + date,
          body: input.body,
          collection: "daily",
          date,
          tags: "daily",
        })
        entry = input.body.trim()
        if (!files.includes(file)) {
          if (files.some((name) => noteKey(name) === date))
            throw new VaultError(
              "Another collection already has a note named " + date + ". Rename it first.",
            )
          await safeFolder(root, ["daily"])
          await writeFile(path.join(root, file), markdown, { flag: "wx", mode: 0o600 })
          return { file }
        }
      } else {
        const { target } = input
        if (
          !files.includes(target) ||
          !validPath(target) ||
          target === file ||
          hidden(parseNote(await source(root, target), target).meta)
        )
          throw new VaultError("Choose a different visible note.")
        entry = "[[" + path.basename(target, ".md") + "]]"
      }
      if (!files.includes(file) || !validPath(file))
        throw new VaultError("This note is unavailable.")
      const text = await source(root, file)
      const previous = parseNote(text, file)
      if (hidden(previous.meta)) throw new VaultError("Cannot append to a hidden note.")
      if (!daily && wikiLinks(previous.body).includes(path.basename(input.target, ".md")))
        return { file }
      const body = previous.body ? previous.body + "\n\n" + entry : entry
      const next = edited(
        text,
        { file, date, title: previous.title, tags: previous.tags, body },
        previous,
      )
      const id = await replace(root, file, next, hash(text))
      return { file, undo: undoEdit(file, id, next) }
    }
    case "open":
    case "edit": {
      const { file } = input
      if (!files.includes(file) || !validPath(file))
        throw new VaultError("This note is unavailable. Open it in your text editor.")
      const text = await source(root, file)
      const revision = hash(text)
      const previous = parseNote(text, file)
      const { title, tags, body, meta } = previous
      if (hidden(meta)) throw new VaultError("Open hidden notes in your text editor.")
      if (input.action === "open") {
        return { title, tags, body, revision }
      }
      if (revision !== input.revision) throw conflict()
      const next = edited(text, input, previous)
      const id = await replace(root, file, next, revision)
      return { file, revision: hash(next), undo: undoEdit(file, id, next) }
    }
    case "backup": {
      const entries = []
      const selection = input.files ? new Set(input.files) : null
      for (const file of files) {
        if (selection && !selection.has(file)) continue
        if (slugifyFilePath(file).split("/").pop() === "index") continue
        if (!validPath(file))
          throw new VaultError(
            "Unsupported path in your notebook. Copy content/ for a complete backup.",
          )
        const text = await source(root, file)
        const { meta } = parseNote(text, file)
        if (!hidden(meta)) entries.push({ file, text })
      }
      if (Buffer.byteLength(JSON.stringify(entries)) > maxBytes - 1024)
        throw new VaultError("For a large notebook, copy the content/ folder instead.")
      return { format, entries }
    }
    case "transfer":
      return transfer(root, files, input)
    default:
      throw new VaultError("Unknown notebook action.")
  }
}
