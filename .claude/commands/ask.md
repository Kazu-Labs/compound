---
description: Ask a question and get a synthesized, cited answer from the vault
argument-hint: <your question>
allowed-tools: Read, Grep, Glob, Bash(node scripts/build-index.mjs), Bash(node scripts/semantic-search.mjs:*)
---

Answer the following question using only this Compound vault's contents under `content/`:

$ARGUMENTS

Follow this process:

1. **Start from the index.** Run `node scripts/build-index.mjs`, then read `.compound/index.json` for
   a cheap overview: which tags and areas look relevant to the question, and which notes fall under
   them. Use its `links`/`backlinks` on any note you already know is relevant to pull in its whole
   connected neighborhood, not just that one file — the value of this vault is in the connections
   between notes, not isolated matches.

2. **Search broadly for anything the index missed.** Use Grep/Glob across `content/projects`,
   `content/areas`, `content/resources`, `content/notes`, and `content/daily` for relevant keywords the
   tag/area pass wouldn't catch — e.g. a concept mentioned in a note's body that isn't reflected in its
   tags. If `scripts/semantic-search.mjs` exists and its model cache is present, you can also run
   `node scripts/semantic-search.mjs "<question>"` for a concept-level pass that catches notes using
   different words for the same idea; treat its results as candidates to verify, same as a grep hit,
   not as ground truth on their own.

3. **Read the matches.** Read each candidate note in full before using it, not just the grep snippet —
   frontmatter (`tags`, `source`, `area`, `links`) often carries context the body doesn't repeat.

4. **Synthesize, don't just list.** Give a real answer to the question, drawing connections across
   notes where they exist (e.g. "you've captured this idea from two different sources: X and Y").
   If the vault only partially answers the question, say so explicitly rather than padding with
   speculation — do not invent information that isn't in the notes.

5. **Cite your sources.** Every claim should be traceable to a specific file, e.g.
   `content/notes/deception-in-conflict.md`. List the files you drew from at the end of your answer.

6. **No matches.** If nothing in the vault is relevant, say so plainly and suggest running `/capture`
   if this is something worth adding once the user has an answer from elsewhere.
