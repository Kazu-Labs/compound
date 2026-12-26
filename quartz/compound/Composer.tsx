import { highlight } from "./reflect"
import { Editor } from "./Editor"
import type { EditorView } from "@codemirror/view"
import { organize, suggestions, cite } from "./insights"
import { localDay } from "./discovery"
import {
  Bold,
  Italic,
  Heading2,
  Quote,
  ListTodo,
  Link2,
  Paperclip,
  Code,
  FilePlus2,
  Maximize2,
  Minimize2,
  X,
} from "lucide-preact"
import { formatSelection, type Mark } from "./format"
import { collections, prepareNote } from "../../scripts/note.mjs"
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks"
import { draftKey, linkSuggestions, read, remember, request, type Fields } from "./vault"
import { type Note } from "./library"

const templates = {
  Meeting: "## Agenda\n\n\n## Decisions\n\n\n## Next steps\n- [ ] ",
  Journal: "## What happened\n\n\n## What I learned\n\n\n## Tomorrow\n",
  Research: "## Question\n\n\n## Evidence\n\n\n## Sources\n- ",
  Project: "## Outcome\n\n\n## Milestones\n- [ ] \n\n## Open questions\n",
}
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
  const editor = useRef<EditorView | null>(null)
  const picker = useRef<HTMLInputElement>(null)
  const [focus, setFocus] = useState(false)
  const [dismissed, dismiss] = useState<string[]>([])
  useEffect(() => {
    const dialog = title.current?.closest("dialog")
    if (!dialog || !focus) return
    const exit = (e: Event) => {
      e.preventDefault()
      setFocus(false)
    }
    dialog.addEventListener("cancel", exit)
    editor.current?.focus()
    return () => dialog.removeEventListener("cancel", exit)
  }, [focus])
  const [raw, setRaw] = useState(false)
  const [auto, setAuto] = useState("")
  const [saving, setSaving] = useState(false)
  const latest = useRef<Fields>()
  const [related, setRelated] = useState<ReturnType<typeof suggestions>>([])
  latest.current = fields
  useEffect(() => {
    if (!fields) return
    const timer = setTimeout(
      () => setRelated(suggestions(notes, fields.body, fields.tags, file)),
      350,
    )
    return () => clearTimeout(timer)
  }, [fields, notes, file])
  const visible = related.filter(({ note }) => !dismissed.includes(note.slug))
  const proposed = organize(
    (fields?.title ?? "") + " " + (fields?.body ?? "").slice(0, 1600),
    visible.map((r) => r.note),
    fields?.tags ?? "",
  )
  const folder = !file && proposed.collection !== fields?.collection && proposed.collection
  const resurfaced = visible.find(
    ({ note }) =>
      note.date &&
      note.date.slice(0, 10) < new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10),
  )?.note
  const stale = fields?.revision !== base?.revision
  useEffect(() => {
    if (
      !file ||
      !fields ||
      !base ||
      stale ||
      !draft ||
      draft === "Draft restored" ||
      busy ||
      saved ||
      saving ||
      !fields.title.trim() ||
      !fields.body.trim() ||
      auto === "conflict"
    )
      return
    const timer = setTimeout(async () => {
      setSaving(true)
      try {
        const { revision } = await request<{ revision: string }>("edit", {
          ...fields,
          file,
          date: localDay(),
        })
        const snapshot = { ...fields, revision }
        const next = { ...latest.current!, revision }
        const dirty = JSON.stringify(next) !== JSON.stringify(snapshot)
        setBase(snapshot)
        setFields(next)
        // A draft may have been edited in a different window while the save was in flight.
        if (key && read(key) === JSON.stringify(latest.current))
          remember(key, dirty ? JSON.stringify(next) : undefined)
        setDraft(dirty ? "Draft saved in this browser" : "")
        setAuto(dirty ? "" : "Saved automatically")
      } catch (e) {
        setAuto("conflict")
        setMessage((e as Error).message)
      } finally {
        setSaving(false)
      }
    }, 1800)
    return () => clearTimeout(timer)
  }, [fields, base, file, key, busy, saving, saved, draft, auto, stale])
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
    if (base && !auto) title.current?.focus()
  }, [!!base])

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
    latest.current = updated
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
  function replace(from: number, to: number, insert: string) {
    const view = editor.current
    if (!view || busy || saved) return
    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: from + insert.length },
      scrollIntoView: true,
    })
    view.focus()
    setLink(null)
  }
  function applyMark(mark: Mark) {
    const view = editor.current
    if (!view || busy || saved) return
    const { from, to } = view.state.selection.main
    const result = formatSelection(view.state.doc.toString(), from, to, mark)
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: result.body },
      selection: { anchor: result.start, head: result.end },
      scrollIntoView: true,
    })
    view.focus()
    if (mark !== "link") setLink(null)
  }
  function pick(note: Note) {
    if (!link || !note?.filePath) return
    replace(link.start, link.end, cite(note))
  }
  function keydown(e: KeyboardEvent) {
    if (e.isComposing) return false
    const key = e.key.toLowerCase()
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
      if (key === "b" || key === "i") {
        applyMark(key === "b" ? "bold" : "italic")
        return true
      }
      if (key === "enter") {
        title.current?.form?.requestSubmit()
        e.stopPropagation()
        return true
      }
    }
    if (!choices.length) return false
    if (e.key === "Escape") {
      setLink(null)
      return true
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      setActive((active + (e.key === "ArrowUp" ? -1 : 1) + choices.length) % choices.length)
      return true
    }
    if (e.key === "Enter") {
      pick(choices[active])
      return true
    }
    return false
  }
  async function attach(files: File[]) {
    if (!local || busy || saved) return
    try {
      for (const item of files) {
        if (item.size > 12 * 1024 * 1024) throw new Error("Attachments can be up to 12 MB.")
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result).split(",")[1])
          reader.onerror = () => reject(new Error("Cannot read attachment."))
          reader.readAsDataURL(item)
        })
        const result = await request<{ markdown: string }>("attachment", { name: item.name, data })
        const sel = editor.current?.state.selection.main
        if (sel) replace(sel.from, sel.to, result.markdown + "\n")
      }
    } catch (e) {
      setMessage((e as Error).message)
    }
  }
  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (!fields || stale || busy || saved || saving) return
    if (!fields.body.trim()) {
      setMessage("Write a few words before saving.")
      editor.current?.focus()
      return
    }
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
      title.current?.closest("dialog")?.close()
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      class={focus ? "focus-writing" : ""}
      onSubmit={submit}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.isComposing) {
          e.preventDefault()
          e.currentTarget.requestSubmit()
        }
      }}
    >
      <h2 id="dialog-title">{file ? "Edit note" : "New note"}</h2>
      {fields && (
        <button
          class="icon focus-write"
          type="button"
          title={focus ? "Exit writing focus" : "Focus writing"}
          aria-label={focus ? "Exit writing focus" : "Focus writing"}
          onClick={() => setFocus(!focus)}
        >
          {focus ? <Minimize2 /> : <Maximize2 />}
        </button>
      )}
      {!file && fields && !fields.body && (
        <div class="template-picks">
          {Object.entries(templates).map(([label, body]) => (
            <button
              type="button"
              onClick={() => {
                change({ body })
                title.current?.focus()
              }}
            >
              <FilePlus2 />
              {label}
            </button>
          ))}
        </div>
      )}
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
                {local && (
                  <>
                    <button
                      type="button"
                      title="Attach an image or PDF"
                      aria-label="Attach an image or PDF"
                      onClick={() => picker.current?.click()}
                    >
                      <Paperclip />
                    </button>
                    <input
                      hidden
                      type="file"
                      multiple
                      ref={picker}
                      accept="image/png,image/jpeg,image/gif,image/webp,application/pdf"
                      onChange={(e) => {
                        attach(Array.from(e.currentTarget.files ?? []))
                        e.currentTarget.value = ""
                      }}
                    />
                  </>
                )}
                <button
                  type="button"
                  class="source-toggle"
                  title={raw ? "Show live formatting" : "Show raw Markdown"}
                  aria-label="Raw Markdown"
                  aria-pressed={raw}
                  onClick={() => setRaw(!raw)}
                >
                  <Code />
                </button>
              </div>
              <Editor
                editor={editor}
                text={fields.body}
                raw={raw}
                keydown={keydown}
                blur={() => setLink(null)}
                attach={attach}
                change={(body, caret) => {
                  if (body !== latest.current?.body) change({ body })
                  setLink(linkSuggestions(body, caret))
                  setActive(0)
                }}
              />
            </div>
            {!focus && !choices.length && !!visible.length && (
              <>
                {resurfaced && (
                  <div class="memory">
                    <details>
                      <summary>From {resurfaced.title}</summary>
                      <p>{resurfaced.content.slice(0, 1200)}</p>
                    </details>
                    <span>{highlight(resurfaced).slice(0, 145)}</span>
                    <button
                      type="button"
                      class="icon"
                      aria-label="Dismiss this suggestion"
                      onClick={() => dismiss([...dismissed, resurfaced.slug])}
                    >
                      <X />
                    </button>
                  </div>
                )}
                <div class="writing-links">
                  <span>Link to</span>
                  {visible.map(({ note, hit }) => (
                    <button
                      type="button"
                      title={hit ? "Link this mention" : "Insert a link"}
                      onClick={() => {
                        const sel = editor.current?.state.selection.main
                        if (!sel) return
                        const match =
                          hit &&
                          fields.body.slice(hit.from, hit.to).toLowerCase() ===
                            note.title.toLowerCase()
                            ? hit
                            : null
                        replace(
                          match?.from ?? sel.from,
                          match?.to ?? sel.to,
                          cite(note, match ? fields.body.slice(match.from, match.to) : note.title),
                        )
                      }}
                    >
                      <Link2 />
                      {note.title}
                    </button>
                  ))}
                </div>
              </>
            )}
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
            {!focus && !choices.length && (folder || !!proposed.tags.length) && (
              <div class="writing-links">
                <span>Suggested</span>
                {folder && (
                  <button type="button" onClick={() => change({ collection: folder })}>
                    File in {folder}
                  </button>
                )}
                {proposed.tags.map((tag) => (
                  <button
                    type="button"
                    onClick={() =>
                      change({ tags: [fields.tags.trim(), tag].filter(Boolean).join(", ") })
                    }
                  >
                    + #{tag}
                  </button>
                ))}
              </div>
            )}
            <div class={file ? "metadata" : "metadata fields"}>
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
                disabled={busy || saving}
                onClick={() => {
                  if (confirm("Discard this browser draft? Your saved note will stay unchanged.")) {
                    if (key) remember(key)
                    setFields(base)
                    setAuto("")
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
              {focus && !message && !stale && !file
                ? (fields.body.trim().match(/\S+/g)?.length ?? 0) + " words"
                : stale
                  ? "The file changed since this draft. Copy your edits, then discard the draft to see the latest version."
                  : message ||
                    (file
                      ? saving
                        ? "Saving…"
                        : auto === "conflict"
                          ? "Automatic save paused. Review your draft."
                          : draft === "Draft restored"
                            ? "Review before saving."
                            : draft
                              ? "Changes save automatically."
                              : auto || "Changes save automatically."
                      : local
                        ? "Type [[ to link a note."
                        : "Download a Markdown file to add to your local vault.")}
            </p>
            <button class="primary" disabled={busy || saving || saved || stale}>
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
