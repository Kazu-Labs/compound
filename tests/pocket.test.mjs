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
    return {
      value: "",
      append() {},
      replaceChildren() {},
      focus() {},
      addEventListener(type, listener) {
        this["on" + type] = listener
      },
    }
  }
  function get(id) {
    if (!controls.has(id)) controls.set(id, element())
    return controls.get(id)
  }
  const backup = runInNewContext(source + "\nbackup", {
    crypto,
    confirm: () => true,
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
    type(text, task = false) {
      get("thought").value = text
      get("task").checked = task
      get("thought").oninput()
    },
    add(text, task = false) {
      this.type(text, task)
      get("form").onsubmit({ preventDefault() {} })
    },
  }
}

function storage() {
  const data = new Map()
  return {
    get length() {
      return data.size
    },
    key: (i) => [...data.keys()][i],
    removeItem: (key) => data.delete(key),
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  }
}

test("Pocket restores unfinished tasks without adding them to the export", async () => {
  const store = storage()
  const first = phone(store)
  first.add("Already saved")
  first.type("Unfinished", true)
  const next = phone(store)
  assert.equal(next.get("thought").value, "Unfinished")
  assert.equal(next.get("task").checked, true)
  assert.doesNotMatch(await next.backup().text(), /Unfinished/)
  next.get("form").onsubmit({ preventDefault() {} })
  const saved = phone(store)
  assert.equal(saved.get("thought").value, "")
  assert.match(await saved.backup().text(), /Unfinished/)
})

test("discarding a Pocket draft in an old window leaves newer writing intact", () => {
  const store = storage()
  const left = phone(store)
  left.type("Earlier")
  const right = phone(store)
  right.type("Later")
  left.get("discard").onclick()
  assert.equal(phone(store).get("thought").value, "Later")
  right.get("discard").onclick()
  assert.equal(phone(store).get("thought").value, "")
})

test("Pocket exports survive a reload and restore to Inbox exactly once", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "pocket-notebook-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  const store = storage()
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
