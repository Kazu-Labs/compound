---
description: Find notes from different sources that converge on the same underlying idea
argument-hint: "[a topic to focus on — defaults to scanning the whole vault]"
allowed-tools: Read, Grep, Glob, Write, Edit, Bash(node scripts/build-index.mjs)
---

Look for convergence in this Compound vault: places where notes drawn from *different* `source`
values independently arrive at the same underlying idea. This is one of the more valuable things an
AI-organized vault can surface, since a human re-reading their own notes rarely notices that a
principle from one book showed up again, in different words, in an unrelated article three months
later.

Arguments: `$ARGUMENTS` — if given, focus the scan on that topic/area/tag. Otherwise scan the whole
vault.

1. **Refresh and read the index.** Run `node scripts/build-index.mjs`, then read `.compound/index.json`
   for the `tags` and `areas` maps — group notes by shared tags as your candidate pool rather than
   comparing every note to every other note.

2. **Read candidates in full**, grouped by shared tag/area/topic. Within each group, compare notes
   that have *different* `source` values (same-source notes converging isn't interesting — that's
   just one source being internally consistent). Judge convergence by the actual idea, not surface
   wording: two notes making the same underlying claim in different language still count; two notes
   that merely share a topic but make different or unrelated points don't.

3. **For each real convergence found**, note: the shared principle in one sentence, and the specific
   notes/sources it shows up in.

4. **Report.** List each convergence found, in the form: "**<principle>** — appears in
   `content/.../a.md` (source: X) and `content/.../b.md` (source: Y)." If you're confident enough in
   one to be worth keeping permanently, offer to create a synthesis note under `content/notes/`
   capturing the principle and linking `[[...]]` to every note it draws from (both directions) — but
   only create it if the user says yes, don't do it unprompted. If nothing genuinely converges, say so
   plainly rather than stretching a shared tag into a false connection.
