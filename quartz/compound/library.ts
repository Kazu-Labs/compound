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

export function matches(notes: Note[], query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/)
  if (!terms[0]) return notes
  return notes.filter((note) => {
    const text = [note.title, note.slug, note.content, ...note.tags].join(" ").toLowerCase()
    return terms.every((term) =>
      term.startsWith("#")
        ? note.tags.some((tag) => tag.toLowerCase() === term.slice(1))
        : text.includes(term),
    )
  })
}

export const collectionOf = (slug: string) => (slug.includes("/") ? slug.split("/")[0] : "notes")
export const label = (name: string) => name.charAt(0).toUpperCase() + name.slice(1)
