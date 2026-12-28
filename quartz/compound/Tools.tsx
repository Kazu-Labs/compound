import { byMeaning } from "./preferences"
import { useEffect, useRef, useState } from "preact/hooks"
import { ArrowRight, FileText, Search, Trash2, Command, RotateCcw } from "lucide-preact"
import { SearchText } from "./SearchText"
import { matches, searchNotes, type Note } from "./library"
import { read, remember, request } from "./vault"

export function Palette({
  semantic = false,
  notes,
  actions,
  url,
}: {
  semantic?: boolean
  notes: Note[]
  actions: [string, () => void][]
  url: string
}) {
  const [term, search] = useState("")
  const [position, select] = useState(0)
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => {
    field.current?.focus()
  }, [])
  const [similar, setSimilar] = useState<Note[]>([])
  const [message, warn] = useState("")
  useEffect(() => {
    setSimilar([])
    warn("")
    if (!semantic || term.trim().length < 3 || /(?:^>|"|#|in:)/.test(term)) return
    let active = true
    const timer = setTimeout(() => {
      warn("Finding related notes…")
      byMeaning(notes, term)
        .then((results) => {
          if (active) {
            setSimilar(results.filter((x) => x.score > 0.45).map((x) => x.note))
            warn("")
          }
        })
        .catch((e) => {
          if (active) warn(e.message)
        })
    }, 500)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [semantic, notes, term])
  const tasks = actions
    .filter(([name]) =>
      name.toLowerCase().includes(term.trim().replace(/^>/, "").trim().toLowerCase()),
    )
    .map(([label, run]) => ({ label, run, hint: "Action", hit: undefined }))
  const results = term.startsWith(">")
    ? []
    : searchNotes(notes, term)
        .slice(0, 10)
        .map((hit) => {
          const n = hit.note
          return {
            hit,
            label: n.title,
            hint: n.filePath!,
            run: () => location.assign(url + n.slug),
          }
        })
  for (const n of similar)
    if (!results.some((r) => r.hit.note === n) && results.length < 10)
      results.push({
        hit: { note: n, terms: [], rank: 5 },
        label: n.title,
        hint: "Similar meaning",
        run: () => location.assign(url + n.slug),
      })
  const options = term.trim() ? [...results, ...tasks] : [...results.slice(0, 3), ...tasks]
  useEffect(() => {
    document.getElementById("result-" + position)?.scrollIntoView({ block: "nearest" })
  }, [position])
  return (
    <section class="palette">
      <h2 id="dialog-title">Find a note or action</h2>
      <label>
        <input
          aria-label="Search notes and actions"
          role="combobox"
          aria-expanded="true"
          aria-controls="choices"
          aria-activedescendant={options.length ? "result-" + position : undefined}
          ref={field}
          value={term}
          placeholder="Search notes, or type > for commands"
          onInput={(e) => {
            search(e.currentTarget.value)
            select(0)
          }}
          onKeyDown={(e) => {
            if (e.isComposing || !options.length) return
            if (e.key === "Enter") {
              e.preventDefault()
              options[position]?.run()
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault()
              select((position + options.length + (e.key === "ArrowUp" ? -1 : 1)) % options.length)
            }
          }}
        />
      </label>
      {term.trim() && options[position]?.hit && (
        <div role="region" class="match-preview" aria-label="Note preview">
          <SearchText
            text={options[position].hit!.note.content}
            terms={options[position].hit!.terms}
            excerpt
          />
        </div>
      )}
      {message && <p role="status">{message}</p>}
      <div id="choices" class="choice-list" role="listbox">
        {options.map(({ label, run, hint, hit }, i) => (
          <button id={"result-" + i} role="option" aria-selected={position === i} onClick={run}>
            {hint === "Action" ? <Command /> : <FileText />}
            <span>
              <SearchText text={label} terms={hit?.terms ?? []} />
              <small>{hint}</small>
            </span>
            <ArrowRight />
          </button>
        ))}
        {!options.length && <p>No matches. Try a title or a #tag.</p>}
      </div>
    </section>
  )
}
export function Smart({ notes, url, id }: { notes: Note[]; url: string; id: string }) {
  const key = "compound.smart." + id
  const [items, set] = useState<{ name: string; query: string }[]>(() => {
    try {
      const list = JSON.parse(read(key) || "[]")
      if (Array.isArray(list))
        return list.filter((i) => typeof i?.name === "string" && typeof i.query === "string")
    } catch {}
    return []
  })
  const [editing, show] = useState(false)
  const [name, title] = useState("")
  const [term, search] = useState("")
  const [error, warn] = useState("")
  const results = matches(notes, term)
  function store(list: typeof items) {
    if (!remember(key, JSON.stringify(list))) {
      warn("Could not save searches in this browser.")
      return
    }
    set(list)
    title("")
    search("")
    show(false)
    warn("")
  }
  return (
    <details class="smart" open={items.length > 0 || editing}>
      <summary>Smart collections</summary>
      {items.map((item, i) => (
        <div class="smart-item">
          <a href={url + "?view=all&q=" + encodeURIComponent(item.query)} title={item.query}>
            <Search />
            <span>{item.name}</span>
          </a>
          <button
            class="icon"
            aria-label={"Remove " + item.name}
            onClick={() => store(items.filter((_, j) => i !== j))}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (term.trim() && name.trim())
              store([
                ...items.filter((i) => i.name !== name.trim()),
                { name: name.trim(), query: term.trim() },
              ])
          }}
        >
          <label>
            Name
            <input
              required
              maxLength={48}
              value={name}
              onInput={(e) => title(e.currentTarget.value)}
            />
          </label>
          <label>
            Search
            <input
              required
              maxLength={150}
              value={term}
              onInput={(e) => search(e.currentTarget.value)}
              placeholder="#work in:projects"
            />
          </label>
          <small>{results.length} matches · updates as you write</small>
          <button class="primary" disabled={!term.trim() || !name.trim()}>
            Save collection
          </button>
          <button type="button" onClick={() => show(false)}>
            Cancel
          </button>
        </form>
      ) : (
        <button onClick={() => show(true)}>+ Save a search</button>
      )}
      {error && <small role="alert">{error}</small>}
    </details>
  )
}

type Copy = { id: string; date: number; file: string }
export function Recovery({ file, url }: { file?: string; url: string }) {
  const kind = file ? "history" : "trash"
  const [list, setList] = useState<Copy[]>([])
  const [revision, setRevision] = useState("")
  const [message, setMessage] = useState("Loading…")
  const [preview, show] = useState<{ text: string; id: string }>()
  const [busy, wait] = useState(false)
  useEffect(() => {
    Promise.all([
      request<Copy[]>("records", { kind, file }),
      file ? request<{ revision: string }>("open", { file }) : null,
    ])
      .then(([items, current]) => {
        setList(items)
        setRevision(current?.revision || "")
        setMessage(
          items.length
            ? ""
            : file
              ? "Earlier versions appear after you edit this note."
              : "Trash is empty.",
        )
      })
      .catch((e) => setMessage(e.message))
  }, [file])
  async function act(action: string, id?: string) {
    if (
      action === "trash" &&
      !confirm("Move this note to Trash? You can restore it from Import & backup.")
    )
      return
    if (
      action === "recover" &&
      !confirm(
        file
          ? "Restore this version? The current version will stay in history."
          : "Restore this note to its original folder?",
      )
    )
      return
    wait(true)
    try {
      const result = await request<{ text: string }>(action, { kind, file, revision, id })
      if (action === "record") show({ text: result.text, id: id! })
      else {
        setMessage("Saved. Refreshing…")
        if (action === "trash" || !file) location.assign(url)
        else document.querySelector<HTMLDialogElement>("dialog[open]")?.close()
      }
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <section class="recovery">
      <h2 id="dialog-title">{file ? "Version history" : "Trash"}</h2>
      <fieldset disabled={busy}>
        {preview ? (
          <>
            <button class="subtle" onClick={() => show(undefined)}>
              ← All copies
            </button>
            <pre>{preview.text}</pre>
            <button class="primary" onClick={() => act("recover", preview.id)}>
              <RotateCcw />
              Restore {file ? "version" : "note"}
            </button>
          </>
        ) : (
          <>
            {list.map((item) => (
              <button class="tool" onClick={() => act("record", item.id)}>
                <FileText />
                <span>
                  {item.file}
                  <small>{new Date(item.date).toLocaleString()}</small>
                </span>
                <ArrowRight />
              </button>
            ))}
            {file && revision && (
              <button class="subtle" onClick={() => act("trash")}>
                <Trash2 />
                Move to Trash
              </button>
            )}
          </>
        )}
      </fieldset>
      <p role="status">{message}</p>
    </section>
  )
}

export function Preview({ notes }: { notes: Note[] }) {
  const [card, show] = useState<{ note: Note; x: number; y: number }>()
  useEffect(() => {
    const bySlug = new Map(notes.map((n) => [n.slug, n]))
    let timer: number
    const hide = () => {
      clearTimeout(timer)
      show(undefined)
    }
    const enter = (event: Event) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>(
        "article a[data-slug],#note-panel a",
      )
      if (!link || document.querySelector("dialog[open]")) return
      const note = bySlug.get(link.dataset.slug || decodeURI(link.pathname.slice(1)))
      if (!note) return
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        const rect = link.getBoundingClientRect()
        show({
          note,
          x: Math.max(10, Math.min(rect.left, innerWidth - 332)),
          y: rect.bottom + 200 < innerHeight ? rect.bottom + 9 : Math.max(10, rect.top - 190),
        })
      }, 300)
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") hide()
    }
    document.addEventListener("mouseover", enter)
    document.addEventListener("focusin", enter)
    document.addEventListener("mouseout", hide)
    document.addEventListener("focusout", hide)
    document.addEventListener("keydown", esc)
    window.addEventListener("scroll", hide, true)
    return () => {
      hide()
      document.removeEventListener("mouseover", enter)
      document.removeEventListener("focusin", enter)
      document.removeEventListener("mouseout", hide)
      document.removeEventListener("focusout", hide)
      document.removeEventListener("keydown", esc)
      window.removeEventListener("scroll", hide, true)
    }
  }, [notes])
  return card ? (
    <div role="tooltip" class="note-preview" style={{ top: card.y, left: card.x }}>
      <strong>{card.note.title}</strong>
      <p>{card.note.content.slice(0, 230)}</p>
    </div>
  ) : null
}

export function Tour({ finish }: { finish: () => void }) {
  const [step, next] = useState(0)
  const [term, search] = useState("")
  const [picked, pick] = useState(false)
  const samples = [
    { title: "Morning pages", text: "One page before I look at a screen. No editing." },
    { title: "The quiet mile", text: "I left my headphones behind and heard the river." },
  ]
  return (
    <section class="tour">
      <small>Practice notebook · {step + 1} of 3</small>
      <h2 id="dialog-title">{["Find a thought", "Follow a connection", "Make it yours"][step]}</h2>
      {step === 0 ? (
        <>
          <p>Search for “morning” and choose Morning pages. This tour won’t change your notes.</p>
          <label>
            Search
            <input
              value={term}
              onInput={(e) => search(e.currentTarget.value)}
              placeholder="Try morning"
            />
          </label>
          {term.trim() &&
            samples
              .filter((s) => s.title.toLowerCase().includes(term.toLowerCase().trim()))
              .map((s) => (
                <button class="tool" onClick={() => next(1)}>
                  <FileText />
                  {s.title}
                  <ArrowRight />
                </button>
              ))}
        </>
      ) : step === 1 ? (
        <>
          <p>
            Notes can point to other notes. Follow the link to see how a journal entry became an
            essay.
          </p>
          <blockquote>
            Save this line for{" "}
            <button class="subtle" onClick={() => next(2)}>
              The quiet mile →
            </button>
          </blockquote>
        </>
      ) : (
        <>
          <p>{samples[1].text}</p>
          <p>Type two opening brackets to see a link suggestion, then choose it.</p>
          <label>
            Your draft
            <input
              value={term.startsWith("[") || picked ? term : ""}
              onInput={(e) => {
                search(e.currentTarget.value)
                pick(false)
              }}
              placeholder="Type [["
            />
          </label>
          {term.startsWith("[[") && !picked && (
            <button
              class="tool"
              onClick={() => {
                search("[[morning-pages]]")
                pick(true)
              }}
            >
              Morning pages
            </button>
          )}
          {picked && <p>Linked! Use the same shortcut in your own notes.</p>}
          <button class="primary" onClick={finish}>
            Write your first note
          </button>
        </>
      )}
    </section>
  )
}
