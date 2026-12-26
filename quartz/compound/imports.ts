import { unzipSync } from "fflate"
import { portableMarker } from "../../scripts/note.mjs"

// Older exports used the default download name without a ZIP comment.
export async function isCompoundZip(file: File) {
  return (
    /^Compound-\d{4}-\d{2}-\d{2}(?: \(\d+\))?\.zip$/i.test(file.name) ||
    (await file.slice(-portableMarker.length).text()) === portableMarker
  )
}

type Entry = { file: string; text: string }
export function usable(file: string) {
  return (
    /\.md$/i.test(file) &&
    file.split("/").every((p) => p && !/^\.|^(private|templates)$/i.test(p) && !p.includes("\\"))
  )
}
const notionId = /[ -][0-9a-f]{32}(?=\.md$|$)/i
function convert(entries: Entry[], notion = false) {
  const clean = (s: string) =>
    s
      .split("/")
      .map((part) => (notion ? part.replace(notionId, "") : part))
      .join("/")
      .replace(/\.md$/i, ".md")
  const names = new Map(
    entries.map((e) => [e.file.split("/").pop()!, clean(e.file).split("/").pop()!.slice(0, -3)]),
  )
  return entries
    .filter((e) => usable(e.file))
    .map(({ file, text }) => ({
      file: clean(file),
      text: !notion
        ? text
        : text.replace(
            /```[\s\S]*?(?:```|$)|`[^`\n]*`|(?<!!)\[([^\]\n]+)\]\(([^)\n]+\.md)(#[^)\n]*)?\)/gi,
            (raw, label, target, anchor) => {
              if (!target || /^\w+:/.test(target)) return raw
              try {
                const title = names.get(decodeURIComponent(target).split("/").pop()!)
                return title ? "[[" + title + (anchor || "") + "|" + label + "]]" : raw
              } catch {
                return raw
              }
            },
          ),
    }))
}
export function fromZip(bytes: Uint8Array) {
  let size = 0,
    count = 0
  const files = unzipSync(bytes, {
    filter: (entry) => {
      if (!usable(entry.name)) return false
      size += entry.originalSize
      if (++count > 2500 || size > 24 * 1024 * 1024 || entry.originalSize > 4 * 1024 * 1024)
        throw new Error("Import fewer notes at once.")
      return true
    },
  })
  const entries = Object.entries(files).map(([file, raw]) => ({
    file,
    text: new TextDecoder("utf-8", { fatal: true }).decode(raw),
  }))
  if (!entries.length)
    throw new Error(
      "No Markdown files found. Choose a Markdown & CSV export or an Obsidian vault ZIP.",
    )
  return convert(
    entries,
    entries.some((e) => notionId.test(e.file)),
  )
}
