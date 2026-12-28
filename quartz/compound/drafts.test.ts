import assert from "node:assert/strict"
import test, { type TestContext } from "node:test"
import {
  draftMarkdown,
  draftSession,
  draftsFor,
  equalFields,
  newDraftKey,
  parseDraft,
} from "./drafts"
import { draftKey } from "./vault"

function fixture(t: TestContext) {
  const records = new Map<string, string>()
  let full = false
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage")
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      get length() {
        return records.size
      },
      key: (i: number) => [...records.keys()][i] ?? null,
      getItem: (k: string) => records.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (full) throw Error("quota")
        records.set(k, v)
      },
      removeItem: (k: string) => records.delete(k),
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original)
    else Reflect.deleteProperty(globalThis, "localStorage")
  })
  return {
    records,
    block: () => {
      full = true
    },
  }
}
const fields = { title: "First lines", body: "A new chapter", tags: "writing", collection: "notes" }
const edit = { ...fields, revision: "revision-1" }

test("old and new drafts coexist, sorted by modification and scoped to the notebook", (t) => {
  const { records } = fixture(t)
  const legacy = draftKey("one")
  const current = newDraftKey("one")
  records.set(legacy, JSON.stringify(fields))
  records.set(current, JSON.stringify({ ...fields, modified: 90 }))
  records.set(newDraftKey("one"), "{")
  records.set(draftKey("one", "notes/bad.md"), JSON.stringify(fields))
  records.set(draftKey("one-more"), JSON.stringify(fields))
  assert.deepEqual(
    draftsFor("one").map((d) => d.key),
    [current, legacy],
  )
  assert.deepEqual(draftSession("one", legacy).initial?.fields, fields)
  assert.equal(parseDraft("other", current, records.get(current)!), undefined)
})

test("two windows preserve separate versions and a stale discard cannot clear a newer edit", (t) => {
  fixture(t)
  const key = draftKey("one", "notes/chapter.md")
  const primary = draftSession("one", key),
    other = draftSession("one", key)
  assert.equal(primary.write(edit), true)
  assert.equal(other.clear(), true)
  assert.equal(draftsFor("one").length, 1)
  assert.equal(other.write({ ...edit, body: "Second version" }), true)
  assert.equal(other.detached, true)
  const all = draftsFor("one")
  assert.equal(all.length, 2)
  assert.equal(all.find((row) => !row.file)?.fields.revision, undefined)
  assert.equal(all.find((row) => row.file)?.fields.body, edit.body)
  primary.clear()
  assert.equal(draftsFor("one")[0].fields.body, "Second version")
})
test("saving as a copy stops the draft from targeting the original path", (t) => {
  fixture(t)
  const session = draftSession("one", draftKey("one", "notes/chapter.md"))
  session.write(edit)
  session.write({ ...edit, title: "Second chapter" }, true)
  const rows = draftsFor("one")
  assert.equal(rows.length, 1)
  assert.equal(rows[0].file, undefined)
  assert.equal(rows[0].fields.title, "Second chapter")
  assert.equal(rows[0].fields.revision, undefined)
  session.clear()
  assert.equal(draftsFor("one").length, 0)
})
test("a failed copy keeps the original draft and can be downloaded without a title", (t) => {
  const { block } = fixture(t)
  const session = draftSession("one", draftKey("one", "notes/chapter.md"))
  session.write(edit)
  block()
  assert.equal(session.write({ ...edit, title: "Copy" }, true), false)
  assert.deepEqual(draftsFor("one")[0].fields, edit)
  assert.equal(
    draftMarkdown({ ...edit, title: "", tags: "draft, test" }),
    '---\ntitle: ""\ntags: ["draft","test"]\n---\n\nA new chapter',
  )
})
test("changing the revision invalidates equality, field ordering does not", () => {
  assert.ok(equalFields(edit, { revision: edit.revision, ...fields }))
  assert.ok(!equalFields(edit, { ...edit, revision: "other" }))
})
