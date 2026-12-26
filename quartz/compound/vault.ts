export type VaultInfo = { id: string; examples: number; backupWarning?: string; external?: boolean }
export type Fields = {
  title: string
  body: string
  tags: string
  collection: string
  revision?: string
}

let notebook = ""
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
  if (action === "info") notebook = result.id
  if (notebook && action === "move" && "file" in fields && typeof fields.file === "string") {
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
