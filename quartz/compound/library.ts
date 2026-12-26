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

export function matches(notes: Note[], query: string, today?: string) {
  const parsed = interpret(query, today)
  if (parsed.start)
    notes = notes.filter(
      (n) => !!n.date && n.date.slice(0, 10) >= parsed.start && n.date.slice(0, 10) <= parsed.end,
    )
  const terms = parsed.query.split(/\s+/)
  if (!terms[0]) return notes
  const phrase = terms.filter((term) => !term.startsWith("#") && !term.startsWith("in:")).join(" ")
  const exact: Note[] = []
  const titles: Note[] = []
  const other: Note[] = []
  for (const note of notes) {
    const text = [note.title, note.slug, note.content, ...note.tags].join(" ").toLowerCase()
    const found = terms.every((term) =>
      term.startsWith("in:")
        ? collectionOf(note.slug).toLowerCase() === term.slice(3)
        : term.startsWith("#")
          ? note.tags.some((tag) => tag.toLowerCase() === term.slice(1))
          : text.includes(term),
    )
    if (!found) continue
    const title = note.title.toLowerCase()
    if (phrase && title === phrase) exact.push(note)
    else if (phrase && title.includes(phrase)) titles.push(note)
    else other.push(note)
  }
  return [...exact, ...titles, ...other]
}

export const collectionOf = (slug: string) => (slug.includes("/") ? slug.split("/")[0] : "notes")
export const label = (name: string) => name.charAt(0).toUpperCase() + name.slice(1)
