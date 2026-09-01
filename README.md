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

**Requirements:** [Claude Code](https://claude.com/product/claude-code) and Node 22+.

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

This repo ships four Claude Code custom slash commands (`.claude/commands/`) — open a Claude Code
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

`CLAUDE.md` at the repo root carries the same rules for Claude any time it's working in this repo, not
just when a slash command is invoked verbatim — naming conventions, the frontmatter contract, when to
ask versus just act, and so on. Read it if you want to see exactly what Claude is following, or want
to change how it behaves.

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

**Is retrieval semantic, or just keyword/tag search?** Keyword, tag, and link-graph search for now —
Claude reads full notes, not just grep snippets, so it catches a lot that pure keyword matching would
miss, but there's no embedding-based semantic search yet. See [Roadmap](#roadmap--ideas).

**Can I use this without Claude Code?** The vault itself is just markdown + YAML, so yes — any editor,
any tool. The `/capture`, `/ask`, `/vault-review`, and `/triage` commands are what make it low-effort,
though; without them you're back to filing everything by hand.

## Roadmap / ideas

Not built yet, in rough priority order:

- Semantic search over the vault via local embeddings, for retrieval beyond keyword/tag match
- An `index.json` built by walking frontmatter + wiki-links, for fast tag→notes / area→notes lookups
- A "convergence" pass that flags when notes from different sources converge on the same idea
- Auto-generated tag dashboards
- Spaced-repetition review queue

## Credits

Rendering powered by [Quartz](https://github.com/jackyzha0/quartz) (MIT licensed, see `LICENSE.txt`).
