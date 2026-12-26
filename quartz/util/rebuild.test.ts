import { test } from "node:test"
import assert from "node:assert/strict"
import { planRebuild, readMarkdown } from "./rebuild"
import { type FilePath, type FullSlug, transformLink } from "./path"

test("a restored note resolves another new note in the same batch before rendering", () => {
  const source = "projects/essay.md" as FilePath
  const target = "notes/morning-pages.md" as FilePath
  const { allSlugs, affects } = planRebuild([], { [source]: "add", [target]: "add" })
  assert.equal(
    transformLink("projects/essay" as FullSlug, "morning-pages", {
      strategy: "shortest",
      allSlugs,
    }),
    "../notes/morning-pages",
  )
  assert(affects(["morning-pages"]))
  assert(!affects(["another-note"]))
})

test("a move drops the stale destination and an edit leaves other pages alone", () => {
  const old = "notes/essay.md" as FilePath
  const next = "projects/essay.md" as FilePath
  const moved = planRebuild([old], { [old]: "delete", [next]: "add" })
  assert.deepEqual(moved.allSlugs, ["projects/essay"])
  assert(moved.affects(["notes/essay"]))
  assert(!planRebuild([next], { [next]: "change" }).affects(["projects/essay"]))
})

test("a rapid move and undo can remove a queued Markdown file before a live read", async () => {
  const missing = "notes/removed-before-rebuild.md" as FilePath
  assert.equal(await readMarkdown(missing, true), undefined)
  await assert.rejects(readMarkdown(missing, false), { code: "ENOENT" })
})
