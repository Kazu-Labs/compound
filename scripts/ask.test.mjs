import test from "node:test"
import assert from "node:assert/strict"
import { ask } from "./ask.mjs"

const query = { provider: "Ollama", model: "my-model", question: "When?", quotes: ["In May."] }
test("model requests are limited to reviewed excerpts and named providers", async () => {
  for (const [provider, host] of Object.entries({
    Ollama: "127.0.0.1:11434",
    "LM Studio": "127.0.0.1:1234",
    Anthropic: "api.anthropic.com",
    Gemini: "generativelanguage.googleapis.com",
    OpenAI: "api.openai.com",
  })) {
    const result = await ask(
      { ...query, provider, key: "secret", unrelated: "other note" },
      async (url, options) => {
        assert.equal(new URL(url).host, host)
        assert.equal(options.redirect, "error")
        assert.doesNotMatch(options.body, /secret|other note/)
        assert.match(options.body, /\[1\] In May/)
        if (host.startsWith("127.")) assert.doesNotMatch(JSON.stringify(options.headers), /secret/)
        else assert.match(JSON.stringify(options.headers), /secret/)
        const text = "May [1]"
        return Response.json(
          provider === "Anthropic"
            ? { content: [{ text }] }
            : { choices: [{ message: { content: text } }] },
        )
      },
    )
    assert.equal(result.text, "May [1]")
  }
})
test("refuse unknown endpoints, missing keys, and unsupported citations", async () => {
  await assert.rejects(ask({ ...query, provider: "https://example.org" }), /Check/)
  await assert.rejects(ask({ ...query, provider: "OpenAI" }), /key/)
  for (const content of ["Maybe", "Maybe [0]", "Maybe [2]"])
    await assert.rejects(
      ask(query, async () => Response.json({ choices: [{ message: { content } }] })),
      /source numbers/,
    )
})
