import { randomUUID } from "node:crypto"
import { attachmentName } from "../quartz/static/pocket/channel.js"
import { readFile, realpath, stat, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { safeFolder } from "./snapshots.mjs"

export function attachmentType(bytes) {
  const header = bytes.toString("latin1", 0, 12)
  return header.startsWith("\x89PNG\r\n\x1a\n")
    ? "png"
    : header.startsWith("\xff\xd8\xff")
      ? "jpg"
      : /^GIF8[79]a/.test(header)
        ? "gif"
        : /^RIFF[\s\S]{4}WEBP/.test(header)
          ? "webp"
          : header.startsWith("%PDF-")
            ? "pdf"
            : null
}

export async function attach(root, { data, name }) {
  if (typeof data !== "string" || typeof name !== "string" || data.length > 17 * 1024 * 1024)
    throw new Error("Invalid attachment")
  const bytes = Buffer.from(data, "base64")
  const ext = attachmentType(bytes)
  if (!ext || bytes.length > 12 * 1024 * 1024) throw new Error("Unsupported attachment")
  const stem =
    name
      .replace(/\.[^.]*$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 48) || "file"
  const file = stem + "-" + randomUUID().slice(0, 12) + "." + ext
  const folder = await safeFolder(root, ["attachments"])
  await writeFile(join(folder, file), bytes, { flag: "wx", mode: 0o600 })
  const label = name.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 80) || "Attachment"
  return { markdown: (ext === "pdf" ? "" : "!") + "[" + label + "](attachments/" + file + ")" }
}

// Only read explicitly approved links. A received edit must never grant permission
// to send another local file, even when it contains a valid attachment link.
export async function readMedia(root, bodies) {
  const media = {}
  let size = 0
  for (const body of bodies) {
    for (const match of body.matchAll(/\]\((?:\.\.\/)*attachments\/([a-z0-9.-]+)\)/g)) {
      const name = match[1]
      if (!attachmentName.test(name) || media[name]) continue
      const path = join(root, "attachments", name)
      if ((await realpath(path)) !== path) throw Error("Check attachment path.")
      const info = await stat(path)
      size += info.size
      if (!info.isFile() || size > 2200000) throw Error("Select smaller attachments.")
      const bytes = await readFile(path)
      checkMedia(name, bytes)
      media[name] = bytes.toString("base64")
    }
  }
  return media
}

export function mediaType(bytes) {
  if (bytes.subarray(0, 4).toString("hex") === "1a45dfa3") return "webm"
  if (bytes.toString("ascii", 4, 8) === "ftyp") return "m4a"
  if (bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WAVE")
    return "wav"
  return attachmentType(bytes)
}
function checkMedia(name, bytes) {
  const ext = name.split(".").pop()
  const valid = mediaType(bytes) === ext
  if (!valid || !attachmentName.test(name) || bytes.length > 2200000)
    throw Error("Invalid attachment.")
}
export async function receiveMedia(root, media) {
  const folder = await safeFolder(root, ["attachments"])
  for (const [name, data] of Object.entries(media)) {
    const bytes = Buffer.from(data, "base64")
    if (bytes.toString("base64") !== data) throw Error("Invalid media encoding.")
    checkMedia(name, bytes)
    const path = join(folder, name)
    try {
      await writeFile(path, bytes, { flag: "wx", mode: 0o600 })
    } catch (error) {
      if (
        error.code !== "EEXIST" ||
        (await realpath(path)) !== path ||
        (await stat(path)).size !== bytes.length ||
        !(await readFile(path)).equals(bytes)
      )
        throw error
    }
  }
}
