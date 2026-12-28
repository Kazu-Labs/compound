export function calendarDay(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  )
}
export function advance(date, repeat) {
  const day = new Date(date)
  if (repeat === "monthly") {
    const d = day.getUTCDate()
    day.setUTCMonth(day.getUTCMonth() + 2, 0)
    day.setUTCDate(Math.min(d, day.getUTCDate()))
  } else day.setUTCDate(day.getUTCDate() + (repeat === "weekly" ? 7 : 1))
  return day.toISOString().slice(0, 10)
}
export function dueSuffix(due, time = "", repeat = "") {
  if (!due && !time && !repeat) return ""
  if (
    !calendarDay(due) ||
    typeof time !== "string" ||
    (time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) ||
    !["", "daily", "weekly", "monthly"].includes(repeat)
  )
    throw Error("Check the task date, time and repeat setting.")
  return (repeat ? " 🔁 " + repeat : "") + (time ? " ⏰ " + time : "") + " 📅 " + due
}
export function splitSchedule(raw) {
  const match = raw.match(
    /(?:[ \t]+🔁 (daily|weekly|monthly))?(?:[ \t]+⏰ ((?:[01]\d|2[0-3]):[0-5]\d))?[ \t]+📅[ \t]+(\d{4}-\d\d-\d\d)$/,
  )
  if (!match || !calendarDay(match[3])) return { task: raw, due: "" }
  return {
    task: raw.slice(0, match.index),
    due: match[3],
    ...(match[1] ? { repeat: match[1] } : {}),
    ...(match[2] ? { time: match[2] } : {}),
  }
}
export function finishTask(text, row) {
  let after = text.slice(row.offset + 1)
  if (row.repeat) {
    const next = advance(row.due, row.repeat)
    if (!calendarDay(next)) throw Error("Invalid next date")
    const nl = text.includes("\r\n") ? "\r\n" : "\n"
    const start = text.lastIndexOf("\n", row.offset) + 1
    after =
      text.slice(row.offset + 1, row.end) +
      nl +
      text.slice(start, row.suffix) +
      dueSuffix(next, row.time, row.repeat) +
      text.slice(row.end)
  }
  return text.slice(0, row.offset) + "x" + after
}
