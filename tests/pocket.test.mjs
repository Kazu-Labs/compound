import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import { vaultRequest } from "../scripts/vault.mjs"

// Exercise the same script served to phones, including reloads, without a network or DOM dependency.
const source = await readFile(new URL("../quartz/static/pocket/pocket.js", import.meta.url), "utf8")
function phone(localStorage) {
  const controls = new Map()
  function element() {
    return { append() {}, replaceChildren() {} }
  }
  function get(id) {
    if (!controls.has(id)) controls.set(id, element())
    return controls.get(id)
  }
  const backup = runInNewContext(source + "\nbackup", {
    crypto,
    File,
    localStorage,
    location: { protocol: "file:" },
    navigator: {},
    window: { addEventListener() {} },
    document: { getElementById: get, createElement: element, querySelector: get },
  })
  return {
    get,
    backup,
    add(text, task = false) {
      get("thought").value = text
      get("task").checked = task
      get("form").onsubmit({ preventDefault() {} })
    },
  }
}

test("Pocket exports survive a reload and restore to Inbox exactly once", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "pocket-notebook-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  const data = new Map()
  const store = { getItem: (key) => data.get(key), setItem: (key, value) => data.set(key, value) }
  const first = phone(store)
  first.add('Draft: "A quiet morning"\n[[idea]]')
  first.add("Send the draft", true)
  const reopened = phone(store)
  const file = reopened.backup()
  const input = { action: "transfer", restore: true, ...JSON.parse(await file.text()) }
  const preview = await vaultRequest(root, input)
  assert.equal(preview.files.length, 2)
  for (const path of preview.files) assert.match(path, /^inbox\/pocket-[a-f0-9]{24}\.md$/)
  await vaultRequest(root, { ...input, confirm: preview.token })
  const tasks = await vaultRequest(root, { action: "taskList" })
  assert.equal(tasks.length, 1)
  assert.equal(tasks[0].task, "Send the draft")
  assert.match(tasks[0].due, /^\d{4}-\d{2}-\d{2}$/)
  assert.equal((await vaultRequest(root, input)).skipped.length, 2)
  assert.equal(await reopened.backup().text(), await file.text())
})

test("Pocket keeps unsaved text when the browser refuses storage", () => {
  const pocket = phone({
    getItem: () => null,
    setItem() {
      throw Error("No space")
    },
  })
  pocket.add("Keep this text")
  assert.equal(pocket.get("thought").value, "Keep this text")
  assert.match(pocket.get("status").textContent, /Copy your text/)
})
