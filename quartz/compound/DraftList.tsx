import { useState } from "preact/hooks"
import { ArrowRight, Download, FilePenLine, Trash2 } from "lucide-preact"
import { draftsFor, draftMarkdown, type LocalDraft } from "./drafts"
import { download } from "./planning"
import { read, remember } from "./vault"
import type { Note } from "./library"

export function Drafts({
  id,
  notes,
  resume,
  start,
}: {
  id: string
  notes: Note[]
  resume: (draft: LocalDraft, copy: boolean) => void
  start: () => void
}) {
  const [message, warn] = useState("")
  const [, refresh] = useState(0)
  const [query, search] = useState("")
  const entries = draftsFor(id)
  const visible = entries.filter(({ fields }) =>
    (fields.title + " " + fields.body).toLowerCase().includes(query.trim().toLowerCase()),
  )
  function remove(entry: LocalDraft) {
    if (!confirm("Discard this draft? Any saved note will stay unchanged.")) return
    if (read(entry.key) !== entry.raw)
      warn("This draft changed in another window. Review it before discarding.")
    else if (remember(entry.key)) warn("Draft discarded.")
    else warn("Could not discard this draft. Check browser storage.")
    refresh((value) => value + 1)
  }
  return (
    <section class="drafts">
      <h2 id="dialog-title">Drafts</h2>
      <p>Only on this device. Save a note to include it in notebook backups.</p>
      {entries.length === 0 ? (
        <button class="primary" onClick={start}>
          Start a new note
        </button>
      ) : (
        <>
          {(entries.length > 4 || query) && (
            <input
              type="search"
              aria-label="Search drafts"
              placeholder="Search drafts…"
              value={query}
              onInput={(e) => search(e.currentTarget.value)}
            />
          )}
          {!visible.length && <p>No matching drafts.</p>}
          {visible.map((entry) => {
            const { file, fields, modified } = entry
            const missing = !!file && !notes.some((n) => n.filePath === file)
            const label =
              fields.title.trim() ||
              fields.body.trim().split("\n")[0].slice(0, 70) ||
              "Untitled draft"
            return (
              <div class="draft-item" key={entry.key}>
                <button class="draft-open" onClick={() => resume(entry, missing)}>
                  <FilePenLine />
                  <span>
                    <strong>{label}</strong>
                    <small>
                      {missing
                        ? "Original unavailable · Open as copy"
                        : file
                          ? "Unfinished edit"
                          : "New note"}
                      {modified
                        ? " · " +
                          new Date(modified).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })
                        : ""}
                    </small>
                    {fields.title && fields.body && <span>{fields.body.slice(0, 140)}</span>}
                  </span>
                  <ArrowRight />
                </button>
                <button
                  class="icon"
                  title="Download Markdown"
                  aria-label={"Download draft " + label}
                  onClick={() =>
                    download("Compound draft.md", draftMarkdown(fields), "text/markdown")
                  }
                >
                  <Download />
                </button>
                <button
                  class="icon"
                  title="Discard draft"
                  aria-label={"Discard draft " + label}
                  onClick={() => remove(entry)}
                >
                  <Trash2 />
                </button>
              </div>
            )
          })}
        </>
      )}
      <p role="status">{message}</p>
    </section>
  )
}
