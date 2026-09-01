#!/usr/bin/env node
// Optional concept-level search over the vault: ranks notes by embedding
// similarity to a query, catching matches keyword/tag search misses because
// they use different words for the same idea.
//
// Not a default dependency — requires `npm install @huggingface/transformers`,
// which downloads a small (~90MB) local embedding model on first use. Nothing
// leaves your machine; there's no API call. If it's not installed, this prints
// a message explaining that and exits cleanly so callers (like /ask) can fall
// back to keyword/tag search without erroring.
import fs from "fs"
import path from "path"
import crypto from "crypto"
import { ROOT, walkContent } from "./lib.mjs"

const CACHE_FILE = path.join(ROOT, ".compound", "embeddings.json")
const MODEL = "Xenova/all-MiniLM-L6-v2"

function hash(text) {
  return crypto.createHash("sha256").update(text).digest("hex")
}

function cosineSimilarity(a, b) {
  let dot = 0
  let normA = 0
  let normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

function unavailable(message) {
  console.log(JSON.stringify({ available: false, message, results: [] }, null, 2))
}

async function main() {
  const query = process.argv[2]
  const topN = Number(process.argv[3]) || 5
  if (!query) {
    console.error('Usage: node scripts/semantic-search.mjs "<question>" [topN]')
    process.exit(1)
  }

  let pipeline
  try {
    ;({ pipeline } = await import("@huggingface/transformers"))
  } catch {
    unavailable(
      "Semantic search isn't installed. Run `npm install @huggingface/transformers` to " +
        "enable it. Keyword/tag search works fine without it.",
    )
    return
  }

  const extractor = await pipeline("feature-extraction", MODEL)
  const embed = async (text) => {
    const output = await extractor(text, { pooling: "mean", normalize: true })
    return Array.from(output.data)
  }

  const files = walkContent()
  let cache = {}
  if (fs.existsSync(CACHE_FILE)) {
    try {
      cache = JSON.parse(fs.readFileSync(CACHE_FILE, "utf-8"))
    } catch {
      cache = {}
    }
  }

  const current = {}
  for (const file of files) {
    const rel = path.relative(ROOT, file)
    const raw = fs.readFileSync(file, "utf-8")
    const contentHash = hash(raw)
    if (cache[rel]?.hash === contentHash) {
      current[rel] = cache[rel]
      continue
    }
    // truncate: this model has a limited context window, and a note's opening
    // content carries most of the signal for a short atomic note anyway
    current[rel] = { hash: contentHash, vector: await embed(raw.slice(0, 2000)) }
  }
  fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true })
  fs.writeFileSync(CACHE_FILE, JSON.stringify(current))

  const queryVector = await embed(query)
  const results = Object.entries(current)
    .map(([rel, { vector }]) => ({ path: rel, score: cosineSimilarity(queryVector, vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topN)

  console.log(JSON.stringify({ available: true, results }, null, 2))
}

main()
