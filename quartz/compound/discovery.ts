import type { Note } from "./library"

export function localDay(now = new Date()) {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
function daysBefore(day: string, n: number) {
  return new Date(Date.parse(day) - n * 86400000).toISOString().slice(0, 10)
}
const dayOf = (note: Note) => note.date?.slice(0, 10) ?? ""
const isDated = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day))

export function week(notes: Note[], today: string) {
  const start = daysBefore(today, 6)
  const entries = notes.filter(
    (note) => dayOf(note) >= start && dayOf(note) <= today && isDated(dayOf(note)),
  )
  const tags = new Map<string, number>()
  for (const note of entries)
    for (const tag of new Set(note.tags)) tags.set(tag, (tags.get(tag) || 0) + 1)
  const topics = [...tags].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3)
  return { start, entries, topics, days: new Set(entries.map(dayOf)).size }
}

export type Pair = { from: Note; to: Note; reason: string; score: number }

// Index shared signals once. Cap each posting list so a common tag cannot produce
// a quadratic number of pairs in a large notebook.
export function connections(notes: Note[], focus?: Note) {
  const index = new Map<string, Note[]>()
  const neighbors = new Map(notes.map((n) => [n.slug, new Set(n.links)]))
  for (const n of notes) for (const target of n.links) neighbors.get(target)?.add(n.slug)
  const signals = (n: Note) =>
    new Set([
      ...n.tags.map((t) => "#" + t.toLowerCase()),
      ...Array.from(neighbors.get(n.slug) ?? [], (l) => "@" + l),
      ...(n.title.toLowerCase().match(/[\p{L}\p{N}]{5,}/gu) ?? []).filter(
        (w) => !["about", "these", "their", "notes", "daily", "review"].includes(w),
      ),
    ])
  for (const n of notes) {
    for (const signal of signals(n)) {
      const group = index.get(signal) ?? []
      if (group.length < 32) group.push(n)
      index.set(signal, group)
    }
  }
  const pairs: Pair[] = []
  const titles = new Map(notes.map((n) => [n.slug, n.title]))
  for (const from of focus ? [focus] : notes) {
    const candidates = new Map<Note, Pair>()
    for (const signal of signals(from)) {
      for (const to of index.get(signal) ?? []) {
        if (from === to || neighbors.get(from.slug)?.has(to.slug)) continue
        const shared = signal.startsWith("@")
        const weight = shared ? 3 : signal.startsWith("#") ? 2 : 1
        const reason = shared
          ? "Connected through " + (titles.get(signal.slice(1)) ?? signal.slice(1))
          : signal.startsWith("#")
            ? "Both tagged " + signal
            : "Shared title word “" + signal + "”"
        const pair = candidates.get(to) ?? { from, to, reason, score: 0 }
        pair.score += weight
        candidates.set(to, pair)
      }
    }
    const ranked = [...candidates.values()].sort((a, b) => b.score - a.score)
    pairs.push(...ranked.slice(0, focus ? 4 : 1))
  }
  const unique = new Map<string, Pair>()
  for (const pair of pairs.sort((a, b) => b.score - a.score)) {
    const key = [pair.from.slug, pair.to.slug].sort().join("\n")
    if (!unique.has(key)) unique.set(key, pair)
    if (unique.size === 4) break
  }
  return [...unique.values()]
}
export function discover(
  notes: Note[],
  today: string,
  visits: Record<string, string>,
  stars: string[],
) {
  const active = notes.filter((n) => !n.slug.startsWith("archive/"))
  const anniversary = active.filter(
    (n) => isDated(dayOf(n)) && dayOf(n) < today && dayOf(n).slice(5) === today.slice(5),
  )
  const cutoff = daysBefore(today, 14)
  const opened = (n: Note) => visits[n.slug] || dayOf(n)
  const revisit = active
    .filter(
      (n) =>
        isDated(opened(n)) && opened(n) <= cutoff && dayOf(n) <= cutoff && !anniversary.includes(n),
    )
    .sort(
      (a, b) =>
        Number(stars.includes(b.slug)) - Number(stars.includes(a.slug)) ||
        opened(a).localeCompare(opened(b)),
    )
  return { anniversary, revisit: revisit.slice(0, 3), pairs: connections(active) }
}
