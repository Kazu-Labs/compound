import assert from "node:assert/strict"
import test from "node:test"
import { draftKey, linkSuggestions } from "./vault"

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
