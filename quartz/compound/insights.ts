import type { Note } from "./library"
const words = (s: string) =>
  new Set(
    (s.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter(
      (w) =>
        ![
          "the",
          "this",
          "that",
          "their",
          "when",
          "are",
          "and",
          "how",
          "what",
          "where",
          "with",
          "for",
          "from",
          "you",
          "your",
          "did",
          "was",
          "why",
          "have",
          "about",
          "notes",
          "does",
          "can",
          "will",
          "which",
          "into",
          "not",
          "our",
          "who",
          "has",
        ].includes(w),
    ),
  )
const common = (terms: Set<string>, text: string) => {
  const found = words(text)
  let score = 0
  for (const w of terms) if (found.has(w)) score++
  return score
}
export function mention(text: string, title: string) {
  if (!title.trim() || title.length < 2) return
  const skip = /```[\s\S]*?(?:```|$)|`[^`\n]*`|\[\[[^\]]*\]\]|\[[^\]]*\]\([^)]*\)/gu
  const withoutLinks = text.replace(skip, (m) => " ".repeat(m.length))
  const index = withoutLinks.search(
    new RegExp(
      "(?<![\\p{L}\\p{N}_])" + title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}\\p{N}_])",
      "iu",
    ),
  )
  if (index >= 0) return { from: index, to: index + title.length }
}
export function suggestions(notes: Note[], text: string, tags: string, file?: string) {
  const terms = words(text.slice(-1600))
  const labels = tags
    .toLowerCase()
    .split(/\s*,\s*/)
    .filter(Boolean)
  if (!terms.size && !labels.length) return []
  const lower = text.toLowerCase()
  const linked = new Set(
    Array.from(text.matchAll(/\[\[([^\]|#]+)/g), (m) => m[1].trim().toLowerCase()),
  )
  return notes
    .flatMap((note) => {
      if (
        !note.filePath ||
        note.filePath === file ||
        [note.filePath.slice(0, -3).split("/").pop()!, note.slug, note.title].some((n) =>
          linked.has(n.toLowerCase()),
        )
      )
        return []
      const hit = lower.includes(note.title.toLowerCase()) ? mention(text, note.title) : undefined
      const tag = note.tags.some((t) => labels.includes(t.toLowerCase()))
      const score =
        (hit ? 100 : 0) +
        (tag ? 4 : 0) +
        3 * common(terms, note.title) +
        common(terms, note.content.slice(0, 500))
      return score >= 2 ? [{ note, hit, score }] : []
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
}
export function passages(notes: Note[], question: string) {
  const terms = words(question)
  if (!terms.size) return []
  return notes
    .flatMap((note) => {
      const base = common(terms, note.title + " " + note.tags.join(" "))
      const sentences = note.content
        .slice(0, 40000)
        .split(/(?<=[.!?])\s+|\n+/)
        .filter(Boolean)
      let score = 0,
        quote = ""
      for (const sentence of sentences) {
        const points = common(terms, sentence) + base
        if (points > score) {
          score = points
          quote = sentence.slice(0, 550)
        }
      }
      return quote ? [{ note, quote, score }] : []
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
}
export function cite(note: Note, alias = note.title) {
  const name = note.filePath!.split("/").pop()!.slice(0, -3)
  return "[[" + name + (alias === name ? "" : "|" + alias.replace(/[\[\]|\n]/g, " ")) + "]]"
}
