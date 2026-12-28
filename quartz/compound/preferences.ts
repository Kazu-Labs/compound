import { read, remember, request } from "./vault"
import type { Note } from "./library"
export const defaults = {
  agenda: true,
  resume: true,
  review: true,
  week: false,
  frequency: "Normal",
  semantic: false,
}
export function preferences(id?: string): typeof defaults {
  try {
    return { ...defaults, ...JSON.parse(read("compound.preferences." + id) || "{}") }
  } catch {
    return defaults
  }
}
export function feedback(id?: string): Record<string, number> {
  try {
    return JSON.parse(read("compound.feedback." + id) || "{}") || {}
  } catch {
    return {}
  }
}
export function rate(id: string | undefined, note: Note, value: number) {
  remember("compound.feedback." + id, JSON.stringify({ ...feedback(id), [note.slug]: value }))
}
export async function byMeaning(notes: Note[], question: string) {
  const pool = notes.slice(0, 2000)
  const scores = await request<{ i: number; score: number }[]>("meaning", {
    question: question.slice(-1100),
    passages: pool.map((n) => (n.title + " " + n.tags.join(" ") + " " + n.content).slice(0, 1100)),
  })
  return scores.map(({ i, score }) => ({ note: pool[i], score }))
}
