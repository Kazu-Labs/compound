import fs from "fs"
import path from "path"

export const ROOT = path.resolve(import.meta.dirname, "..")
export const CONTENT_DIR = path.join(ROOT, "content")
const SKIP_DIRS = new Set(["templates", "private", ".obsidian"])

export function walkContent(dir = CONTENT_DIR) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name.toLowerCase())) continue
      out.push(...walkContent(path.join(dir, entry.name)))
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      out.push(path.join(dir, entry.name))
    }
  }
  return out
}

export function slugFor(filePath) {
  return path.basename(filePath, ".md")
}
