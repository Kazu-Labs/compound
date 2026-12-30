import { lstat, readFile, realpath, stat, writeFile } from "node:fs/promises"
import path from "node:path"
import { zipSync, strToU8 } from "fflate"
import { fromBufferPromise } from "yauzl"
import { crc32 } from "node:zlib"
import { createHash } from "node:crypto"
import { buffer } from "node:stream/consumers"
import { portableMarker } from "./note.mjs"
import { mediaType } from "./attachments.mjs"
import { safeFolder } from "./snapshots.mjs"
import { maxBytes, planAdditions, vaultRequest, VaultError } from "./vault.mjs"

// Only follow links written by Compound. Never walk the attachments folder,
// resolve arbitrary Markdown destinations or fetch a remote image.
const link =
  /\x60{3}[\s\S]*?(?:\x60{3}|$)|~{3}[\s\S]*?(?:~{3}|$)|\x60[^\x60\n]*\x60|(!?\[[^\]\n]*\]\()((?:\.\.\/)*)(attachments\/(?:[a-z0-9-]{1,48}-[a-f0-9]{8}-[a-f0-9]{3}\.(?:png|jpg|webp|gif|pdf)|voice-[a-f0-9]{24}\.(?:webm|m4a|wav)))\)/g
const cap = 128 * 1024 * 1024

// Reserve room for the ZIP directory and headers above the uncompressed data limit.
export const maxArchiveBytes = cap + 16 * 1024 * 1024

function rewriteLinks(file, text, linked, restoring = false) {
  const prefix = "../".repeat(file.split("/").length - 1)
  return text.replace(link, (all, label, relative, name) => {
    if (!name || (relative && relative !== prefix)) return all
    linked.add(name)
    return label + (restoring ? "" : prefix) + name + ")"
  })
}

export async function portable(directory, selection, media = true) {
  const root = await realpath(directory)
  if (
    selection !== undefined &&
    (!Array.isArray(selection) ||
      !selection.length ||
      selection.length > 2500 ||
      selection.some((f) => typeof f !== "string"))
  )
    throw new VaultError("Choose 1–2,500 notes.")
  const { entries } = await vaultRequest(root, { action: "backup", files: selection })
  if (selection && selection.length !== entries.length)
    throw new VaultError("A selected note is unavailable. Check your selection.")
  if (!entries.length) throw new VaultError("Add a note before exporting.")
  const linked = new Set()
  const files = Object.create(null)
  let bytes = 0
  for (const { file, text } of entries) {
    const clean = media ? rewriteLinks(file, text, linked) : text
    files[file] = strToU8(clean)
    bytes += files[file].length
  }
  if (entries.length + linked.size > 60000 || bytes > cap)
    throw new VaultError("Copy your notes folder to export this large notebook.")
  for (const name of linked) {
    const filename = path.join(root, name)
    try {
      if ((await realpath(filename)) !== filename) throw Error()
      const info = await stat(filename)
      if (!info.isFile() || info.size > 12 * 1024 * 1024) throw Error()
      if (bytes + info.size > cap)
        throw new VaultError("The ZIP would exceed 128 MB. Copy your notes folder instead.")
      const media = await readFile(filename)
      if (media.length !== info.size) throw Error()
      files[name] = [media, { level: 0 }]
      bytes += media.length
    } catch (e) {
      if (e instanceof VaultError) throw e
      throw new VaultError("Cannot include " + name + ". Check the attachment before exporting.")
    }
  }
  // Tag the standard ZIP comment so Import ZIP can recognize a renamed export.
  // zipSync emits an empty comment with its two-byte length at the very end.
  const zip = zipSync(files, { level: 3 })
  if (zip.length + portableMarker.length > maxArchiveBytes)
    throw new VaultError("Copy your notes folder to export this large notebook.")
  const archive = Buffer.concat([zip, Buffer.from(portableMarker)])
  archive.writeUInt16LE(portableMarker.length, zip.length - 2)
  return { archive, notes: entries.length, attachments: linked.size }
}

// Read only Markdown and explicitly linked Compound media. Never extract the ZIP.
async function checkedBytes(zip, entry) {
  const bytes = await buffer(await zip.openReadStreamPromise(entry))
  if (bytes.length !== entry.uncompressedSize || crc32(bytes) !== entry.crc32)
    throw new VaultError("The ZIP is damaged. Choose another copy.")
  return bytes
}

async function destination(root, name) {
  let target = root
  const final = path.join(root, name)
  for (const part of name.split("/")) {
    target = path.join(target, part)
    let info
    try {
      info = await lstat(target)
    } catch (error) {
      if (error.code === "ENOENT") return
      throw error
    }
    if (target === final && info.isFile()) return info
    if (!info.isDirectory() || target === final)
      throw new VaultError("Cannot restore through a link or conflicting path. Check " + name)
  }
}

async function prepareZip(root, zip) {
  if (zip.entryCount > 60000) throw new VaultError("Too many files in this ZIP.")
  const index = new Map()
  const entries = []
  const decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })
  let total = 0,
    markdown = 0
  for await (const entry of zip.eachEntry()) {
    const file = entry.fileName
    total += entry.uncompressedSize
    if (total > cap) throw new VaultError("The expanded ZIP exceeds 128 MB.")
    if (index.has(file) || entry.isEncrypted() || entry.externalFileAttributes >>> 28 === 10)
      throw new VaultError("Choose an export without duplicate paths, encrypted files or links.")
    index.set(file, entry)
    if (
      !file.endsWith(".md") ||
      file.split("/").some((part) => /^\.|^(private|templates)$/i.test(part))
    )
      continue
    markdown += entry.uncompressedSize
    if (markdown > maxBytes) throw new VaultError("The ZIP contains more than 32 MB of Markdown.")
    entries.push({ file, text: decoder.decode(await checkedBytes(zip, entry)) })
  }
  if (!entries.length) throw new VaultError("No visible Markdown notes found in this ZIP.")
  const { preview, changes } = await planAdditions(root, entries)
  const linked = new Set()
  const planned = new Set(preview.files.map((name) => name.normalize("NFC").toLowerCase()))
  for (const change of changes) {
    const parts = change.file.normalize("NFC").toLowerCase().split("/")
    while (parts.length > 1) {
      parts.pop()
      if (planned.has(parts.join("/")))
        throw new VaultError("A note and folder share the same path. Check " + change.file)
    }
    if (await destination(root, change.file))
      throw new VaultError("Check the existing path " + change.file + " before restoring.")
    change.text = rewriteLinks(change.file, change.text, linked, true)
  }
  const media = new Map()
  for (const file of linked) {
    const entry = index.get(file)
    if (!entry || entry.uncompressedSize > 12 * 1024 * 1024)
      throw new VaultError("The ZIP is missing a valid attachment. Check " + file)
    const bytes = await checkedBytes(zip, entry)
    if (mediaType(bytes) !== file.split(".").pop())
      throw new VaultError("Unsupported attachment in the ZIP. Check " + file)
    const existing = await destination(root, file)
    if (!existing) media.set(file, bytes)
    else if (
      existing.size !== bytes.length ||
      !(await readFile(path.join(root, file))).equals(bytes)
    )
      throw new VaultError(
        "A different attachment already exists at " + file + ". Restore into a separate notebook.",
      )
  }
  return { preview, changes, media, reused: linked.size - media.size }
}

export async function restoreZip(directory, archive, confirm) {
  if (archive.length > maxArchiveBytes) throw new VaultError("Choose a ZIP under 144 MB.")
  const root = await realpath(directory)
  let zip, plan
  try {
    zip = await fromBufferPromise(archive, { strictFileNames: true, autoClose: false })
    plan = await prepareZip(root, zip)
  } catch (e) {
    if (e instanceof VaultError) throw e
    throw new VaultError("Cannot read this ZIP. Choose a valid Compound export.")
  } finally {
    zip?.close()
  }
  const { preview, changes, media, reused } = plan
  const attachments = [...media.keys()]
  const token = createHash("sha256")
    .update(archive)
    .update(preview.token)
    .update(JSON.stringify(attachments))
    .digest("hex")
  const result = { ...preview, attachments, reused, token }
  if (!confirm) return result
  if (confirm !== token)
    throw new VaultError("The ZIP or notebook changed. Review the files again.", 409)

  // Create media first so a newly indexed note always has its attachments.
  // Exclusive creation protects both notes and media from external edits.
  async function add(file, data) {
    await safeFolder(root, file.split("/").slice(0, -1))
    await writeFile(path.join(root, file), data, { flag: "wx", mode: 0o600 })
  }
  for (const [file, bytes] of media) await add(file, bytes)
  for (const { file, text } of changes) await add(file, text)
  return result
}
