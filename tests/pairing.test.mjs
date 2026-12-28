import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { once } from "node:events"
import { exchange, randomId } from "../quartz/static/pocket/channel.js"
import { relay } from "../scripts/relay.mjs"
import { meaning } from "../scripts/meaning.mjs"
import { transcribe } from "../scripts/transcribe.mjs"

async function pair(t) {
  const dir = await mkdtemp(join(tmpdir(), "pocket-"))
  const file = join(dir, "snapshot")
  const token = randomId(24)
  const server = relay(file, token).listen(0, "127.0.0.1")
  await once(server, "listening")
  t.after(async () => {
    server.close()
    await rm(dir, { recursive: true, force: true })
  })
  const config = {
    origin: "http://127.0.0.1:" + server.address().port,
    token,
    secret: randomId(32),
  }
  return { config, file, doc: { id: randomId(), title: "Private title", text: "offline draft" } }
}

test("relay has no plaintext and refuses missing tokens, wrong keys, stale revisions and other paths", async (t) => {
  const { config, file, doc } = await pair(t)
  await exchange(config, [doc], {})
  assert.doesNotMatch(await readFile(file, "utf8"), /Private title|offline draft/)
  const api = config.origin + "/snapshot"
  assert.equal((await fetch(api)).status, 401)
  assert.equal((await fetch(config.origin + "/package.json")).status, 404)
  await assert.rejects(exchange({ ...config, token: randomId(20) }, [], {}), /token/)
  await assert.rejects(exchange({ ...config, secret: randomId(32) }, [], {}), /key/)
  await assert.rejects(exchange({ ...config, origin: "http://example.org" }, [], {}), /HTTPS/)
  assert.equal(
    (
      await fetch(api, {
        method: "PUT",
        headers: { Authorization: "Bearer " + config.token, "If-Match": '"empty"' },
        body: new Uint8Array(80),
      })
    ).status,
    412,
  )
  assert.deepEqual((await exchange(config, [], {})).apply, [doc])
})
test("two offline edits wait for explicit resolution and keep both versions across devices", async (t) => {
  const { config, doc } = await pair(t)
  const first = await exchange(config, [doc], {})
  const phone = await exchange(config, [], {})
  const desktopEdit = { ...doc, text: "Desktop revision" }
  const mobileEdit = { ...doc, text: "Phone revision" }
  const desktop = await exchange(config, [desktopEdit], first.next)
  const conflict = await exchange(config, [mobileEdit], phone.next)
  assert.deepEqual(conflict.conflicts, [doc.title])
  assert.deepEqual((await exchange(config, [], {})).apply, [desktopEdit])
  const resolved = await exchange(config, [mobileEdit], phone.next, true)
  assert.equal(resolved.apply[0].text, desktopEdit.text)
  const again = await exchange(config, [desktopEdit], desktop.next)
  assert.deepEqual(again.apply.map((n) => n.text).sort(), ["Desktop revision", "Phone revision"])
  assert.equal((await exchange(config, [], again.next)).apply.length, 0)
})
test("semantic search uses only local embeddings and ranks by normalized similarity", async () => {
  const output = await meaning(
    { question: "travel", passages: ["coffee", "holiday"] },
    async (url, options) => {
      assert.equal(url, "http://127.0.0.1:11434/api/embed")
      assert.equal(options.redirect, "error")
      assert.equal(JSON.parse(options.body).input.length, 3)
      return Response.json({
        embeddings: [
          [0, 3],
          [1, 0],
          [0, 1],
        ],
      })
    },
  )
  assert.deepEqual(
    output.map((r) => r.i),
    [1, 0],
  )
})
test("voice transcription submits audio to a fixed loopback service only", async () => {
  const sample = Buffer.from("RIFF1234WAVE").toString("base64")
  const output = await transcribe(sample, async (url, options) => {
    assert.equal(url, "http://127.0.0.1:8178/inference")
    assert.equal(options.redirect, "error")
    assert.equal(options.body.get("file").type, "audio/wav")
    return Response.json({ text: " New note. " })
  })
  assert.equal(output.text, "New note.")
  await assert.rejects(transcribe("not-a-wave"))
})
