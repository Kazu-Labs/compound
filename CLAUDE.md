# Compound vault

This repo is a personal knowledge base. All vault content lives under `content/`, organized with
PARA + atomic notes:

- `content/projects/` — active initiatives with a defined outcome
- `content/areas/` — ongoing responsibilities, no end date
- `content/resources/` — reference material, loosely grouped by topic
- `content/notes/` — atomic, linkable notes, one idea per note
- `content/daily/` — raw capture log, triaged into permanent notes later
- `content/archive/` — inactive projects/areas
- `content/templates/note-template.md` — the frontmatter schema every note follows

Two custom commands drive most work here: `/capture` (file new knowledge, link it up) and `/ask`
(search + synthesize + cite). See `.claude/commands/` for their full instructions and `README.md` for
the taxonomy in more depth.

When asked to add or file knowledge outside of `/capture`, follow the same process it describes:
search existing notes first, prefer updating over duplicating, use `[[wiki-links]]` for connections,
and keep the frontmatter schema intact.

`content/` is also the Quartz site root (`npx quartz build --serve` to browse it), so avoid putting
non-vault files there.
