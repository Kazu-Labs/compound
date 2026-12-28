// Keep only the vectors in memory, with a hard cap. The server accepts no caller-supplied URL.
import { createHash } from "node:crypto"
const cache = new Map()
const error = "Start Ollama with nomic-embed-text installed to use search by meaning."
function unit(v) {
  if (!Array.isArray(v) || !v.length || v.length > 4096 || !v.every(Number.isFinite))
    throw Error(error)
  const length = Math.sqrt(v.reduce((s, x) => s + x * x, 0))
  if (!length) throw Error(error)
  return Float32Array.from(v, (x) => x / length)
}
export async function meaning({ question, passages }, send = fetch) {
  if (
    !Array.isArray(passages) ||
    passages.length > 2000 ||
    [question, ...passages].some((t) => typeof t !== "string" || t.length > 1200) ||
    !question.trim()
  )
    throw Error("Check your search.")
  const inputs = ["search_query: " + question, ...passages.map((p) => "search_document: " + p)]
  const keys = inputs.map((t) => createHash("sha256").update(t).digest("hex"))
  const vectors = keys.map((k) => cache.get(k))
  const pending = inputs.flatMap((_, i) => (vectors[i] ? [] : [i]))
  for (let i = 0; i < pending.length; i += 32) {
    const indices = pending.slice(i, i + 32)
    const res = await send("http://127.0.0.1:11434/api/embed", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: "nomic-embed-text", input: indices.map((j) => inputs[j]) }),
      redirect: "error",
      signal: AbortSignal.timeout(45000),
    })
    if (!res.ok) throw Error(error)
    const { embeddings } = await res.json()
    if (embeddings?.length !== indices.length) throw Error(error)
    indices.forEach((j, n) => {
      const vector = unit(embeddings[n])
      vectors[j] = vector
      if (j && send === fetch) {
        cache.set(keys[j], vector)
        if (cache.size > 3000) cache.delete(cache.keys().next().value)
      }
    })
  }
  const [q, ...docs] = vectors
  return docs
    .map((d, i) => ({ i, score: d.reduce((s, x, k) => s + x * q[k], 0) }))
    .filter((x) => Number.isFinite(x.score))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
}
