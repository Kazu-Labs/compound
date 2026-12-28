import type { Task } from "./Tasks"

export function localDate(d: Date) {
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
const later = (today: string, days: number) =>
  new Date(Date.parse(today) + days * 86400000).toISOString().slice(0, 10)
export function interpretTask(text: string, today: string) {
  let task = text.trim().replace(/^(?:- \[ \] |remind me to |todo: ?|task: ?)/i, "")
  const time = task.match(/\s+(?:at\s+)?(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?$/i)
  let clock = ""
  if (
    time &&
    (time[2] || time[3] || / at /i.test(time[0])) &&
    +time[1] <= 23 &&
    (!time[3] || (+time[1] > 0 && +time[1] <= 12))
  ) {
    const h = time[3] ? (+time[1] % 12) + (/pm/i.test(time[3]) ? 12 : 0) : +time[1]
    clock = String(h).padStart(2, "0") + ":" + (time[2] || "00")
    task = task.slice(0, time.index).trim()
  }
  let due = "",
    repeat = ""
  const date = task.match(
    /\s+(today|tomorrow|next week|every day|every week|every month|daily|weekly|monthly|(?:(?:next|on) )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))$/i,
  )
  if (date) {
    const term = date[1].toLowerCase()
    const index = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ].indexOf(term.split(" ").pop()!)
    const delta =
      index >= 0
        ? (index - new Date(today).getUTCDay() + 7) % 7 || 7
        : term === "tomorrow"
          ? 1
          : term === "next week"
            ? 7
            : 0
    due = later(today, delta)
    repeat =
      (
        { "every day": "daily", "every week": "weekly", "every month": "monthly" } as Record<
          string,
          string
        >
      )[term] || (/^(daily|weekly|monthly)$/.test(term) ? term : "")
    task = task.slice(0, date.index)
  }
  if (!task || task.includes("\n"))
    return { task: text.trim(), due: "", time: "", repeat: "", suggest: false }
  return {
    task,
    due: due || (clock ? today : ""),
    time: clock,
    repeat,
    suggest: !!(clock || date || task !== text.trim()),
  }
}

function fold(line: string) {
  let output = "",
    size = 0
  for (const c of line) {
    const len = new TextEncoder().encode(c).length
    if (size + len > 75) {
      output += "\r\n "
      size = 1
    }
    output += c
    size += len
  }
  return output
}
export function calendar(items: Task[]) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Compound//Tasks//EN"]
  const stamp = new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z/, "Z")
  for (const t of items.filter((i) => i.due)) {
    const date = t.due.replaceAll("-", "")
    const label = t.task
      .replace(/\\/g, "\\\\")
      .replace(/([;,])/g, "\\$1")
      .replace(/[\r\n]/g, " ")
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + t.revision + "-" + t.offset + "@compound.local",
      "DTSTAMP:" + stamp,
      t.time
        ? "DTSTART:" + date + "T" + t.time.replace(":", "") + "00"
        : "DTSTART;VALUE=DATE:" + date,
      "SUMMARY:" + label,
    )
    if (t.repeat) lines.push("RRULE:FREQ=" + t.repeat.toUpperCase())
    if (t.time)
      lines.push(
        "BEGIN:VALARM",
        "TRIGGER:PT0M",
        "ACTION:DISPLAY",
        "DESCRIPTION:" + label,
        "END:VALARM",
      )
    lines.push("END:VEVENT")
  }
  return [...lines, "END:VCALENDAR", ""].map(fold).join("\r\n")
}
export function download(name: string, data: string, type: string) {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob([data], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
