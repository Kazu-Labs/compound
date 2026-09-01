---
description: Scan the vault for orphan notes, broken links, and connections worth making
argument-hint: "[apply]"
allowed-tools: Read, Grep, Glob, Edit, Bash(node scripts/build-index.mjs)
---

Run a periodic health check over this Compound vault under `content/`.

Arguments: `$ARGUMENTS` — if it contains the word `apply`, make the fixes described in step 4 below
directly. Otherwise, only report findings; don't edit anything.

1. **Refresh and read the index.** Run `node scripts/build-index.mjs`, then read `.compound/index.json`
   — it already has, per note: resolved `links`, `backlinks`, `brokenLinks`, `tags`, `area`, and a
   top-level `orphans` list. This replaces manually re-deriving the link graph; use it as your starting
   point instead of grepping every file for `[[wiki-links]]` by hand.

2. **Read the flagged notes in full.** For every entry in `orphans`, every `brokenLinks` hit, and any
   note with missing `title`/`date`/`tags`, open the actual file — the index tells you _what_ to look
   at, not whether it actually needs fixing (e.g. a genuinely new, not-yet-connected note is a real
   orphan; judge each one).

3. **Find problems:**
   - **Orphans** — from `index.orphans`. These are the most valuable to surface: an unlinked note is
     disconnected knowledge, which defeats the point of this vault.
   - **Broken links** — from each note's `brokenLinks`. A `[[wiki-link]]` that doesn't resolve to any
     note's filename in the vault (folder-name links like `[[notes]]` are valid Quartz folder pages,
     already excluded).
   - **Missing/malformed frontmatter** — a note missing `title` or `date`, or where `area:` names
     something with no corresponding note under `content/areas/`.
   - **Likely duplicates** — two notes covering the same idea that should probably be merged (judge by
     reading the content, not just similar titles — the index's `tags` map is a good way to shortlist
     candidates worth comparing).
   - **Connections worth making** — use `index.tags` and `index.areas` to find notes that share a tag,
     topic, or source but aren't linked (check their `links`/`backlinks`) yet. Don't force it; only
     surface genuine overlap.

4. **Fixes (only if `$ARGUMENTS` contains `apply`):**
   - Add the missing `[[links]]` you found in step 3 to both notes involved (bidirectional).
   - Fix broken links only when the intended target is unambiguous (e.g. an obvious typo or rename);
     otherwise leave it and report it instead of guessing.
   - Do not merge duplicates or delete anything automatically — always leave that to the user, it's a
     judgment call. Report the candidates instead.

5. **Report.** Give a concise summary grouped by category (orphans / broken links / frontmatter issues
   / duplicate candidates / suggested connections), each with the file path. If nothing's wrong, say
   so plainly instead of manufacturing findings.
