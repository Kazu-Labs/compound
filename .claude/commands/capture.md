---
description: Capture something you learned into the vault
argument-hint: <what you learned>
allowed-tools: Read, Write, Edit, Grep, Glob, Bash(git add:*), Bash(git commit:*), Bash(git status:*), Bash(git diff:*)
---

You are filing new knowledge into this Compound vault. The user just said:

$ARGUMENTS

Follow this process:

1. **Understand the taxonomy.** This vault uses PARA + atomic notes, all under `content/`:
   - `content/projects/` — notes tied to an active initiative with a defined outcome
   - `content/areas/` — ongoing responsibilities with no end date
   - `content/resources/` — reference material, loosely grouped by topic (e.g. a book, a tool, a domain)
   - `content/notes/` — atomic, linkable notes; a single idea per note, the connective tissue of the vault
   - `content/daily/` — raw capture log, optionally triaged into permanent notes later
   - `content/archive/` — inactive projects/areas
   The frontmatter schema is at `content/templates/note-template.md`. Every note uses it:
   `title`, `date`, `tags`, `source`, `links`, `area`.

2. **Search before writing.** Use Grep/Glob over `content/` to find existing notes that might already
   cover this, or that are closely related (matching tags, topic, or source). Do not skip this step —
   most value in this vault comes from connecting new knowledge to what's already there, not from
   isolated notes.

3. **Decide: new note or update?**
   - If an existing note already covers this exact idea, update it in place rather than creating a
     near-duplicate.
   - Otherwise classify the new knowledge as project / area / resource / atomic note and create it in
     the right folder, following the frontmatter schema exactly. Atomic notes should stay atomic — one
     idea per note, not a grab-bag.

4. **Link it up.** Based on content and tag overlap, propose `[[wiki-links]]` to related existing
   notes, both in the `links` frontmatter field and inline in the body where it reads naturally. Also
   add a backlink from the other side: if note B should now reference the new note A, add `[[A]]` to
   B's `links` field too (or its body) so the connection is bidirectional. Keep filenames kebab-case
   and matching the note's `title`.

5. **Ambiguity.** If placement is genuinely ambiguous (it plausibly fits two folders, or it's unclear
   whether it should extend an existing note vs. become a new one), ask the user which they want rather
   than guessing. Otherwise just file it.

6. **Report.** After writing, tell the user in a couple of sentences: what file(s) you created or
   updated, and what you linked it to. Do not ask them to confirm unless step 5 applied.

Do not commit to git unless the user explicitly asks you to.
