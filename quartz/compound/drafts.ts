import { collections } from "../../scripts/note.mjs"
import { draftKey, read, remember, type Fields } from "./vault"

export type LocalDraft = {
  key: string
  file?: string
  fields: Fields
  modified: number
  raw: string
}

export function newDraftKey(id: string) {
  return draftKey(id, "new:" + crypto.randomUUID())
}

// Older versions kept a single new draft without a modification time.
export function parseDraft(id: string, key: string, raw: string | null): LocalDraft | undefined {
  const prefix = draftKey(id, "")
  if (!raw || !key.startsWith(prefix)) return
  const slot = key.slice(prefix.length)
  const file = slot === "new" || slot.startsWith("new:") ? undefined : slot
  if (!slot || (file && !file.endsWith(".md"))) return
  try {
    const { title, tags, body, collection, revision, modified } = JSON.parse(raw)
    if (
      typeof title !== "string" ||
      typeof tags !== "string" ||
      typeof body !== "string" ||
      !collections.includes(collection) ||
      (file && typeof revision !== "string")
    )
      return
    const fields: Fields = { collection, title, body, tags }
    if (file) fields.revision = revision
    return {
      key,
      file,
      fields,
      raw,
      modified: Number.isSafeInteger(modified) && modified > 0 && modified < 8.64e15 ? modified : 0,
    }
  } catch {
    return
  }
}

export function draftsFor(id: string) {
  const entries: LocalDraft[] = []
  try {
    const prefix = draftKey(id, "")
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key?.startsWith(prefix)) continue
      const entry = parseDraft(id, key, read(key))
      if (entry) entries.push(entry)
    }
  } catch {
    // Storage can be disabled in private browsing.
  }
  return entries.sort((a, b) => b.modified - a.modified)
}

export function equalFields(a: Fields, b: Fields) {
  return (
    a.title === b.title &&
    a.body === b.body &&
    a.tags === b.tags &&
    a.collection === b.collection &&
    a.revision === b.revision
  )
}

// A window only owns the exact version it read or last wrote. If another
// window updated the draft, preserve this window's work in a separate slot.
export function draftSession(id: string, key: string) {
  let expected = read(key)
  let detached = false
  return {
    initial: parseDraft(id, key, expected),
    get detached() {
      return detached
    },
    clear() {
      if (read(key) !== expected) return true
      if (!remember(key)) return false
      expected = null
      return true
    },
    write(fields: Fields, copy = false) {
      if (copy && !detached && key !== draftKey(id) && !key.startsWith(draftKey(id) + ":")) {
        const other = newDraftKey(id)
        const raw = JSON.stringify({ ...fields, modified: Date.now() })
        if (!remember(other, raw)) return false
        if (read(key) === expected) remember(key)
        key = other
        expected = raw
        return true
      }
      if (read(key) !== expected) {
        key = newDraftKey(id)
        expected = null
        detached = true
      }
      const raw = JSON.stringify({ ...fields, modified: Date.now() })
      if (!remember(key, raw)) return false
      expected = raw
      return true
    },
  }
}

export function draftMarkdown(fields: Fields) {
  // Incomplete drafts can have an empty title or body and may not be valid notes yet.
  return [
    "---",
    "title: " + JSON.stringify(fields.title),
    "tags: " +
      JSON.stringify(
        fields.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      ),
    "---",
    "",
    fields.body,
  ].join("\n")
}
