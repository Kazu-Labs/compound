import assert from "node:assert/strict"
import test from "node:test"
import { draftKey, linkSuggestions, movePreferences } from "./vault"

test("complete only the link under the cursor, consuming existing closing brackets", () => {
  assert.deepEqual(linkSuggestions("See [[Read]] later", 10), { start: 4, end: 12, query: "read" })
  assert.deepEqual(linkSuggestions("[[", 2), { start: 0, end: 2, query: "" })
  for (const text of ["[[done]]", "[[file|label", "[[file#heading", "[[new\nline", "[single"])
    assert.equal(linkSuggestions(text, text.length), null)
})
test("draft identifiers separate new notes, edits and different notebooks", () => {
  assert.equal(
    new Set([draftKey("a"), draftKey("a", "notes/a.md"), draftKey("b", "notes/a.md")]).size,
    3,
  )
})

test("moving and undoing a note keeps its stars, visits and reading history scoped to its notebook", (t) => {
  const data = new Map<string, string>()
  const storage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
  Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original)
    else Reflect.deleteProperty(globalThis, "localStorage")
  })
  const from = "inbox/thought",
    to = "notes/thought"
  data.set("compound.stars", JSON.stringify([from]))
  data.set("compound.stars.test", JSON.stringify([from, "projects/demo"]))
  data.set("compound.visits.test", JSON.stringify({ [from]: "2026-04-03" }))
  data.set("compound.read.test", JSON.stringify({ [from]: { count: 3 } }))
  movePreferences("test", true, from, to)
  assert.equal(data.get("compound.stars"), JSON.stringify([from]))
  assert.equal(data.get("compound.stars.test"), JSON.stringify([to, "projects/demo"]))
  assert.equal(data.get("compound.visits.test"), JSON.stringify({ [to]: "2026-04-03" }))
  movePreferences("test", true, to, from)
  assert.equal(data.get("compound.read.test"), JSON.stringify({ [from]: { count: 3 } }))
})
