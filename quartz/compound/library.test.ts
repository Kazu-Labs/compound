import { test } from "node:test"
import assert from "node:assert/strict"
import { library, matches } from "./library"

const entry = (slug: string) => ({
  slug,
  filePath: slug + ".md",
  title: slug,
  content: "",
  tags: [],
  links: [],
})
const notes = library(
  {
    index: entry("index"),
    tag: entry("tags/work"),
    folder: entry("notes/index"),
    old: entry("projects/old"),
    recent: {
      ...entry("notes/new"),
      title: "Reading list",
      content: "The Art of War",
      tags: ["strategy"],
    },
  },
  { "projects/old": "2025-01-01", "notes/new": "2026-01-01" },
)

test("home lists real notes, newest first, without generated folders or tags", () => {
  assert.deepEqual(
    notes.map((n) => n.slug),
    ["notes/new", "projects/old"],
  )
})

test("search combines terms across title, text and exact hashtags", () => {
  assert.equal(matches(notes, "READING war #strategy").length, 1)
  assert.equal(matches(notes, "#strat").length, 0)
  assert.equal(matches(notes, "projects")[0].slug, "projects/old")
  assert.equal(matches(notes, "   ").length, 2)
})

test("a plain Markdown file without a title has a readable label", () => {
  const index = library({ plain: { ...entry("notes/my-idea"), title: "" } }, {})
  assert.equal(index[0].title, "my idea")
})

test("Enter opens a matching title ahead of newer mentions, with stable order for ties", () => {
  const items = [
    { ...entry("a"), content: "creative habit" },
    { ...entry("b"), title: "A creative habit" },
    { ...entry("c"), title: "Creative habit" },
    { ...entry("d"), title: "My creative habit" },
  ]
  assert.deepEqual(
    matches(items, "CREATIVE habit").map((n) => n.slug),
    ["c", "b", "d", "a"],
  )
})

test("literal search ranks above synonyms, and typo correction never changes filters or quotes", () => {
  const items = [
    { ...entry("a"), title: "Reading list" },
    { ...entry("b"), content: "Book of poems" },
  ]
  assert.deepEqual(
    matches(items, "book").map((n) => n.slug),
    ["b", "a"],
  )
  assert.deepEqual(matches(items, "readign"), [items[0]])
  assert.deepEqual(matches(items, "readng"), [items[0]])
  assert.deepEqual(matches(items, '"readign"'), [])
  assert.deepEqual(matches(items, '"book of"'), [items[1]])
  assert.deepEqual(matches(items, '"book poems"'), [])
  assert.deepEqual(matches(items, '"book"'), [items[1]])
  assert.deepEqual(matches(notes, "in:ntoes #strategy"), [])
  assert.deepEqual(matches(notes, "#stratgey"), [])
})
