import { Bold, Italic, Heading2, Quote, ListTodo, Link2 } from "lucide-preact"
import { formatSelection, type Mark } from "./format"
import { collections, prepareNote } from "../../scripts/note.mjs"
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks"
import { draftKey, linkSuggestions, read, remember, request, type Fields } from "./vault"
import { type Note } from "./library"

const tools = [
  ["heading", "Heading", Heading2],
  ["bold", "Bold", Bold],
  ["italic", "Italic", Italic],
  ["quote", "Quote", Quote],
  ["task", "Checklist", ListTodo],
  ["link", "Link a note", Link2],
] as const

type Props = {
  local: boolean
  initial: string | null
  id?: string
  notes: Note[]
  file?: string
  onDraft: () => void
}

export function Composer({ local, initial, id, notes, file, onDraft }: Props) {
  const key = id && draftKey(id, file)
  const [base, setBase] = useState<Fields>()
  const [fields, setFields] = useState<Fields>()
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [draft, setDraft] = useState("")
  const [link, setLink] = useState<ReturnType<typeof linkSuggestions>>(null)
  const [active, setActive] = useState(0)
  const editor = useRef<HTMLTextAreaElement>(null)
  const title = useRef<HTMLInputElement>(null)
  const collection = initial && collections.includes(initial) ? initial : "notes"

  useEffect(() => {
    let alive = true
    async function load() {
      const start: Fields = { collection, title: "", body: "", tags: "" }
      if (file) Object.assign(start, await request("open", { file }))
      if (!alive) return
      setBase(start)
      setFields(start)
      const raw = key && read(key)
      if (raw) {
        try {
          const restored: Fields = JSON.parse(raw)
          if (
            typeof restored.body === "string" &&
            typeof restored.title === "string" &&
            typeof restored.tags === "string" &&
            collections.includes(restored.collection)
          ) {
            setFields(restored)
            setDraft("Draft restored")
          }
        } catch {
          /* Ignore invalid browser storage. */
        }
      }
    }
    load().catch((error) => {
      if (alive) setMessage(error.message)
    })
    return () => {
      alive = false
    }
  }, [file, key])
  useLayoutEffect(() => {
    // Focus before the first paint so a later click in the body cannot be stolen.
    if (base) title.current?.focus()
  }, [base])

  const stale = fields?.revision !== base?.revision
  const choices = link
    ? notes
        .filter(
          (n) =>
            n.filePath !== file && (n.title + " " + n.filePath).toLowerCase().includes(link.query),
        )
        .slice(0, 5)
    : []
  function change(patch: Partial<Fields>) {
    if (!fields || busy || saved) return
    const updated = { ...fields, ...patch }
    setFields(updated)
    setMessage("")
    if (key) {
      const dirty = JSON.stringify(updated) !== JSON.stringify(base)
      const stored = remember(key, dirty ? JSON.stringify(updated) : undefined)
      setDraft(
        !stored
          ? "Draft storage unavailable. Copy before closing."
          : dirty
            ? "Draft saved in this browser"
            : "",
      )
      onDraft()
    }
  }
  function suggest(target: HTMLTextAreaElement) {
    setLink(linkSuggestions(target.value, target.selectionStart))
    setActive(0)
  }
  function applyMark(mark: Mark) {
    const area = editor.current
    if (!area || busy || saved) return
    const result = formatSelection(area.value, area.selectionStart, area.selectionEnd, mark)
    change({ body: result.body })
    setLink(null)
    requestAnimationFrame(() => {
      area.focus()
      area.setSelectionRange(result.start, result.end)
      if (mark === "link" && result.start === result.end) suggest(area)
    })
  }
  function pick(note: Note) {
    if (!fields || !link || !note?.filePath) return
    const value = "[[" + note.filePath.split("/").pop()!.slice(0, -3) + "]]"
    const position = link.start + value.length
    change({ body: fields.body.slice(0, link.start) + value + fields.body.slice(link.end) })
    setLink(null)
    requestAnimationFrame(() => {
      editor.current?.focus()
      editor.current?.setSelectionRange(position, position)
    })
  }
  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (!fields || stale || busy || saved) return
    const now = new Date()
    const date = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10)
    const note = { ...fields, date }
    setBusy(true)
    try {
      if (file) await request("edit", { ...note, file })
      else {
        const { slug, markdown } = prepareNote(note)
        if (!local) {
          const a = document.createElement("a")
          a.href = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }))
          a.download = slug + ".md"
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 1000)
          setMessage(
            "Move the downloaded file to content/" + fields.collection + "/ in your vault.",
          )
          return
        }
        const response = await fetch("/_compound/notes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(note),
        })
        if (!response.ok) throw new Error(await response.text())
      }
      if (key) remember(key)
      onDraft()
      setDraft("")
      setSaved(true)
      setMessage("Saved. Refreshing notes…")
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.isComposing) {
          e.preventDefault()
          e.currentTarget.requestSubmit()
        }
      }}
    >
      <h2 id="dialog-title">{file ? "Edit note" : "New note"}</h2>
      {!fields ? (
        <p role="status">{message || "Opening note…"}</p>
      ) : (
        <>
          <fieldset disabled={busy || saved}>
            <label class="title-field">
              <span>Title</span>
              <input
                ref={title}
                name="title"
                value={fields.title}
                onInput={(e) => change({ title: e.currentTarget.value })}
                required
                maxLength={160}
                placeholder="Note title"
              />
            </label>
            <div class="writing">
              <div class="formatting" role="group" aria-label="Format note">
                {tools.map(([mark, name, Icon]) => (
                  <button
                    key={mark}
                    type="button"
                    title={name}
                    aria-label={name}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyMark(mark)}
                  >
                    <Icon />
                  </button>
                ))}
              </div>
              <textarea
                aria-label="Note"
                ref={editor}
                name="body"
                value={fields.body}
                required
                rows={7}
                aria-autocomplete="list"
                aria-controls={choices.length ? "link-list" : undefined}
                aria-activedescendant={choices.length ? "choice-" + active : undefined}
                placeholder="Start writing…"
                onInput={(e) => {
                  change({ body: e.currentTarget.value })
                  suggest(e.currentTarget)
                }}
                onClick={(e) => suggest(e.currentTarget)}
                onBlur={() => setLink(null)}
                onKeyDown={(e) => {
                  if (e.isComposing) return
                  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
                    const key = e.key.toLowerCase()
                    if (key === "b" || key === "i") {
                      e.preventDefault()
                      applyMark(key === "b" ? "bold" : "italic")
                      return
                    }
                  }
                  if (!choices.length) return
                  if (e.key === "Escape") {
                    e.preventDefault()
                    setLink(null)
                  }
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault()
                    setActive(
                      (active + (e.key === "ArrowUp" ? -1 : 1) + choices.length) % choices.length,
                    )
                  }
                  if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
                    e.preventDefault()
                    pick(choices[active])
                  }
                  if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) setLink(null)
                }}
              />
            </div>
            {!!choices.length && (
              <div class="suggestions" id="link-list" role="listbox" aria-label="Link to note">
                {choices.map((n, i) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={active === i}
                    id={"choice-" + i}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(n)}
                  >
                    <span>{n.title}</span>
                    <small>{n.filePath}</small>
                  </button>
                ))}
              </div>
            )}
            <div class={file ? "" : "fields"}>
              {!file && (
                <label>
                  Collection
                  <select
                    name="collection"
                    value={fields.collection}
                    onChange={(e) => change({ collection: e.currentTarget.value })}
                  >
                    {collections.map((k) => (
                      <option value={k}>{k[0].toUpperCase() + k.slice(1)}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                Tags
                <input
                  name="tags"
                  value={fields.tags}
                  onInput={(e) => change({ tags: e.currentTarget.value })}
                  maxLength={500}
                  placeholder="reading, ideas"
                />
              </label>
            </div>
          </fieldset>
          {draft && (
            <div class="draft-line">
              <span>{draft}</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (confirm("Discard this browser draft? Your saved note will stay unchanged.")) {
                    if (key) remember(key)
                    setFields(base)
                    setDraft("")
                    setMessage("")
                    onDraft()
                  }
                }}
              >
                Discard draft
              </button>
            </div>
          )}
          <div class="commit-note">
            <p role="status">
              {stale
                ? "The file changed since this draft. Copy your edits, then discard the draft to see the latest version."
                : message ||
                  (file
                    ? "Keeps the filename and existing links."
                    : local
                      ? "Type [[ to link a note."
                      : "Download a Markdown file to add to your local vault.")}
            </p>
            <button class="primary" disabled={busy || saved || stale}>
              {saved
                ? "Saved"
                : busy
                  ? "Saving…"
                  : file
                    ? "Save changes"
                    : local
                      ? "Save note"
                      : "Download Markdown"}
            </button>
          </div>
        </>
      )}
    </form>
  )
}
