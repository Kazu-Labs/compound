---
description: Scan the vault for orphan notes, broken links, and connections worth making
argument-hint: "[apply]"
allowed-tools: Read, Grep, Glob, Edit
---

Run a periodic health check over this Compound vault under `content/`.

Arguments: `$ARGUMENTS` — if it contains the word `apply`, make the fixes described in step 4 below
directly. Otherwise, only report findings; don't edit anything.

1. **Inventory the vault.** Glob every `.md` file under `content/projects`, `content/areas`,
   `content/resources`, `content/notes`, `content/daily` (skip `content/templates`, that's schema
   reference, not content). For each, read its frontmatter (`title`, `tags`, `source`, `links`, `area`)
   and note every `[[wiki-link]]` in the body.

2. **Build the link graph.** For each note, work out its outgoing links (frontmatter `links` plus
   inline `[[...]]`) and, by cross-referencing, its incoming links (who links to it).

3. **Find problems:**
   - **Orphans** — notes with zero incoming and zero outgoing links. These are the most valuable to
     surface: an unlinked note is disconnected knowledge, which defeats the point of this vault.
   - **Broken links** — a `[[wiki-link]]` (frontmatter or inline) that doesn't resolve to any note's
     title/filename in the vault.
   - **Missing/malformed frontmatter** — a note missing `title`, `date`, or `tags`, or where `area:`
     names something that isn't an actual note under `content/areas/`.
   - **Likely duplicates** — two notes covering the same idea that should probably be merged (judge by
     content, not just similar titles).
   - **Connections worth making** — notes that share tags, topic, or source but aren't linked to each
     other yet. Don't force it; only surface genuine overlap.

4. **Fixes (only if `$ARGUMENTS` contains `apply`):**
   - Add the missing `[[links]]` you found in step 3 to both notes involved (bidirectional).
   - Fix broken links only when the intended target is unambiguous (e.g. an obvious typo or rename);
     otherwise leave it and report it instead of guessing.
   - Do not merge duplicates or delete anything automatically — always leave that to the user, it's a
     judgment call. Report the candidates instead.

5. **Report.** Give a concise summary grouped by category (orphans / broken links / frontmatter issues
   / duplicate candidates / suggested connections), each with the file path. If nothing's wrong, say
   so plainly instead of manufacturing findings.
