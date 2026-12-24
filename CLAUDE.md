# Compound vault — instructions for Claude

This repo is a personal knowledge base ("vault"). All vault content lives under `content/`, which is
also the Quartz site root — don't put non-vault files there.

## Structure

- `content/projects/` — active initiatives with a defined outcome
- `content/areas/` — ongoing responsibilities, no end date
- `content/resources/` — reference material, loosely grouped by topic (a book, a tool, a domain)
- `content/notes/` — atomic, linkable notes: one idea per note, the connective tissue of the vault
- `content/daily/` — raw, unsorted capture log, named `YYYY-MM-DD.md`
- `content/archive/` — inactive projects/areas
- `content/templates/note-template.md` — the frontmatter schema every note follows (excluded from the
  built site)

Skip `content/private/` when searching, linking, filing or reviewing notes unless the user
explicitly asks to include it. Never copy private content into the published site without
their permission.

## Commands

- `/capture <what you learned>` — file new knowledge: search first, decide new-vs-update, write it,
  link it up.
- `/ask <question>` — search the vault, read matches in full, synthesize an answer with citations.
- `/vault-review [apply]` — find orphan notes, broken links, and missing connections; `apply` also
  fixes what it safely can.
- `/triage [date]` — promote entries from `content/daily/` into permanent, linked notes.
- `/converge [topic]` — find notes from different sources converging on the same idea; offers to write
  a synthesis note if the user wants one.

Full step-by-step instructions for each live in `.claude/commands/`. If you're asked to file or
retrieve knowledge outside of running one of these commands directly, follow the same process anyway
— these rules apply everywhere in this repo, not just when the slash command is invoked verbatim.

## Tooling (`scripts/`)

- `node scripts/build-index.mjs` (or `npm run index`) walks `content/`, parses frontmatter and
  `[[wiki-links]]`, and writes `.compound/index.json` — per-note resolved `links`, `backlinks`,
  `brokenLinks`, plus vault-wide `tags` and `areas` maps and an `orphans` list. It's gitignored and
  cheap to regenerate, so run it fresh rather than trusting a stale copy. Prefer reading it over
  re-deriving the link graph by hand with Grep — it's already done the cross-referencing.
- `node scripts/semantic-search.mjs "<query>"` (or `npm run search -- "<query>"`) — optional
  concept-level search using local embeddings. Only works if `@huggingface/transformers` is installed
  (it's not a default dependency, to keep `npm i` light); if it's missing, the script prints a
  `{"available": false, ...}` message and exits cleanly rather than erroring, so it's always safe to
  try. When available, treat its results as candidates to verify by reading the actual note, not as a
  final answer on their own.

## Frontmatter contract

Every note uses this schema (see `content/templates/note-template.md`):

```yaml
---
title:
date: # YYYY-MM-DD, the day the note was captured/last meaningfully updated
tags: [] # lowercase, kebab-case for multi-word tags (e.g. military-history)
source: # book / article / conversation / url this came from, if any — blank otherwise
links: [] # other notes this relates to, as their filename slug (see Naming below), not their title
area: # the filename slug of a note under content/areas/, if this belongs to one — blank otherwise
---
```

Never leave `title` or `date` blank. Don't invent an `area` that doesn't have a corresponding note
under `content/areas/` — if the same area keeps coming up, create it there first.

## Naming

- Filenames are kebab-case and match the note's `title` (e.g. title "Deception in Conflict" →
  `deception-in-conflict.md`). Quartz resolves `[[wiki-links]]` by filename regardless of which
  subfolder a note lives in, so this has to stay consistent for links to resolve.
- Daily notes are named `YYYY-MM-DD.md`.

## Linking

- Use bare slugs in frontmatter (`links: [note-title]`) and `[[note-title]]` in the body where it reads
  naturally — don't just dump links in frontmatter with no inline mention, and don't link inline
  without also adding it to `links`.
- Links are bidirectional in spirit: if note A gains a link to note B, consider whether B should link
  back to A too. `/vault-review` exists specifically to catch the cases where this was missed.
- An unlinked note is a failure mode for this vault, not a neutral outcome — the value here is
  compounding connections, not a pile of isolated files. Always search for related existing notes
  before writing a new one (Grep/Glob over `content/`), and don't skip it because it feels like
  overhead.

## Writing style for notes

- Atomic notes (`content/notes/`) hold one idea each. If you're capturing something that's really two
  separate ideas, write two notes and link them, don't merge them into one.
- Write in plain prose, not bullet-point fragments, unless the source material itself is a list.
- Don't pad. A note that fully captures the idea in three sentences shouldn't be stretched to ten.

## Judgment calls: ask vs. just act

- **Just act** (file it, report what you did) when classification and placement are reasonably clear
  — most captures fall here.
- **Ask first** when it's genuinely ambiguous: it plausibly fits two different folders, or it's unclear
  whether it should extend an existing note versus become a new one, or a `/vault-review apply` fix
  isn't safe to make automatically (e.g. a broken link with more than one plausible target, or
  anything that looks like a merge/delete decision).

## Git

Don't commit or push changes to this repo unless the user explicitly asks. Capturing, triaging, and
reviewing the vault are working-tree operations; committing is a separate, deliberate step.
