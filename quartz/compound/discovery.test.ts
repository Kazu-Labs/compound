import test from "node:test"
import assert from "node:assert/strict"
import { discover, week, connections } from "./discovery"
import type { Note } from "./library"
const note = (slug: string, date: string, tags = ["books"]): Note => ({
  slug,
  title: slug,
  content: "",
  date,
  tags,
  links: [],
})
test("a seven-day window spans years and excludes future notes", () => {
  const items = ["2025-12-27", "2025-12-28", "2026-01-02", "2026-01-03", "2026-01-04"].map((d) =>
    note(d, d),
  )
  const result = week(items, "2026-01-03")
  assert.equal(result.entries.length, 3)
  assert.equal(result.days, 3)
  assert.deepEqual(result.topics, [["books", 3]])
})
test("anniversaries and stale notes exclude recent visits and archive", () => {
  const notes = [
    note("first", "2025-04-10"),
    note("second", "2025-03-01"),
    note("third", "2026-03-01"),
    note("archive/secret", "2025-04-10"),
  ]
  const data = discover(notes, "2026-04-10", { second: "2026-04-08" }, [])
  assert.deepEqual(data.anniversary, [notes[0]])
  assert.deepEqual(data.revisit, [notes[2]])
})
test("suggestions explain a connection and avoid existing links in either direction", () => {
  const a = note("alpha", "2025-04-10"),
    b = note("beta", "2025-04-11")
  assert.equal(connections([a, b])[0].reason, "Both tagged #books")
  b.links = ["alpha"]
  assert.deepEqual(connections([a, b], a), [])
  assert.deepEqual(connections([a, b]), [])
})
test("a shared neighbor suggests a link once with an explanation", () => {
  const a = note("one", "2025-04-10", []),
    b = note("bridge", "2025-04-10", []),
    c = note("two", "2025-04-10", [])
  a.links = ["bridge"]
  b.links = ["two"]
  const result = connections([a, b, c])
  assert.equal(result.length, 1)
  assert.equal(result[0].reason, "Connected through bridge")
})
