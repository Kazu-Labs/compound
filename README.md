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

## Quick start

**Requirements:** [Claude Code](https://claude.com/product/claude-code) and Node 22+. If you use
[nvm](https://github.com/nvm-sh/nvm) or [fnm](https://github.com/Schniz/fnm), running `nvm use` (or
`fnm use`) inside the repo picks up the right version automatically from `.node-version`.

1. Click **Use this template → Create a new repository** at the top of this page (or the button on
   [github.com/Kazu-Labs/compound](https://github.com/Kazu-Labs/compound)). Unlike a fork, this gives
   you an independent repo with no link back here — pick **private** if this is a personal vault, which
   it usually is.
2. Clone your new repo and install Quartz's dependencies:
   ```bash
   git clone <your-new-repo-url>
   cd <your-repo>
   npm i
   ```
3. Open a Claude Code session in that folder and run:
   ```
   /capture I learned that <something>
   ```
   Claude files it under `content/` and reports what it did. That's the whole workflow — repeat this
   any time you learn something worth keeping.
4. When you want to browse what you've built:
   ```bash
   npx quartz build --serve
   ```
   Open the local URL it prints. Every note is a page; the graph view (top right) shows how they
   connect.

No GitHub account needed for any of this beyond step 1 — everything after that runs locally.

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

This repo ships five Claude Code custom slash commands (`.claude/commands/`) — open a Claude Code
session in the repo and run any of them directly:

- **`/capture <what you learned>`** — Claude searches the vault, decides whether this is a new note or
  an update to an existing one, files it in the right folder following the frontmatter schema, and
  proposes links to related notes. If placement is genuinely ambiguous, it asks; otherwise it just
  files it and reports what it did.
- **`/ask <question>`** — Claude searches the vault, reads the relevant notes in full, and returns a
  synthesized answer with citations back to the source files. It says so explicitly if the vault only
  partially answers the question, rather than padding with speculation.
- **`/vault-review [apply]`** — periodic health check: finds orphan notes (nothing links to or from
  them), broken `[[wiki-links]]`, missing frontmatter, and connections worth making that haven't been
  made yet. Reports findings by default; pass `apply` to have it fix what it safely can.
- **`/triage [date]`** — goes through `content/daily/` capture logs entry by entry and promotes
  anything worth keeping into a proper, linked note elsewhere. Run it on one date or, with no
  argument, across every untriaged daily note.
- **`/converge [topic]`** — looks for notes drawn from _different_ sources that independently arrive
  at the same underlying idea, and offers to write a synthesis note linking them if you want one.

`CLAUDE.md` at the repo root carries the same rules for Claude any time it's working in this repo, not
just when a slash command is invoked verbatim — naming conventions, the frontmatter contract, when to
ask versus just act, and so on. Read it if you want to see exactly what Claude is following, or want
to change how it behaves.

## Scripts

Two small, dependency-light scripts back the commands above (`scripts/`):

- **`npm run index`** — walks `content/`, parses frontmatter and `[[wiki-links]]`, and writes
  `.compound/index.json`: every note's resolved links, backlinks, and broken links, plus vault-wide
  tag and area maps and an orphan list. `/vault-review` and `/ask` read this instead of re-deriving
  the link graph from scratch every time. It's gitignored and regenerates in milliseconds, so there's
  nothing to keep in sync by hand.
- **`npm run search -- "<question>"`** — optional concept-level (semantic) search using local
  embeddings, for finding notes that use different words for the same idea than your query does.
  Not a default dependency — run `npm install @huggingface/transformers` once to enable it (downloads
  a small model, ~90MB, on first use; nothing leaves your machine, no API key). Without it, this falls
  back cleanly and `/ask` just relies on keyword/tag search, which is enough for most vault sizes.

## Browsing (Quartz)

Rendering is handled by [Quartz](https://quartz.jzhao.xyz), which gives full-text search,
auto-generated backlinks, and an interactive graph view out of the box, running fully locally.

```bash
npm i
npx quartz build --serve
```

Then open the local URL it prints. The graph view is in the corner of every note page, and every tag
gets an auto-generated dashboard page listing everything tagged with it, for free.

## Making this your vault

This repo is a working template, not a finished vault — the example notes about _The Art of War_ exist
to demonstrate the taxonomy and give the graph view something to render. To start your own vault:

1. Use **Use this template** (see [Quick start](#quick-start)) rather than forking — it gives you a
   clean, independent repo you can make private, with no visible link back to this one.
2. Delete the example notes under `content/` (keep `content/templates/note-template.md`).
3. Open a Claude Code session in the repo and start running `/capture`.
4. Optionally set `content/index.md` and `quartz.config.yaml`'s `pageTitle`/`baseUrl` to your own.
5. Keep committing as you go — git history is effectively free once this is a repo, and it's your undo
   button and your multi-machine sync in one.

## FAQ

**Private or public?** Almost everyone should make their own copy private — this template repo is
public because it's meant to be forked, but a personal vault usually isn't something to publish.

**Does Claude ask before filing, or just do it?** `/capture` files on its own when placement is
reasonably clear, and only asks when it's genuinely ambiguous (see `CLAUDE.md` → "Judgment calls").
If you want more confirmation than that, say so in the session and it'll adjust for that conversation;
to change the default, edit `.claude/commands/capture.md`.

**Is retrieval semantic, or just keyword/tag search?** Both. `/ask` uses `.compound/index.json`
(tags, areas, and the link graph) plus grep by default, and Claude reads full notes rather than grep
snippets, so it catches a lot pure keyword matching would miss. On top of that, `npm run search` gives
genuine embedding-based semantic search — see [Scripts](#scripts) — it's just opt-in rather than a
default dependency.

**Can I use this without Claude Code?** The vault itself is just markdown + YAML, so yes — any editor,
any tool. The `/capture`, `/ask`, `/vault-review`, `/triage`, and `/converge` commands are what make it
low-effort, though; without them you're back to filing everything by hand.

## Roadmap / ideas

Not built yet:

- A "convergence" _report_ that runs on its own (today `/converge` is on-demand, not scheduled/automatic)
- A CLI wrapper around `/ask` for retrieval outside of a Claude Code session
- Spaced-repetition review queue (low priority — the PRD calls this a maybe-later, not a core goal)

## Credits

Rendering powered by [Quartz](https://github.com/jackyzha0/quartz) (MIT licensed, see `LICENSE.txt`).
