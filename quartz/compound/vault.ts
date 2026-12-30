export type VaultInfo = {
  syncOrigin?: string
  lastBackup?: number
  id: string
  examples: number
  backupWarning?: string
  external?: boolean
}
export type Fields = {
  title: string
  body: string
  tags: string
  collection: string
  revision?: string
}

let notebook = ""
let external = false

export function movePreferences(id: string, external: boolean, from: string, to: string) {
  // Markdown moves change the page slug. Keep bookmarks and reading activity with the note.
  const starsKey = external ? "compound.stars." + id : "compound.stars"
  for (const key of [starsKey, "compound.read." + id, "compound.visits." + id]) {
    try {
      const value = JSON.parse(read(key) || "null")
      if (key === starsKey) {
        if (Array.isArray(value) && value.includes(from))
          remember(
            key,
            JSON.stringify([...new Set(value.map((slug) => (slug === from ? to : slug)))]),
          )
      } else if (value && Object.hasOwn(value, from)) {
        value[to] = value[from]
        delete value[from]
        remember(key, JSON.stringify(value))
      }
    } catch {
      /* A malformed browser preference should never block a file move. */
    }
  }
}
export type UndoAction = {
  action: string
  label: string
  file?: string
  at: number
  [field: string]: unknown
}
export function lastChange(id: string): UndoAction | undefined {
  try {
    return JSON.parse(read("compound.undo." + id) || "null") ?? undefined
  } catch {
    return undefined
  }
}
export async function request<T>(action: string, fields: object = {}, undoing = false): Promise<T> {
  const response = await fetch("/_compound/vault", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, action }),
  })
  if (!response.ok) throw new Error(await response.text())
  const result = await response.json()
  if (action === "info") {
    notebook = result.id
    external = !!result.external
  }
  if (notebook && action === "move" && "file" in fields && typeof fields.file === "string") {
    movePreferences(notebook, external, result.fromSlug, result.toSlug)
    try {
      const key = "compound.sync." + notebook
      const config = JSON.parse(read(key) || "null")
      if (config)
        for (const [id, path] of Object.entries(config.files)) {
          if (path === fields.file) {
            config.files[id] = result.file
            remember(key, JSON.stringify(config))
            break
          }
        }
    } catch {
      /* A move remains valid even if sync settings need to be restored. */
    }
    const from = draftKey(notebook, fields.file)
    const to = draftKey(notebook, result.file)
    const draft = read(from)
    if (draft && !read(to) && remember(to, draft)) remember(from)
  }
  if (notebook && (result.undo || undoing)) {
    remember(
      "compound.undo." + notebook,
      undoing ? undefined : JSON.stringify({ ...result.undo, at: Date.now() }),
    )
    window.dispatchEvent(new Event("compound-change"))
  }
  return result
}

export function remember(key: string, text?: string) {
  try {
    if (text === undefined) localStorage.removeItem(key)
    else localStorage.setItem(key, text)
    return true
  } catch {
    return false
  }
}
export function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
export const draftKey = (id: string, file?: string) =>
  "compound.draft." + id + ":" + (file ?? "new")

export function linkSuggestions(value: string, caret: number) {
  const match = value.slice(0, caret).match(/\[\[([^\[\]\n|#]*)$/)
  if (!match) return null
  return {
    start: caret - match[0].length,
    end: caret + (value.slice(caret, caret + 2) === "]]" ? 2 : 0),
    query: match[1].toLowerCase(),
  }
}
