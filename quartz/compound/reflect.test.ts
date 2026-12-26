import test from "node:test"
import assert from "node:assert/strict"
import { matches, type Note } from "./library"
import { projectNotes, synthesize, review } from "./reflect"
import { interpret } from "./find"

const base: Note = {
  date: "2026-01-04",
  title: "Campaign",
  content: "We learned that marketing helps. Test a smaller launch.",
  tags: ["launch"],
  filePath: "projects/campaign.md",
  slug: "projects/campaign",
  links: ["notes/overview"],
}
const notes = [
  base,
  {
    ...base,
    date: "2025-12-29",
    filePath: "notes/overview.md",
    slug: "notes/overview",
    title: "Earlier ideas",
    links: [],
  },
  {
    ...base,
    date: "2026-01-07",
    filePath: "notes/other.md",
    slug: "notes/other",
    title: "New idea",
    tags: [],
    links: [],
  },
]
test("English searches use calendar weeks, month boundaries, quoted literal phrases and filters", () => {
  const today = "2026-01-07"
  assert.deepEqual(
    matches(notes, "ideas I had last week about marketing", today),
    notes.slice(0, 2),
  )
  assert.deepEqual(matches(notes, "show me notes from last month about marketing", today), [
    notes[1],
  ])
  assert.deepEqual(matches(notes, "in:projects #launch past 7 days", today), [base])
  assert.deepEqual(matches(notes, "notes from today", today), [notes[2]])
  assert.equal(interpret("yesterday", "2024-03-01").start, "2024-02-29")
  assert.equal(interpret('"last week"', today).start, "")
  assert.deepEqual(matches(notes, "last week about astronomy", today), [])
})
test("projects group direct links, shared tags and backlinks without pulling in unrelated notes", () => {
  assert.deepEqual(projectNotes(base, notes), [notes[1]])
  const linked = { ...notes[2], links: [base.slug] }
  assert.deepEqual(projectNotes(base, [linked]), [linked])
})
test("all synthesis formats cite each selected note and plans include tasks", () => {
  for (const format of ["Plan", "Summary", "Article"] as const) {
    const draft = synthesize(notes.slice(0, 2), format)
    assert.ok(draft.includes("[[campaign|Campaign]]"))
    assert.ok(draft.includes("[[overview|Earlier ideas]]"))
    assert.ok(draft.includes("launch"))
    if (format === "Plan") assert.ok(draft.includes("- [ ] Test a smaller launch."))
  }
})
test("reviews separate frequent visits, recent learning and older material", () => {
  const { recent, quiet, repeated, learned } = review(
    notes,
    { [base.slug]: { day: "2026-02-05", time: 3, count: 2 } },
    "2026-02-05",
  )
  assert.deepEqual(repeated, [base])
  assert.deepEqual(recent, [base])
  assert.deepEqual(quiet, [notes[1]])
  assert.deepEqual(learned, [notes[2]])
})
test("5,000 notes can be searched and reviewed without truncating results", () => {
  const large = Array.from({ length: 5000 }, (_, i) => ({
    ...base,
    slug: "notes/n" + i,
    title: "Note " + i,
  }))
  assert.equal(matches(large, "last week about marketing", "2026-01-07").length, 5000)
  assert.equal(matches(large, "note 4999")[0].slug, "notes/n4999")
  assert.equal(review(large, {}, "2026-06-01").quiet.length, 5000)
})
