#!/usr/bin/env node
// Walks content/, parses frontmatter + wiki-links, and writes .compound/index.json —
// a fast lookup Claude (and /vault-review, /ask, /converge) can read before deciding
// which actual note files are worth opening in full.
import { collections, wikiLinks } from "./note.mjs"
import fs from "fs"
import path from "path"
import YAML from "yaml"
import { ROOT, walkContent, slugFor } from "./lib.mjs"

const OUT_DIR = path.join(ROOT, ".compound")
const OUT_FILE = path.join(OUT_DIR, "index.json")
// Quartz auto-generates a folder-index page for each of these; a [[link]] to one
// of them is a real, resolvable link, not a broken one.
const FOLDER_PAGES = new Set(collections)
// The vault homepage is expected to have no backlinks — it's an entry point, not
// a note other notes reference — so it's excluded from orphan detection.
const HOMEPAGE_SLUG = "index"

function parseFrontmatter(raw) {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/)
  if (!match) return { frontmatter: {}, body: raw }
  const frontmatter = YAML.parse(match[1]) ?? {}
  return { frontmatter, body: match[2] ?? "" }
}

function buildIndex() {
  const files = walkContent()
  const notes = Object.create(null)
  const slugToPath = Object.create(null)

  for (const file of files) {
    const rel = path.relative(ROOT, file)
    const slug = slugFor(file)
    if (slugToPath[slug])
      throw new Error("Ambiguous note filenames " + slugToPath[slug] + " and " + rel)
    slugToPath[slug] = rel
  }

  for (const file of files) {
    const rel = path.relative(ROOT, file)
    const slug = slugFor(file)
    const raw = fs.readFileSync(file, "utf-8")
    const { frontmatter, body } = parseFrontmatter(raw.replaceAll("\r\n", "\n"))
    const inlineLinks = wikiLinks(body)
    const frontmatterLinks = Array.isArray(frontmatter.links) ? frontmatter.links : []
    const outgoingSlugs = [...new Set([...frontmatterLinks, ...inlineLinks])]

    const resolved = []
    const broken = []
    for (const target of outgoingSlugs) {
      if (slugToPath[target] || FOLDER_PAGES.has(target)) resolved.push(target)
      else broken.push(target)
    }

    notes[slug] = {
      path: rel,
      title: frontmatter.title ?? slug,
      date: frontmatter.date ?? null,
      tags: Array.isArray(frontmatter.tags) ? frontmatter.tags : [],
      source: frontmatter.source ?? null,
      area: frontmatter.area ?? null,
      triaged: frontmatter.triaged ?? null,
      links: resolved,
      brokenLinks: broken,
      backlinks: [], // filled in below
    }
  }

  // invert links to compute backlinks
  for (const [slug, note] of Object.entries(notes)) {
    for (const target of note.links) {
      if (notes[target] && !notes[target].backlinks.includes(slug)) {
        notes[target].backlinks.push(slug)
      }
    }
  }

  // a note's `area:` frontmatter is a real connection to that area note, even
  // without an explicit [[wiki-link]] — count it as a backlink on the area note
  // so an area with several notes filed under it isn't flagged as an orphan.
  for (const [slug, note] of Object.entries(notes)) {
    if (note.area && notes[note.area] && !notes[note.area].backlinks.includes(slug)) {
      notes[note.area].backlinks.push(slug)
    }
  }

  const tags = Object.create(null)
  const areas = Object.create(null)
  const orphans = []
  for (const [slug, note] of Object.entries(notes)) {
    for (const tag of note.tags) {
      ;(tags[tag] ??= []).push(slug)
    }
    if (note.area) {
      ;(areas[note.area] ??= []).push(slug)
    }
    const isOrphan = note.links.length === 0 && note.backlinks.length === 0
    if (isOrphan && slug !== HOMEPAGE_SLUG) {
      orphans.push(slug)
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    noteCount: Object.keys(notes).length,
    notes,
    tags,
    areas,
    orphans,
  }
}

const index = buildIndex()
fs.mkdirSync(OUT_DIR, { recursive: true })
fs.writeFileSync(OUT_FILE, JSON.stringify(index, null, 2))
console.log(
  `Indexed ${index.noteCount} note${index.noteCount === 1 ? "" : "s"} -> ` +
    `${path.relative(ROOT, OUT_FILE)} ` +
    `(${index.orphans.length} orphan${index.orphans.length === 1 ? "" : "s"}, ` +
    `${Object.keys(index.tags).length} tags, ${Object.keys(index.areas).length} areas)`,
)
