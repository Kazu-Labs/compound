export function SearchText({
  text,
  terms,
  excerpt = false,
}: {
  text: string
  terms: string[]
  excerpt?: boolean
}) {
  const source = excerpt ? text.trim().replace(/\s+/g, " ") : text
  const lower = source.toLowerCase()
  const positions = terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0)
  const start = excerpt && positions.length ? Math.max(0, Math.min(...positions) - 38) : 0
  const end = excerpt ? Math.min(start + 240, source.length) : source.length
  const parts: preact.ComponentChildren[] = []
  if (start) parts.push("…")
  let cursor = start
  while (cursor < end) {
    let first = end,
      size = 0
    for (const t of terms) {
      if (!t) continue
      const i = lower.indexOf(t, cursor)
      if (i >= 0 && i < first) {
        first = i
        size = t.length
      }
    }
    parts.push(source.slice(cursor, first))
    if (size) parts.push(<mark>{source.slice(first, first + size)}</mark>)
    cursor = first + size
  }
  return (
    <>
      {parts}
      {end < source.length ? "…" : ""}
    </>
  )
}
