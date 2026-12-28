import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { runInNewContext } from "node:vm"

const source = (path) => readFile(new URL("../" + path, import.meta.url), "utf8")

// Exercise the Scriptable widget with the subset of the host API it uses.
async function actions(widgetParameter) {
  const urls = []
  class Stack {
    set url(value) {
      urls.push(value)
    }
    addText() {
      return {}
    }
    addSpacer() {}
    setPadding() {}
    addStack() {
      return new Stack()
    }
  }
  const font = () => null
  await runInNewContext("(async () => {" + (await source("widgets/ios/Compound.js")) + "})()", {
    args: { widgetParameter },
    config: { runsInWidget: true },
    ListWidget: Stack,
    Color: class {
      static dynamic() {}
    },
    Font: { boldSystemFont: font, semiboldSystemFont: font, systemFont: font },
    Script: { setWidget() {}, complete() {} },
  })
  return urls
}

test("Pocket widgets and installed shortcuts open the same three actions", async () => {
  const origin = "https://pocket.example.org"
  const manifest = JSON.parse(await source("quartz/static/pocket/app.webmanifest"))
  const links = manifest.shortcuts.map((shortcut) => new URL(shortcut.url, origin).href)
  assert.deepEqual(
    links,
    ["write", "task", "search"].map((action) => origin + "/#" + action),
  )
  assert.deepEqual(await actions(origin + "/"), links)
  const layout = await source("widgets/android/app/src/main/res/layout/actions.xml")
  const ids = Array.from(layout.matchAll(/android:id="@\+id\/(\w+)"/g), (m) => m[1])
  assert.deepEqual(
    ids.map((id) => origin + "/#" + id),
    links,
  )
})

test("Scriptable rejects pairing URLs, credentials and insecure origins", async () => {
  for (const address of [
    "",
    "http://example.org",
    "https://user:secret@example.org",
    "https://example.org/#pair=private",
    "https://example.org?token=private",
  ])
    assert.deepEqual(await actions(address), [])
})

test("offline share redirects read the cached shell without the shared content", async () => {
  const listeners = {}
  const scope = "https://pocket.example.org/"
  const shell = new Response("offline")
  const cache = { match: async (key) => (key === scope ? shell : undefined) }
  runInNewContext(await source("quartz/static/pocket/sw.js"), {
    self: {
      registration: { scope },
      addEventListener(type, handler) {
        listeners[type] = handler
      },
    },
    caches: { open: async () => cache },
    URL,
    Response,
  })
  let response
  function request(method, url) {
    response = undefined
    listeners.fetch({
      request: {
        method,
        url,
        formData: async () => new URLSearchParams({ title: "Field notes", text: "Ice & rain" }),
      },
      respondWith(pending) {
        response = pending
      },
    })
    return response
  }
  const redirect = await request("POST", scope + "share")
  assert.equal(redirect.status, 303)
  const target = redirect.headers.get("location")
  assert.equal(target, scope + "#share=Field%20notes%0AIce%20%26%20rain")
  assert.equal(await request("GET", target), shell)
  assert.equal(await request("GET", scope + "index.html#write"), shell)
  assert.equal(request("GET", scope + "snapshot"), undefined)
})
