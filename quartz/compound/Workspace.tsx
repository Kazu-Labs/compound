import { Assistant } from "./Assistant"
import { Graph } from "./Graph"
import { Landscape } from "./Landscape"
import { render } from "preact"
import { useEffect, useRef, useState } from "preact/hooks"
import {
  Archive,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CircleHelp,
  Compass,
  FileText,
  Files,
  Folder,
  FolderOpen,
  Hash,
  House,
  Moon,
  Network,
  PanelLeft,
  Plus,
  Search,
  Star,
  Sparkles,
  Sun,
  X,
  ChevronRight,
  Bookmark,
  Pencil,
  FolderInput,
  History,
} from "lucide-preact"
import { collectionOf, label, library, matches, type Note } from "./library"
import { Highlights, QuickCapture, Rediscover, useDay, visits } from "./Rediscover"
import { Notebook } from "./Notebook"
import { draftKey, read, remember, request, type VaultInfo } from "./vault"
import { Composer } from "./Composer"

const icons: Record<string, typeof FileText> = {
  notes: FileText,
  projects: Folder,
  areas: Compass,
  resources: BookOpen,
  daily: CalendarDays,
  archive: Archive,
}
const navigation = [
  ["home", "Home", House],
  ["all", "All notes", Files],
  ["starred", "Starred", Star],
] as const
const format = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
})
const local =
  ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname) && location.protocol === "http:"

function readStars(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem("compound.stars") || "[]")
    if (Array.isArray(stored)) return stored
  } catch {
    /* Storage may be unavailable. */
  }
  return []
}

function Workspace({ root, title, capture }: { root: string; title: string; capture: boolean }) {
  const slug = document.body.dataset.slug!
  const home = slug === "index"
  const params = new URLSearchParams(location.search)
  const view = home ? params.get("view") || "home" : "reader"
  const collection = home ? params.get("collection") : collectionOf(slug)
  const tag = home ? params.get("tag") : null
  const heading = tag
    ? "#" + tag
    : collection
      ? label(collection)
      : navigation.find(([id]) => id === view)?.[1] || "Home"
  const [notes, setNotes] = useState<Note[]>([])
  const [status, setStatus] = useState("Loading notes…")
  const [query, setQuery] = useState("")
  const [stars, setStars] = useState(readStars)
  const [dark, setDark] = useState(document.documentElement.getAttribute("saved-theme") === "dark")
  const [drawer, setDrawer] = useState(false)

  const today = useDay()
  const writable = capture && local
  const [info, setInfo] = useState<VaultInfo>()
  const [welcome, setWelcome] = useState(false)
  const [hasDraft, setHasDraft] = useState(false)
  const [dialog, setDialog] = useState("")
  const modal = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const panel = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  const [limit, setLimit] = useState(50)
  const url = root + "/"
  const dashboard = view === "home" && !tag && !collection
  const searching = !!query.trim()
  useEffect(() => {
    const media = matchMedia("(max-width: 800px)")
    function resetMenu() {
      setDrawer(false)
      document.body.classList.remove("collapsed")
    }
    media.addEventListener("change", resetMenu)
    return () => media.removeEventListener("change", resetMenu)
  }, [])
  const current = notes.find((note) => note.slug === slug)
  const collections = [
    ...new Set([...Object.keys(icons), ...notes.map((note) => collectionOf(note.slug))]),
  ]
  const counts = new Map<string, number>()
  const tags = new Map<string, number>()
  for (const note of notes) {
    const key = collectionOf(note.slug)
    counts.set(key, (counts.get(key) || 0) + 1)
    for (const tag of note.tags) tags.set(tag, (tags.get(tag) || 0) + 1)
  }
  const topTags = [...tags].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4)
  const filtered = notes.filter(
    (note) =>
      (!tag || note.tags.includes(tag)) &&
      (!collection || collectionOf(note.slug) === collection) &&
      (view !== "starred" || stars.includes(note.slug)),
  )
  const results = matches(filtered, query)
  const recent = dashboard && !searching

  useEffect(() => {
    Promise.all([
      fetchData,
      fetch(url + "static/dates.json")
        .then((r) => r.json())
        .catch(() => ({})),
    ])
      .then(([index, dates]) => {
        setNotes(library(index, dates))
        setStatus("")
      })
      .catch(() => setStatus("Could not load the note index. Refresh to try again."))
    if (params.has("search")) input.current?.focus()
  }, [])

  useEffect(() => {
    if (!writable) return
    request<VaultInfo>("info")
      .then((result) => {
        setInfo(result)
        setWelcome(!read("compound.welcome." + result.id))
        setHasDraft(!!read(draftKey(result.id)))
      })
      .catch(() => setStatus("Could not open notebook tools. Restart Compound to try again."))
  }, [])
  useEffect(() => {
    if (info && current)
      remember(
        "compound.visits." + info.id,
        JSON.stringify({ ...visits(info.id), [current.slug]: today }),
      )
  }, [info, current, today])
  function open(mode: string) {
    setDrawer(false)
    setDialog(mode)
  }
  function dismissWelcome() {
    setWelcome(false)
    if (info) remember("compound.welcome." + info.id, "done")
  }
  function focusSearch() {
    setDrawer(false)
    if (!dashboard) location.assign(url + "?search")
    else input.current?.focus()
  }

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (dialog) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "g") {
        e.preventDefault()
        setDialog("graph")
        return
      }
      if (e.key === "Escape" && drawer) {
        setDrawer(false)
        toggle.current?.focus()
        return
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        focusSearch()
        return
      }
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (e.target as Element).closest("input,textarea,select,[contenteditable]")
      )
        return
      if (e.key === "/") {
        e.preventDefault()
        focusSearch()
      }
      if (e.key === "n" && (!writable || info)) {
        e.preventDefault()
        dismissWelcome()
        setDialog("new")
      }
      if (e.key === "?") setDialog("help")
    }
    window.addEventListener("keydown", shortcut)
    return () => window.removeEventListener("keydown", shortcut)
  }, [dialog, drawer, info])

  useEffect(() => {
    if (dialog) modal.current?.showModal()
    if (drawer) panel.current?.focus()
    if (dialog === "new") modal.current?.querySelector<HTMLInputElement>("[name=title]")?.focus()
  }, [dialog, drawer])

  function flipTheme() {
    const theme = dark ? "light" : "dark"
    document.documentElement.setAttribute("saved-theme", theme)
    setDark(!dark)
    try {
      localStorage.setItem("compound.theme", theme)
    } catch {
      /* Session only */
    }
    document.dispatchEvent(new CustomEvent("themechange", { detail: { theme } }))
  }

  function star(note: Note) {
    const active = stars.includes(note.slug)
    const text = (active ? "Unstar " : "Star ") + note.title
    return (
      <button
        class="icon favorite"
        title={text}
        aria-label={text}
        aria-pressed={active}
        onClick={() => {
          const next = active ? stars.filter((s) => s !== note.slug) : [...stars, note.slug]
          setStars(next)
          try {
            localStorage.setItem("compound.stars", JSON.stringify(next))
          } catch {
            /* Session only */
          }
        }}
      >
        <Star />
      </button>
    )
  }

  if (writable && params.has("quick")) {
    return info ? (
      <QuickCapture id={info.id} today={today} />
    ) : (
      <p role="status">{status || "Opening notebook…"}</p>
    )
  }
  const themeLabel = dark ? "Switch to light mode" : "Switch to dark mode"
  return (
    <>
      {drawer && <div class="scrim" onClick={() => setDrawer(false)} />}
      <aside class={drawer ? "shown" : ""} ref={panel} tabIndex={-1}>
        <a class="brand" href={url}>
          <img alt="" src={url + "static/compound.svg"} />
          {title}
        </a>
        <button class="icon close-menu" aria-label="Close menu" onClick={() => setDrawer(false)}>
          <X />
        </button>
        <nav aria-label="Vault">
          {writable && (
            <button disabled={!info} onClick={() => open("today")}>
              <CalendarDays />
              Today
            </button>
          )}
          {navigation.map(([id, text, Icon]) => (
            <a
              href={id === "home" ? url : url + "?view=" + id}
              aria-current={view === id && !tag && !collection ? "page" : undefined}
            >
              <Icon />
              {text}
            </a>
          ))}
          <button onClick={() => open("discover")}>
            <History />
            {current ? "Related notes" : "Rediscover"}
          </button>
          <button
            onClick={() => {
              setDrawer(false)
              setDialog("graph")
            }}
          >
            <Network />
            Graph view
          </button>
          <button
            disabled={!!status}
            onClick={() => {
              setDrawer(false)
              setDialog("ai")
            }}
          >
            <Sparkles />
            Use with AI
          </button>
          <h2>Collections</h2>
          {collections.map((key) => {
            const Icon = Object.hasOwn(icons, key) ? icons[key] : FolderOpen
            return (
              <a
                href={url + "?collection=" + encodeURIComponent(key)}
                aria-current={collection === key ? "page" : undefined}
              >
                <Icon data-kind={key} />
                <span>{label(key)}</span>
                <small>{counts.get(key) || 0}</small>
              </a>
            )
          })}
          {!!tags.size && (
            <>
              <h2>
                Tags{" "}
                <a href={url + "tags/"}>
                  See all <ChevronRight />
                </a>
              </h2>
              {topTags.map(([key]) => (
                <a
                  class="tag"
                  href={url + "?tag=" + encodeURIComponent(key)}
                  aria-current={tag === key ? "page" : undefined}
                >
                  <Hash />
                  <span>{key}</span>
                </a>
              ))}
            </>
          )}
        </nav>
        {writable && (
          <button
            class="help notebook-button"
            disabled={!info}
            onClick={() => {
              setDrawer(false)
              setDialog("tools")
            }}
          >
            <FolderInput />
            Import &amp; backup
          </button>
        )}
        <button
          class="help"
          onClick={() => {
            setDrawer(false)
            setDialog("help")
          }}
        >
          <CircleHelp />
          Help & shortcuts<kbd>?</kbd>
        </button>
      </aside>
      <header inert={drawer}>
        <button
          ref={toggle}
          class="icon"
          title="Toggle sidebar"
          aria-label="Toggle sidebar"
          onClick={() => {
            if (matchMedia("(max-width: 800px)").matches) setDrawer(true)
            else {
              document.body.classList.toggle("collapsed")
            }
          }}
        >
          <PanelLeft />
        </button>
        <span class="crumb">{heading}</span>
        <div class="actions">
          {!dashboard && (
            <button
              class="icon"
              title="Search all notes"
              aria-label="Search all notes"
              onClick={focusSearch}
            >
              <Search />
            </button>
          )}
          {current && (
            <button
              class="icon reader-ai"
              title="Use this note with AI"
              aria-label="Use this note with AI"
              onClick={() => setDialog("ai")}
            >
              <Sparkles />
            </button>
          )}
          {current && writable && current.filePath && (
            <button
              class="edit-note"
              disabled={!info}
              onClick={() => setDialog("edit")}
              aria-label="Edit note"
              title="Edit note"
            >
              <Pencil />
              <span>Edit</span>
            </button>
          )}
          {current && star(current)}
          <button class="icon" title={themeLabel} aria-label={themeLabel} onClick={flipTheme}>
            {dark ? <Sun /> : <Moon />}
          </button>
          <button
            class="primary"
            disabled={writable && !info}
            onClick={() => {
              dismissWelcome()
              setDialog("new")
            }}
          >
            <Plus />
            <span>New note</span>
          </button>
        </div>
      </header>
      {home && (
        <main inert={drawer}>
          <section class={dashboard ? "hero" : "section-title"}>
            {dashboard && <Landscape />}
            <h1>
              {dashboard
                ? welcome || (!status && !notes.length)
                  ? "Welcome"
                  : "Welcome back"
                : heading}
            </h1>
            <p>
              {dashboard
                ? notes.length +
                  " note" +
                  (notes.length === 1 ? "" : "s") +
                  " across " +
                  counts.size +
                  " collection" +
                  (counts.size === 1 ? "" : "s")
                : filtered.length + " note" + (filtered.length === 1 ? "" : "s")}
            </p>
          </section>
          <div class="searchbox">
            <Search />
            <input
              type="text"
              ref={input}
              value={query}
              placeholder={dashboard ? "Search your notes…" : "Search within " + heading + "…"}
              aria-label="Search notes"
              onInput={(e) => {
                setQuery(e.currentTarget.value)
                setLimit(50)
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") setQuery("")
                if (e.key === "Enter" && !e.isComposing && results.length)
                  location.assign(url + results[0].slug)
              }}
            />
            {query ? (
              <button
                class="icon"
                aria-label="Clear search"
                onClick={() => {
                  setQuery("")
                  input.current?.focus()
                }}
              >
                <X />
              </button>
            ) : (
              <kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ K" : "Ctrl K"}</kbd>
            )}
          </div>
          {recent && welcome && info && (
            <section class="welcome">
              <button class="icon dismiss" aria-label="Dismiss welcome" onClick={dismissWelcome}>
                <X />
              </button>
              <h2>Make this notebook yours</h2>
              <p>Your notes stay on this computer as Markdown files.</p>
              <div>
                <button
                  class="primary"
                  onClick={() => {
                    dismissWelcome()
                    if (!info.examples) setDialog("new")
                    else document.querySelector(".rows a")?.scrollIntoView({ block: "nearest" })
                  }}
                >
                  {info.examples ? "Explore examples" : "Write a note"}
                </button>
                <button onClick={() => setDialog("import")}>Import Markdown</button>
                {!!info.examples && <button onClick={() => setDialog("fresh")}>Start fresh</button>}
              </div>
            </section>
          )}
          {recent && hasDraft && (
            <button
              class="resume"
              onClick={() => {
                dismissWelcome()
                setDialog("new")
              }}
            >
              <Pencil />
              Continue your draft <ArrowRight />
            </button>
          )}
          {recent && !status && !welcome && !!notes.length && (
            <Highlights {...{ notes, stars, today, url, open }} id={info?.id} />
          )}
          <div class="list-head">
            <h2>{recent ? "Recent notes" : searching ? "Search results" : "Notes"}</h2>
            {recent && (
              <a href={url + "?view=all"}>
                View all <ArrowRight />
              </a>
            )}
          </div>
          <section class="rows" aria-live="polite">
            {results.slice(0, recent ? 6 : limit).map((note) => {
              const kind = collectionOf(note.slug)
              const Icon = Object.hasOwn(icons, kind) ? icons[kind] : Bookmark
              const date = note.date && Date.parse(note.date)
              return (
                <div class="row" key={note.slug}>
                  <a href={url + note.slug}>
                    <span class="tile" data-kind={kind}>
                      <Icon />
                    </span>
                    <span class="summary">
                      <strong>{note.title}</strong>
                      <span>
                        {note.content.trim().slice(0, 240).replace(/\s+/g, " ") || label(kind)}
                      </span>
                    </span>
                    {typeof date === "number" && Number.isFinite(date) && (
                      <time dateTime={note.date}>{format.format(date)}</time>
                    )}
                  </a>
                  {star(note)}
                </div>
              )
            })}
            {!results.length && (
              <div class="empty">
                {status ||
                  (searching
                    ? "No matching notes. Try a shorter search or a #tag."
                    : view === "starred"
                      ? "Click the star next to a note to keep it here."
                      : "Use New note to add your first entry.")}
              </div>
            )}
          </section>
          {!recent && results.length > limit && (
            <button class="more" onClick={() => setLimit(limit + 50)}>
              Show more
            </button>
          )}
        </main>
      )}
      <dialog
        class={dialog === "graph" ? "graph-dialog" : ""}
        ref={modal}
        aria-labelledby="dialog-title"
        onClose={() => setDialog("")}
      >
        <button class="icon dismiss" aria-label="Close" onClick={() => modal.current?.close()}>
          <X />
        </button>
        {(dialog === "today" || dialog === "discover" || dialog === "week") && (
          <Rediscover {...{ notes, stars, today, url, current }} id={info?.id} mode={dialog} />
        )}
        {dialog === "graph" && <Graph notes={notes} current={current} url={url} />}
        {(dialog === "new" || dialog === "edit") && (!writable || info) && (
          <Composer
            local={writable}
            initial={collection}
            notes={notes}
            id={info?.id}
            file={dialog === "edit" ? current?.filePath : undefined}
            onDraft={() => {
              if (info) setHasDraft(!!read(draftKey(info.id)))
            }}
          />
        )}
        {["tools", "fresh", "import"].includes(dialog) && info && (
          <Notebook
            start={dialog}
            examples={info.examples}
            done={() => {
              dismissWelcome()
              modal.current?.close()
              if (!home) location.assign(url)
            }}
          />
        )}
        {dialog === "ai" && <Assistant notes={notes} current={current} />}
        {dialog === "help" && (
          <>
            <h2 id="dialog-title">Getting started</h2>
            <h3>
              Capture an idea <kbd>N</kbd>
            </h3>
            <p>
              Choose <strong>New note</strong>, enter a title and write a sentence. Pick Notes if
              you’re unsure where it belongs. Separate tags with commas. Press Ctrl or ⌘ with Enter
              to save.
            </p>
            <h3>
              Find it again <kbd>/</kbd>
            </h3>
            <p>
              Search for words or a #tag, then press Enter to open the first result. Star notes to
              save them in this browser.
            </p>
            <h3>Rediscover</h3>
            <p>
              Find old ideas and suggested links in the sidebar. Open Weekly reflection on Home for
              the last seven days.
              {writable ? " Choose Today to add an entry to your daily note." : ""}
            </p>
            <h3>Use with AI</h3>
            <p>
              Choose <strong>Use with AI</strong> in the sidebar to prepare a prompt for any chat
              app. Only selected notes are included. Review the text before sharing it.
            </p>
            <h3>Connect your notes</h3>
            <p>
              Type <code>[[</code> and choose a note with the arrow keys and Enter. Open Graph view
              to explore links. Press Esc to return.
            </p>
            <p>
              {capture && local
                ? "Open a note and choose Edit to make changes. Drafts stay in this browser until you save or discard them. Use Import & backup for Markdown files."
                : "Download Markdown saves a file to your device. Move it into the matching collection in your local copy."}{" "}
              Back up the <code>content/</code> folder to keep your notes safe.
            </p>
          </>
        )}
      </dialog>
    </>
  )
}

export function mount(element: HTMLElement) {
  render(
    <Workspace
      root={element.dataset.root!}
      title={element.dataset.title!}
      capture={element.dataset.capture === "true"}
    />,
    element,
  )
}
