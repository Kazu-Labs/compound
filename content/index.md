---
title: Compound
---

Welcome to **Compound** — a personal, AI-organized knowledge base.

This vault is plain markdown, organized with [PARA](https://fortelabs.com/blog/para/) for actionable
material and atomic, linkable notes for durable thinking:

- **[[projects]]** — notes tied to active initiatives with a defined outcome
- **[[areas]]** — ongoing responsibilities with no end date
- **[[resources]]** — reference material, loosely grouped by topic
- **[[notes]]** — atomic, linkable notes; the connective tissue of the vault
- **[[daily]]** — raw capture log, triaged into permanent notes later
- **[[archive]]** — inactive projects and areas

## Capture

In a Claude Code session opened in this repo, run `/capture` and describe what you learned. Claude
classifies it, writes or updates the right note, and proposes links to related existing notes.

## Retrieval

Run `/ask` with a question. Claude searches the vault and returns a synthesized answer with citations
back to the source notes.

## Maintenance

Run `/vault-review` for a health check (orphan notes, broken links, missing connections), `/triage` to
promote raw entries out of [[daily]] into permanent notes, and `/converge` to find ideas that show up
independently across different sources.

## Browsing

```
npm i
npx quartz build --serve
```

Then open the local URL it prints to browse the vault as a website, including the graph view in the
top right of any note page.

See `README.md` at the repo root for the full taxonomy and setup notes.
