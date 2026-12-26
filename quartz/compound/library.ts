import { interpret } from "./find"
export type Note = {
  slug: string
  title: string
  content: string
  filePath?: string
  tags: string[]
  links: string[]
  date?: string
}

export function library(index: Record<string, Note>, dates: Record<string, string>) {
  return Object.values(index)
    .filter(
      (note) =>
        note.slug !== "index" &&
        !note.slug.endsWith("/index") &&
        !note.slug.startsWith("tags/") &&
        note.filePath?.endsWith(".md"),
    )
    .map((note) => ({
      ...note,
      title: note.title || note.slug.split("/").pop()!.replaceAll("-", " "),
      date: String(dates[note.slug] ?? ""),
      links: note.links ?? [],
      content: note.content ?? "",
      tags: note.tags ?? [],
    }))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || a.title.localeCompare(b.title))
}

// Keep filters exact. Prefer literal matches over a small, offline vocabulary
// and one missing, extra, changed or transposed character in longer words.
const groups = [
  ["meeting", "meetings", "sync", "standup"],
  ["task", "tasks", "todo", "todos", "checklist"],
  ["journal", "diary", "log"],
  ["idea", "ideas", "thought", "thoughts"],
  ["goal", "goals", "objective", "objectives"],
  ["book", "books", "reading"],
  ["article", "essay", "post"],
  ["draft", "drafts", "outline"],
  ["budget", "cost", "costs", "expenses"],
  ["trip", "travel", "vacation"],
]
const vocabulary = new Map(groups.flatMap((group) => group.map((word) => [word, group] as const)))
function near(a: string, b: string) {
  if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length !== b.length)
    return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  )
}
const cache = new WeakMap<Note, { text: string; words?: string[] }>()
export type Hit = { note: Note; terms: string[]; rank: number }
export function searchNotes(notes: Note[], query: string, today?: string): Hit[] {
  const parsed = interpret(query, today)
  const literal = /^".+"$/.test(query.trim())
  const terms = literal ? [parsed.query] : parsed.query.split(/\s+/).filter(Boolean)
  const filters = literal ? [] : terms.filter((t) => t.startsWith("in:") || t.startsWith("#"))
  const words = terms.filter((t) => !filters.includes(t))
  const phrase = words.join(" ")
  const hits: Hit[] = []
  for (const note of notes) {
    const day = note.date?.slice(0, 10)
    if (parsed.start && (!day || day < parsed.start || day > parsed.end)) continue
    if (
      !filters.every((t) =>
        t.startsWith("#")
          ? note.tags.some((tag) => tag.toLowerCase() === t.slice(1))
          : collectionOf(note.slug).toLowerCase() === t.slice(3),
      )
    )
      continue
    if (!phrase) {
      hits.push({ note, terms: [], rank: 0 })
      continue
    }
    let data = cache.get(note)
    if (!data) {
      data = { text: [note.title, note.content, note.slug, ...note.tags].join("\n").toLowerCase() }
      cache.set(note, data)
    }
    const title = note.title.toLowerCase()
    let rank = title === phrase ? 0 : title.includes(phrase) ? 1 : 2
    const found: string[] = []
    for (const term of words) {
      if (data.text.includes(term)) {
        found.push(term)
        continue
      }
      if (literal || !/^\p{L}{3,40}$/u.test(term)) break
      data.words ??= [...new Set(data.text.match(/[\p{L}\p{N}]+/gu) ?? [])]
      const group = vocabulary.get(term)
      const synonym = group && data.words.find((w) => group.includes(w))
      const alternative = synonym || data.words.find((w) => near(term, w))
      if (!alternative) break
      found.push(alternative)
      rank = Math.max(rank, synonym ? 3 : 4)
    }
    if (found.length === words.length) hits.push({ note, terms: found, rank })
  }
  return hits.sort((a, b) => a.rank - b.rank)
}
export function matches(notes: Note[], query: string, today?: string) {
  if (!query.trim()) return notes
  return searchNotes(notes, query, today).map((hit) => hit.note)
}
export const collectionOf = (slug: string) => (slug.includes("/") ? slug.split("/")[0] : "notes")
export const label = (name: string) => name.charAt(0).toUpperCase() + name.slice(1)
