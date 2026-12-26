import { test } from "node:test"
import assert from "node:assert/strict"
import { formatSelection } from "./format"

test("formatting keeps selected text and toggles off without losing surrounding characters", () => {
  const result = formatSelection("a 🌱 b", 2, 4, "bold")
  assert.deepEqual(result, { body: "a **🌱** b", start: 4, end: 6 })
  assert.deepEqual(formatSelection(result.body, result.start, result.end, "bold"), {
    body: "a 🌱 b",
    start: 2,
    end: 4,
  })
})
test("the link button places the caret between bracket pairs", () => {
  assert.deepEqual(formatSelection("See ", 4, 4, "link"), { body: "See [[]]", start: 6, end: 6 })
})
test("line actions handle empty lines and do not include the next unselected line", () => {
  const selection = formatSelection("a\nb\nc", 0, 4, "task")
  assert.equal(selection.body, "- [ ] a\n- [ ] b\nc")
  assert.equal(
    formatSelection(selection.body, selection.start, selection.end, "task").body,
    "a\nb\nc",
  )
  assert.deepEqual(formatSelection("a\n", 2, 2, "quote"), { body: "a\n> ", start: 4, end: 4 })
})

test("italic can be added to and removed from bold text", () => {
  const both = formatSelection("**plan**", 2, 6, "italic")
  assert.equal(both.body, "***plan***")
  assert.equal(formatSelection(both.body, both.start, both.end, "italic").body, "**plan**")
})
