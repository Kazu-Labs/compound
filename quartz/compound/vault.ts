export type VaultInfo = { id: string; examples: number }
export type Fields = {
  title: string
  body: string
  tags: string
  collection: string
  revision?: string
}

export async function request<T>(action: string, fields: object = {}): Promise<T> {
  const response = await fetch("/_compound/vault", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, action }),
  })
  if (!response.ok) throw new Error(await response.text())
  return response.json()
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
