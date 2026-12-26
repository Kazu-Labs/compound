import { test } from "node:test"
import assert from "node:assert/strict"
import { zipSync, strToU8 } from "fflate"
import { fromZip, isCompoundZip } from "./imports"
import { mention, passages, suggestions, cite, organize } from "./insights"
import { matches } from "./library"

const note = {
  title: "Morning pages",
  filePath: "notes/morning.md",
  slug: "notes/morning",
  content: "A walk. Writing helps my memory.",
  tags: ["writing"],
  links: [],
}
test("suggestions match whole titles, skip links and code, and exclude self", () => {
  const text = "`Morning pages` [[Morning pages]] [Morning pages](link) Morning pages"
  assert.equal(mention(text, note.title)?.from, text.lastIndexOf(note.title))
  assert.equal(mention("Morning pageshow", note.title), undefined)
  assert.equal(suggestions([note], text, "").length, 0)
  assert.equal(suggestions([note], note.title, "", note.filePath).length, 0)
  assert.equal(suggestions([note], note.title, "")[0].hit?.from, 0)
  assert.equal(cite(note), "[[morning|Morning pages]]")
})
test("search, saved collections and source ranking", () => {
  assert.deepEqual(matches([note], "in:notes #writing memory"), [note])
  assert.deepEqual(matches([note], "in:projects #writing"), [])
  assert.equal(passages([note], "What helps my memory?")[0].quote, "Writing helps my memory.")
  assert.deepEqual(passages([note], "Where is Tokyo?"), [])
})
test("import Markdown from Notion and Obsidian ZIPs without hidden or unsafe paths", () => {
  const id = "f".repeat(32)
  const zip = zipSync({
    ["Home " + id + ".md"]: strToU8("[My page](My%20page%20" + id + ".md)"),
    ["My page " + id + ".md"]: strToU8("text"),
    "private/date.md": strToU8("hidden"),
    "../escape.md": strToU8("unsafe"),
  })
  assert.deepEqual(fromZip(zip), [
    { file: "Home.md", text: "[[My page|My page]]" },
    { file: "My page.md", text: "text" },
  ])
  assert.deepEqual(
    fromZip(
      zipSync({ "Folder/Note.md": strToU8("[[Other]]"), ".obsidian/file.md": strToU8("skip") }),
    ),
    [{ file: "Folder/Note.md", text: "[[Other]]" }],
  )
})

test("renamed Compound exports and earlier downloads use the restore preview", async () => {
  assert.equal(await isCompoundZip(new File(["Compound Markdown v1"], "Trip.zip")), true)
  assert.equal(await isCompoundZip(new File([], "Compound-2026-12-26 (1).zip")), true)
  assert.equal(await isCompoundZip(new File([], "Obsidian.zip")), false)
})

test("organization offers unused tags and safe collections without mutating notes", () => {
  assert.deepEqual(organize("Project roadmap #writing #draft", [note], "Writing"), {
    collection: "projects",
    tags: ["draft"],
  })
  assert.equal(organize("https://example.org", [], "").collection, "resources")
  const old = { ...note, slug: "archive/old" }
  assert.deepEqual(organize("Thoughts", [old, { ...old, slug: "archive/past" }], ""), {
    collection: "",
    tags: ["writing"],
  })
  assert.deepEqual(note.tags, ["writing"])
})
