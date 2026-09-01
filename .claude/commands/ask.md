---
description: Ask a question and get a synthesized, cited answer from the vault
argument-hint: <your question>
allowed-tools: Read, Grep, Glob
---

Answer the following question using only this Compound vault's contents under `content/`:

$ARGUMENTS

Follow this process:

1. **Search broadly.** Use Grep/Glob across `content/projects`, `content/areas`, `content/resources`,
   `content/notes`, and `content/daily` for relevant keywords, tags, and titles. Don't stop at the
   first match — pull every note that's relevant, including ones only reachable via `[[wiki-links]]`
   or shared tags from a note you already found, since the value of this vault is in the connections
   between notes.

2. **Read the matches.** Read each candidate note in full before using it, not just the grep snippet —
   frontmatter (`tags`, `source`, `area`, `links`) often carries context the body doesn't repeat.

3. **Synthesize, don't just list.** Give a real answer to the question, drawing connections across
   notes where they exist (e.g. "you've captured this idea from two different sources: X and Y").
   If the vault only partially answers the question, say so explicitly rather than padding with
   speculation — do not invent information that isn't in the notes.

4. **Cite your sources.** Every claim should be traceable to a specific file, e.g.
   `content/notes/deception-in-conflict.md`. List the files you drew from at the end of your answer.

5. **No matches.** If nothing in the vault is relevant, say so plainly and suggest running `/capture`
   if this is something worth adding once the user has an answer from elsewhere.
