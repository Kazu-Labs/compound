const test = require("node:test")
const assert = require("node:assert/strict")
const { EventEmitter } = require("node:events")
const { updates } = require("./updates.cjs")

test("desktop updates check at startup and every six hours, then install at quit", async () => {
  const updater = new EventEmitter()
  let count = 0,
    tick
  updater.checkForUpdates = async () => {
    count++
  }
  const messages = []
  const check = updates(
    updater,
    (m) => messages.push(m),
    (fn, interval) => {
      assert.equal(interval, 21600000)
      tick = fn
      return { unref() {} }
    },
  )
  assert.equal(count, 1)
  assert.equal(updater.autoDownload, true)
  assert.equal(updater.autoInstallOnAppQuit, true)
  assert.equal(updater.allowPrerelease, false)
  assert.equal(updater.allowDowngrade, false)
  tick()
  assert.equal(count, 2)
  updater.emit("error", new Error("offline"))
  assert.equal(messages.length, 0)
  check()
  updater.emit("update-not-available")
  assert.match(messages.pop(), /up to date/)
  updater.emit("update-downloaded")
  assert.match(messages.pop(), /when you quit/)
  tick()
  assert.equal(count, 3)
})

test("restart is offered after download and on request, never by a background timer", () => {
  const updater = new EventEmitter()
  updater.checkForUpdates = async () => {}
  let prompts = 0,
    tick
  const check = updates(
    updater,
    assert.fail,
    (fn) => {
      tick = fn
      return { unref() {} }
    },
    () => {
      prompts++
    },
  )
  updater.emit("update-downloaded")
  assert.equal(prompts, 1)
  tick()
  assert.equal(prompts, 1)
  check()
  assert.equal(prompts, 2)
})
