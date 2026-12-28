import test from "node:test"
import assert from "node:assert/strict"
import { calendar, interpretTask } from "./planning"
import { readingCopy } from "./Sharing"
import { formats, synthesize } from "./reflect"
import { suggestions } from "./insights"
import { recommended } from "../../demo/platform"
const today = "2028-02-28"
test("task interpretation handles leap days, weekday boundaries and noon", () => {
  assert.deepEqual(interpretTask("Remind me to call Sam tomorrow at 3pm", today), {
    task: "call Sam",
    due: "2028-02-29",
    time: "15:00",
    repeat: "",
    suggest: true,
  })
  assert.equal(interpretTask("Check next Monday at 12am", today).due, "2028-03-06")
  assert.equal(interpretTask("Eat at 12pm", today).time, "12:00")
  assert.equal(interpretTask("Call every week at 12am", today).repeat, "weekly")
  assert.equal(interpretTask("Write chapter 23", today).suggest, false)
  assert.equal(interpretTask("A note\nfor tomorrow", today).suggest, false)
})
test("calendar files are folded and escaped, with timed alerts and no undated events", () => {
  const row = {
    task: "A, B; C\n" + "漢".repeat(70),
    due: today,
    time: "13:14",
    repeat: "weekly",
    file: "n.md",
    offset: 4,
    revision: "abc",
  }
  const output = calendar([row, { ...row, due: "" }])
  assert.match(output, /DTSTART:20280228T131400/)
  assert.match(output, /RRULE:FREQ=WEEKLY/)
  assert.match(output, /BEGIN:VALARM/)
  assert.equal(output.match(/BEGIN:VEVENT/g)?.length, 1)
  assert.ok(output.split("\r\n").every((line) => Buffer.byteLength(line) <= 75))
  assert.ok(output.includes("A\\, B\\; C "))
})
test("reading copies never execute pasted markup or load linked images", () => {
  const copy = readingCopy([
    { title: "</title><script>bad()</script>", body: '<img src="https://example.org/">' },
  ])
  assert.doesNotMatch(copy, /<script>|<img /)
  assert.ok(copy.includes("&lt;img"))
})
test("every draft format cites its sources and opt-out applies to semantic suggestions", () => {
  const note = {
    filePath: "notes/one.md",
    slug: "notes/one",
    title: "An idea",
    links: [],
    tags: [],
    content: "Capture thoughts.",
  }
  for (const style of formats)
    assert.ok(
      synthesize([note, { ...note, filePath: "notes/two.md", title: "Two" }], style).includes(
        "[[two|Two]]",
      ),
    )
  const scores = new Map([[note.slug, 0.9]])
  assert.equal(
    suggestions([note], "independent", "", undefined, {}, scores)[0].reason,
    "Similar meaning",
  )
  assert.equal(suggestions([note], "An idea", "", undefined, { [note.slug]: -1 }, scores).length, 0)
})
test("download suggestions require known platform and architecture", () => {
  assert.equal(recommended("macOS", "arm"), "mac-arm64.dmg")
  assert.equal(recommended("Windows", "arm"), "")
  assert.equal(recommended("macOS", ""), "")
  assert.equal(recommended("Android", "arm"), "")
})
