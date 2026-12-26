import { randomUUID } from "node:crypto"
import { prepareNote } from "./note.mjs"

export function calendarDay(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  )
}

export const dueSuffix = (due) => (due ? " 📅 " + due : "")

// Track the original UTF-16 offset so checking a task changes exactly one character.
export function unfinished(text) {
  const tasks = []
  const header = text.match(/^---[ \t]*\r?\n[\s\S]*?^---[ \t]*\r?$/m)
  let fence = ""
  for (const line of text.matchAll(/^.*$/gm)) {
    if (header?.index === 0 && line.index < header[0].length) continue
    const raw = line[0].trimStart()
    if (fence) {
      if (
        raw.trim().length >= fence.length &&
        raw
          .trim()
          .split("")
          .every((c) => c === fence[0])
      )
        fence = ""
      continue
    }
    const mark = raw.match(/^(?:~{3,}|\x60{3,})/)
    if (mark) {
      fence = mark[0]
      continue
    }
    const box = raw.match(/^(?:[-*+]|\d+[.)])\s+\[ \]\s+(.+)/)
    if (!box || !box[1].trim()) continue
    // Only a trailing calendar marker is a deadline. Dates in prose stay untouched.
    const rawTask = box[1].trim()
    const match = rawTask.match(/[ \t]+📅[ \t]+(\d{4}-\d\d-\d\d)$/)
    const due = match && calendarDay(match[1]) ? match[1] : ""
    const task = due ? rawTask.slice(0, match.index) : rawTask
    const end = line.index + line[0].trimEnd().length
    tasks.push({
      offset: line.index + line[0].indexOf("[ ]") + 1,
      task,
      due,
      end,
      suffix: end - rawTask.length + task.length,
    })
  }
  return tasks
}

export function captureText({ body, date, source = "", title = "" }) {
  if (
    typeof body !== "string" ||
    !body.trim() ||
    body.length > 100000 ||
    typeof title !== "string" ||
    typeof source !== "string"
  )
    throw Error("Invalid capture")
  const first = body
    .trim()
    .split(/\r?\n/)[0]
    .replace(/^[-#>\s]+/, "")
  let label = (title.trim() || first).slice(0, 78)
  if (first.startsWith("![")) label = first.match(/^!\[([^\]]+)/)?.[1] || "Screenshot"
  if (/^https?:\/\/\S+$/i.test(body.trim()) && !source) source = body.trim()
  if (source) {
    const url = new URL(source)
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.href.length > 4096
    )
      throw Error("Invalid source")
    if (!title && source === body.trim()) label = url.hostname
    source = url.href
  }
  const identifier = "capture-" + randomUUID().slice(0, 8)
  const note = prepareNote({ collection: "inbox", title: identifier, date, tags: "", body })
  const markdown = note.markdown
    .replace(/^title: .*$/m, () => "title: " + JSON.stringify(label || "Quick thought"))
    .replace(/^source:$/m, () => "source: " + JSON.stringify(source))
  return { file: "inbox/" + identifier + ".md", markdown }
}
