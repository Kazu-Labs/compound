// Keep selection offsets in textarea units so non-ASCII text stays selected.
export type Mark = "bold" | "italic" | "heading" | "quote" | "task" | "link"

export function formatSelection(text: string, start: number, end: number, mark: Mark) {
  const selected = text.slice(start, end)
  if (mark === "heading" || mark === "quote" || mark === "task") {
    const marker = { heading: "## ", quote: "> ", task: "- [ ] " }[mark]
    const lineStart = text.slice(0, start).lastIndexOf("\n") + 1
    const lineEnd = text.indexOf("\n", Math.max(start, end - 1))
    const last = lineEnd < 0 ? text.length : lineEnd
    const lines = text.slice(lineStart, last).split("\n")
    const remove = lines.every((line) => line.startsWith(marker))
    const changed = lines
      .map((line) => (remove ? line.slice(marker.length) : marker + line))
      .join("\n")
    const delta = remove ? -marker.length : marker.length
    const from = Math.max(lineStart, start + delta)
    return {
      body: text.slice(0, lineStart) + changed + text.slice(last),
      start: from,
      end: Math.max(from, end + delta * lines.length),
    }
  }
  const open = { bold: "**", italic: "*", link: "[[" }[mark]
  const close = mark === "link" ? "]]" : open
  // A single asterisk inside a bold pair is not an italic marker.
  const boldOnly =
    mark === "italic" &&
    text.slice(0, start).endsWith("**") &&
    text.startsWith("**", end) &&
    !(text.slice(0, start).endsWith("***") && text.startsWith("***", end))
  const unwrap =
    !boldOnly &&
    start >= open.length &&
    text.slice(start - open.length, start) === open &&
    text.startsWith(close, end)
  const offset = unwrap ? -open.length : open.length
  const body = unwrap
    ? text.slice(0, start - open.length) + selected + text.slice(end + close.length)
    : text.slice(0, start) + open + selected + close + text.slice(end)
  return { body, start: start + offset, end: end + offset }
}
