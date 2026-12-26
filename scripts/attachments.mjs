import { randomUUID } from "node:crypto"
import { writeFile } from "node:fs/promises"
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
