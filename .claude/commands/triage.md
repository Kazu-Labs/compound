---
description: Triage raw daily-capture notes into permanent, linked notes
argument-hint: "[a specific date, e.g. 2026-08-31 — defaults to all untriaged daily notes]"
allowed-tools: Read, Write, Edit, Grep, Glob
---

Triage entries from `content/daily/` into permanent vault notes.

Arguments: `$ARGUMENTS` — if it names a specific date (matching a `content/daily/YYYY-MM-DD.md` file),
triage only that file. Otherwise, check every file under `content/daily/` that doesn't already have a
`triaged: true` frontmatter field, and process each one.

For each daily note:

1. **Read it in full.** Daily notes are a raw, unsorted capture log — a list of things worth
   remembering that haven't been filed yet.

2. **Go entry by entry.** For each item that represents durable knowledge (not a passing to-do or
   something already superseded), apply the same process as `/capture`:
   - Search `content/projects`, `content/areas`, `content/resources`, and `content/notes` for a
     related or duplicate existing note.
   - Either update that note, or create a new one in the right folder using the frontmatter schema
     from `content/templates/note-template.md`.
   - Propose bidirectional `[[wiki-links]]` between the new/updated note and related existing notes.
   - Skip entries that are pure logistics (e.g. "remember to reply to X") with nothing worth keeping
     long-term — leave those in the daily note as-is.

3. **Mark the daily note triaged.** Once every keepable entry has been promoted, add
   `triaged: true` to that daily note's frontmatter so future `/triage` runs skip it. Leave the
   original entries in place (the daily note is a log, not something to empty out) — the permanent
   notes it produced are the durable copy.

4. **Report.** List which daily note(s) you processed, what permanent notes you created or updated
   from each, and what you linked. If a daily note had nothing worth promoting, say so and mark it
   triaged anyway.
