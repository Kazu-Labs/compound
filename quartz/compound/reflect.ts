import { cite } from "./insights"
import type { Note } from "./library"
import { read, remember } from "./vault"

export type History = Record<string, { day: string; count: number; time: number }>
export function historyFor(id: string): History {
  try {
    return JSON.parse(read("compound.read." + id) || "{}") || {}
  } catch {
    return {}
  }
}
export function track(id: string, note: Note, day: string) {
  const log = historyFor(id)
  const last = log[note.slug]
  log[note.slug] = {
    day,
    count: (last?.count || 0) + (last?.day === day ? 0 : 1),
    time: Date.now(),
  }
  remember("compound.read." + id, JSON.stringify(log))
}

export function review(notes: Note[], log: History, today: string) {
  const seen = (n: Note) => log[n.slug]
  const recent = notes.filter((n) => seen(n)?.time).sort((a, b) => seen(b).time - seen(a).time)
  const repeated = recent
    .filter((n) => seen(n).count >= 2)
    .sort((a, b) => seen(b).count - seen(a).count)
  const cutoff = new Date(Date.parse(today) - 30 * 86400000).toISOString().slice(0, 10)
  const quiet = notes.filter(
    (n) => n.date && n.date.slice(0, 10) < cutoff && (!seen(n) || seen(n).day < cutoff),
  )
  const learned = notes.filter(
    (n) => n.date && n.date.slice(0, 10) >= cutoff && n.date.slice(0, 10) <= today,
  )
  return { recent, repeated, quiet, learned }
}
export function projectNotes(project: Note, notes: Note[]) {
  const direct = new Set(project.links)
  return notes.filter(
    (n) =>
      n !== project &&
      (direct.has(n.slug) ||
        n.links.includes(project.slug) ||
        n.tags.some(
          (t) => project.tags.includes(t) && !["project", "daily", "projects"].includes(t),
        )),
  )
}
export function sentences(note: Note) {
  return note.content
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
}
export function highlight(note: Note) {
  const parts = sentences(note)
  return (
    parts.find((s) =>
      /\b(learned|discovered|noticed|realized|because|helps?|decided|found)\b/i.test(s),
    ) ||
    parts.find((s) => s.length > 20 && !s.endsWith("?")) ||
    parts[0] ||
    note.title
  ).slice(0, 330)
}
export const formats = [
  "Summary",
  "Article",
  "Plan",
  "Project brief",
  "Meeting prep",
  "Study guide",
  "Flashcards",
  "Research",
  "Action items",
  "Email",
] as const
export type Style = (typeof formats)[number]
export function synthesize(notes: Note[], style: Style) {
  const themes = new Map<string, number>()
  for (const n of notes) for (const t of new Set(n.tags)) themes.set(t, (themes.get(t) || 0) + 1)
  const shared = [...themes]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([t]) => t)
  const safe = (s: string) => s.replace(/[\\\x60*_\[\]<>#!~|]/g, "\\$&")
  const intro = shared.length ? "Shared themes · " + shared.map(safe).join(", ") + "\n\n" : ""
  const quote = (note: Note) => safe(highlight(note)) + " " + cite(note)
  const points = () => notes.map((n) => "- " + quote(n)).join("\n")
  const subjects = () => notes.map((n) => "### " + safe(n.title) + "\n\n" + quote(n)).join("\n\n")
  if (style === "Email")
    return (
      "Subject: " +
      safe(notes[0].title) +
      "\n\nHi,\n\nHere’s an update on " +
      safe(notes[0].title) +
      ".\n\n" +
      points() +
      "\n\nWhich of these should we prioritize next?"
    )
  if (style === "Study guide" || style === "Flashcards")
    return (
      intro +
      notes
        .map(
          (n, i) =>
            "## " +
            (i + 1) +
            ". What should I remember about " +
            safe(n.title) +
            "?\n\n" +
            quote(n) +
            (style === "Study guide"
              ? "\n\nPractice: Explain this in your own words and give one example."
              : ""),
        )
        .join("\n\n")
    )
  if (style === "Project brief")
    return (
      "## Objective\n\n" +
      quote(notes[0]) +
      "\n\n## Scope\n\n" +
      points() +
      "\n\n## Decisions needed\n\n- [ ] Agree on owner, deadline and success criteria."
    )
  if (style === "Meeting prep")
    return (
      "## Agenda\n\n" +
      notes.map((n) => "- Discuss " + safe(n.title) + " " + cite(n)).join("\n") +
      "\n\n## Background\n\n" +
      points() +
      "\n\n## Decisions and owners\n- [ ] "
    )
  if (style === "Research")
    return (
      intro +
      "## Findings by source\n\n" +
      subjects() +
      "\n\n## Questions to verify\n\n" +
      notes
        .map(
          (n) =>
            "- " +
            safe(
              sentences(n).find((s) => s.endsWith("?")) ||
                "What evidence supports " + n.title + "?",
            ) +
            " " +
            cite(n),
        )
        .join("\n")
    )
  if (style === "Action items")
    return (
      "## Action items\n\n" +
      notes
        .map((n) => {
          const tasks = sentences(n).filter((s) =>
            /^(?:next|action|todo|send|call|review|test|prepare|write|follow up|schedule|finish|update)\b/i.test(
              s,
            ),
          )
          return (tasks.length ? tasks : ["Review " + n.title])
            .map((t) => "- [ ] " + safe(t) + " " + cite(n))
            .join("\n")
        })
        .join("\n")
    )
  if (style === "Plan")
    return (
      intro +
      "## Goal\n\n" +
      quote(notes[0]) +
      "\n\n## Next steps\n\n" +
      notes
        .map((n) => {
          const action = sentences(n).find((s) =>
            /^(?:next(?: step)?|todo|action|try|write|test|review|schedule|call|send)\b/i.test(s),
          )
          return (
            "- [ ] " +
            (action
              ? safe(action.slice(0, 240))
              : "Review " + safe(n.title) + " and choose one next step.") +
            " " +
            cite(n)
          )
        })
        .join("\n") +
      "\n\n## Evidence\n\n" +
      notes.map((n) => "- " + quote(n)).join("\n")
    )
  if (style === "Article")
    return (
      intro +
      notes
        .map((n, i) => {
          const lead = highlight(n)
          const context = sentences(n).find(
            (s) => s.length > 24 && !s.startsWith(lead) && !lead.startsWith(s),
          )
          return (
            (i ? "## " + safe(n.title) + "\n\n" : "") +
            safe(lead) +
            (context ? " " + safe(context.slice(0, 320)) : "") +
            " " +
            cite(n)
          )
        })
        .join("\n\n")
    )
  return (
    intro +
    "## Key points\n\n" +
    notes.map((n) => "- " + quote(n)).join("\n") +
    "\n\n## Connections\n\n" +
    (shared.length
      ? shared
          .map(
            (tag) =>
              "- " +
              safe(tag) +
              " · " +
              notes
                .filter((n) => n.tags.includes(tag))
                .map((n) => cite(n))
                .join(", "),
          )
          .join("\n")
      : notes.map((n) => cite(n)).join(" · "))
  )
}
