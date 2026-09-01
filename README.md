# Compound

**Compound** is a personal knowledge base stored as plain markdown, organized by an AI instead of by
hand. You describe what you learned in a Claude Code session, Claude decides where it belongs and
links it to related notes, and you can browse the result as a local website with a graph view showing
how everything connects.

Named for the idea that notes get more valuable as they link up over time, like compound interest.

No database, no vendor lock-in, no proprietary format — just markdown files with YAML frontmatter,
in a repo you own.

## Why

Knowledge you pick up in conversation, reading, or work usually has nowhere durable to land. It stays
in chat history (searchable, but not organized or linked) or requires manual filing effort that
doesn't happen consistently. Compound aims for effortless capture and fast, cited retrieval, without
you doing the organizational work by hand.

## Structure

Combines [PARA](https://fortelabs.com/blog/para/) for actionable organization with
[Zettelkasten](https://zettelkasten.de/introduction/)-style atomic notes for durable, linkable
thinking. Everything lives under `content/`, which doubles as the Quartz site root:

```
content/
  projects/   — notes tied to active initiatives with a defined outcome
  areas/      — ongoing responsibilities, no end date
  resources/  — reference material, loosely grouped by topic
  notes/      — atomic, linkable notes — the connective tissue of the vault
  daily/      — optional raw capture log, triaged into permanent notes later
  archive/    — inactive projects/areas
  templates/  — frontmatter schema reference (excluded from the built site)
```

Every note is markdown with YAML frontmatter:

```yaml
---
title:
date:
tags: []
source:
links: [] # [[wiki-style links]] to related notes
area:
---
```

A few example notes ship in this repo (under `content/notes`, `content/resources`, `content/areas`,
`content/projects`, `content/daily`) so you can see the pattern and the graph view working out of the
box. Delete or replace them once you've captured a few things of your own — see [Making this your
vault](#making-this-your-vault) below.

## Commands

This repo ships two Claude Code custom slash commands (`.claude/commands/`):

- **`/capture <what you learned>`** — Claude searches the vault, decides whether this is a new note or
  an update to an existing one, files it in the right folder following the frontmatter schema, and
  proposes links to related notes. If placement is genuinely ambiguous, it asks; otherwise it just
  files it and reports what it did.
- **`/ask <question>`** — Claude searches the vault, reads the relevant notes in full, and returns a
  synthesized answer with citations back to the source files. It says so explicitly if the vault only
  partially answers the question, rather than padding with speculation.

Open a Claude Code session in this repo and run either command directly.

## Browsing (Quartz)

Rendering is handled by [Quartz](https://quartz.jzhao.xyz), which gives full-text search,
auto-generated backlinks, and an interactive graph view out of the box, running fully locally.

```bash
npm i
npx quartz build --serve
```

Then open the local URL it prints. The graph view is in the corner of every note page.

## Making this your vault

This repo is a working template, not a finished vault — the example notes about *The Art of War* exist
to demonstrate the taxonomy and give the graph view something to render. To start your own vault:

1. Clone or use this repo as a template.
2. Delete the example notes under `content/` (keep `content/templates/note-template.md`).
3. Open a Claude Code session in the repo and start running `/capture`.
4. Optionally set `content/index.md` and `quartz.config.yaml`'s `pageTitle`/`baseUrl` to your own.
5. If you want version history and multi-machine access, push this repo somewhere private — the
   whole point of plain markdown in a repo you control is that it works with any tool, forever,
   regardless of what happens to any single app.

## Roadmap / ideas

Not built yet, in rough priority order:

- Semantic search over the vault via local embeddings, for retrieval beyond keyword/tag match
- An `index.json` built by walking frontmatter + wiki-links, shared by retrieval and the graph
- Daily capture → triage workflow (`content/daily/` → permanent notes)
- A "convergence" pass that flags when notes from different sources converge on the same idea
- Auto-generated tag dashboards
- Spaced-repetition review queue

## Credits

Rendering powered by [Quartz](https://github.com/jackyzha0/quartz) (MIT licensed, see `LICENSE.txt`).
