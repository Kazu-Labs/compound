import { preferences } from "./preferences"
import { Pairing } from "./Sync"
import { useSync } from "./useSync"
import { Sharing } from "./Sharing"
import { Reminders } from "./Reminders"
import { Agenda, Sample, Storage, Customize } from "./Home"
import { SearchText } from "./SearchText"
import { InboxReview } from "./InboxReview"
import { Capture, Undo, Move, takeClip } from "./Capture"
import { Tasks } from "./Tasks"
import { Combine, Project, Review } from "./Work"
import { track, review, historyFor } from "./reflect"
import { interpret } from "./find"
import { Palette, Smart, Recovery, Preview, Tour } from "./Tools"
import { Ask } from "./Ask"
import { Assistant } from "./Assistant"
import { Graph, Connections } from "./Graph"
import { createPortal } from "preact/compat"
import { render } from "preact"
import { useEffect, useMemo, useRef, useState } from "preact/hooks"
import {
  Archive,
  Inbox,
  Settings,
  Link2,
  Layers,
  ListChecks,
  ShieldCheck,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CircleHelp,
  Compass,
  FileText,
  FilePenLine,
  Files,
  Folder,
  FolderOpen,
  Hash,
  House,
  Moon,
  Share2,
  Minimize2,
  Maximize2,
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
import { collectionOf, label, library, searchNotes, type Note } from "./library"
import { Highlights, Rediscover, useDay, visits } from "./Rediscover"
import { Notebook } from "./Notebook"
import { draftKey, read, remember, request, type VaultInfo } from "./vault"
import { Drafts } from "./DraftList"
import { draftsFor, type LocalDraft } from "./drafts"
import { Composer } from "./Composer"

const icons: Record<string, typeof FileText> = {
  inbox: Inbox,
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

function readStars(key: string): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "[]")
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
  const [query, setQuery] = useState(params.get("q") || "")
  const [stars, setStars] = useState(() => readStars("compound.stars"))
  const [dark, setDark] = useState(document.documentElement.getAttribute("saved-theme") === "dark")
  const [focused, setFocused] = useState(false)
  const [drawer, setDrawer] = useState(false)

  const today = useDay()
  const writable = capture && local
  const [info, setInfo] = useState<VaultInfo>()
  const [welcome, setWelcome] = useState(false)
  const [draftSlot, setDraftSlot] = useState<LocalDraft>()
  const [draftCount, setDraftCount] = useState(0)
  const [clip, setClip] = useState(() => (writable && home ? takeClip() : undefined))
  const [question, questionFor] = useState("")
  const [dialog, setDialog] = useState(clip ? "capture" : "")
  const [chosen, select] = useState<Note[]>([])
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
      setFocused(false)
      setDrawer(false)
      document.body.classList.remove("collapsed")
    }
    media.addEventListener("change", resetMenu)
    return () => media.removeEventListener("change", resetMenu)
  }, [])
  const meta = document.getElementById("note-meta")
  const context = document.getElementById("note-panel")
  useEffect(() => {
    const reader = document.querySelector<HTMLElement>("#quartz-body > .reader")
    if (reader) reader.inert = drawer
    if (context) context.inert = drawer
  }, [drawer])
  const inbox = notes.filter(
    (note) => note.filePath?.startsWith("inbox/") && note.filePath.split("/").length === 2,
  )
  const current = notes.find((note) => note.slug === slug)
  const date = current?.date && Date.parse(current.date)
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
  const hits = searching ? searchNotes(filtered, query, today) : []
  const results = searching ? hits.map((h) => h.note) : filtered
  const period = searching ? interpret(query, today) : null
  const recentReads = useMemo(
    () => (dashboard && info ? review(notes, historyFor(info.id), today).recent : []),
    [dashboard, notes, info, today],
  )
  const resume = recentReads[0]
  const resumeEdit = info && resume && read(draftKey(info.id, resume.filePath))
  useEffect(() => {
    if (current && info && params.has("resume") && read(draftKey(info.id, current.filePath))) {
      history.replaceState(null, "", location.pathname)
      open("edit")
    }
  }, [current, info])
  const project = recentReads.find((n) => n.slug.startsWith("projects/"))
  const recent = dashboard && !searching
  const [, redraw] = useState(0)
  const prefs = preferences(info?.id)
  const devices = useSync(info, !params.has("quick"), setStars)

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
        if (result.external) setStars(readStars("compound.stars." + result.id))
        setWelcome(!read("compound.welcome." + result.id))
      })
      .catch(() => setStatus("Could not open notebook tools. Restart Compound to try again."))
  }, [])
  useEffect(() => {
    if (info && current) track(info.id, current, today)
    if (info && current)
      remember(
        "compound.visits." + info.id,
        JSON.stringify({ ...visits(info.id), [current.slug]: today }),
      )
  }, [info, current, today])
  useEffect(() => {
    if (!info) return
    const refresh = () => setDraftCount(draftsFor(info.id).length)
    refresh()
    function update(e: StorageEvent) {
      if (!e.key || e.key.startsWith(draftKey(info!.id, ""))) {
        refresh()
        if (dialog === "drafts") redraw((n) => n + 1)
      }
    }
    window.addEventListener("storage", update)
    return () => window.removeEventListener("storage", update)
  }, [info, dialog])
  function open(mode: string) {
    setDrawer(false)
    if (mode === "capture" && document.querySelector(".home-capture")) {
      modal.current?.close()
      requestAnimationFrame(() =>
        document.querySelector<HTMLTextAreaElement>(".home-capture textarea")?.focus(),
      )
      return
    }
    setDialog(mode)
  }
  function dismissWelcome() {
    setWelcome(false)
    if (info) remember("compound.welcome." + info.id, "done")
  }
  function focusSearch() {
    setDrawer(false)
    if (!input.current || !dashboard) open("palette")
    else
      requestAnimationFrame(() => {
        input.current?.focus()
        input.current?.scrollIntoView({ block: "center", behavior: "instant" })
      })
  }

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (dialog) return
      if (e.key === "Escape" && focused) {
        setFocused(false)
        return
      }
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
        open("palette")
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
      if (e.key === "t" && info) {
        e.preventDefault()
        open("tasks")
      }
      if (e.key === "c" && info) {
        e.preventDefault()
        open("capture")
      }
      if (e.key === "?") setDialog("help")
    }
    window.addEventListener("keydown", shortcut)
    return () => window.removeEventListener("keydown", shortcut)
  }, [dialog, drawer, info, focused])

  useEffect(() => {
    if (dialog) {
      modal.current?.showModal()
      modal.current?.scrollTo(0, 0)
    }
    if (drawer) panel.current?.focus()
    if (dialog === "capture") modal.current?.querySelector("textarea")?.focus()
    if (dialog === "tasks" && matchMedia("(pointer: fine)").matches)
      modal.current?.querySelector<HTMLInputElement>("[name=task]")?.focus()
    if (dialog === "palette" || dialog === "ask") modal.current?.querySelector("input")?.focus()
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
          window.dispatchEvent(new Event("compound-change"))
          try {
            localStorage.setItem(
              info?.external ? "compound.stars." + info.id : "compound.stars",
              JSON.stringify(next),
            )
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
      <Capture id={info.id} today={today} standalone done={() => {}} />
    ) : (
      <p role="status">{status || "Opening notebook…"}</p>
    )
  }
  const themeLabel = dark ? "Switch to light mode" : "Switch to dark mode"
  function canClose() {
    return (
      !modal.current?.querySelector("[data-unsaved]") ||
      confirm("This draft could not be stored. Close and lose your latest changes?")
    )
  }
  function close() {
    modal.current?.close()
  }
  function combine(items: Note[]) {
    select(items)
    open("combine")
  }
  const actions: [string, () => void][] = [
    [
      "New note",
      () => {
        dismissWelcome()
        open("new")
      },
    ],
    [
      "Search all notes",
      () => {
        close()
        focusSearch()
      },
    ],
    ["Home", () => location.assign(url)],
    ["Inbox", () => location.assign(url + "?collection=inbox")],
    ["Settings", () => open("settings")],
    ["Combine notes", () => combine(current ? [current] : [])],
    ["All notes", () => location.assign(url + "?view=all")],
    ["Starred notes", () => location.assign(url + "?view=starred")],
    ["Graph view", () => open("graph")],
    ["Weekly digest", () => open("week")],
    [current ? "Related notes" : "Rediscover", () => open("discover")],
    ["Ask your notebook", () => open("ask")],
    ["Use with AI", () => open("ai")],
    [
      themeLabel,
      () => {
        flipTheme()
        close()
      },
    ],
    ["Take a tour", () => open("tour")],
    ["Help & shortcuts", () => open("help")],
  ]
  if (info) {
    actions.push(
      ["Drafts", () => open("drafts")],
      ["Pair devices", () => open("pair")],
      ["Share a copy", () => open("share")],
      ["Storage & backup", () => open("storage")],
      ["Explore examples", () => open("sample")],
      ["Today", () => open("today")],
      ["Quick capture", () => open("capture")],
      ["Tasks", () => open("tasks")],
      ["Knowledge review", () => open("review")],
      ["Import & backup", () => open("tools")],
      ["Trash", () => open("trash")],
    )
    if (home && inbox.length) actions.push(["Review inbox", () => open("sort")])
    if (current?.filePath)
      actions.unshift(
        ["Edit note", () => open("edit")],
        ["Version history & trash", () => open("history")],
      )
  }
  if (current && collection === "projects")
    actions.push(["Project workspace", () => open("project")])
  if (current && innerWidth > 800)
    actions.push([
      focused ? "Exit focus mode" : "Focus mode",
      () => {
        setFocused(!focused)
        close()
      },
    ])
  return (
    <>
      {info && <Reminders id={info.id} notes={notes} url={url} />}
      {info && !dialog && <Undo id={info.id} url={url} current={current} />}
      {current && !dialog && <Preview notes={notes} />}
      {current &&
        context &&
        createPortal(
          <Connections notes={notes} current={current} url={url} open={open} />,
          context,
        )}
      {current &&
        meta &&
        createPortal(
          <>
            {collection === "projects" && (
              <button class="project-open" onClick={() => open("project")}>
                <Folder />
                Project workspace <ArrowRight />
              </button>
            )}
            {collection === "inbox" && info && <Move note={current} url={url} />}
            <div class="note-details">
              {typeof date === "number" && Number.isFinite(date) && (
                <time dateTime={current.date}>
                  <CalendarDays />
                  {format.format(date)}
                </time>
              )}
              {current.tags.map((t) => (
                <a href={url + "?tag=" + encodeURIComponent(t)}>#{t}</a>
              ))}
            </div>
          </>,
          meta,
        )}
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
          <button onClick={() => open("palette")}>
            <Search />
            Search<kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘ K" : "Ctrl K"}</kbd>
          </button>
          <div class="rail-space" />
          <a href={url} aria-current={dashboard ? "page" : undefined}>
            <House />
            Home
          </a>
          {(writable || counts.has("inbox")) && (
            <a
              href={url + "?collection=inbox"}
              aria-current={home && collection === "inbox" ? "page" : undefined}
            >
              <Inbox />
              Inbox<small>{counts.get("inbox") || ""}</small>
            </a>
          )}
          {writable && (
            <button aria-keyshortcuts="T" disabled={!info} onClick={() => open("tasks")}>
              <ListChecks />
              Tasks
            </button>
          )}
          <a href={url + "?view=all"} aria-current={view === "all" ? "page" : undefined}>
            <Files />
            Notes<small>{notes.length || ""}</small>
          </a>
          {!!notes.length && (
            <details open={(!!collection && collection !== "inbox") || view === "starred"}>
              <summary>
                Collections <ChevronRight />
              </summary>
              {stars.length > 0 && (
                <a
                  href={url + "?view=starred"}
                  aria-current={view === "starred" ? "page" : undefined}
                >
                  <Star />
                  Starred
                </a>
              )}
              {collections
                .filter((key) => key !== "inbox" && counts.has(key))
                .map((key) => {
                  const Icon = Object.hasOwn(icons, key) ? icons[key] : FolderOpen
                  return (
                    <a
                      href={url + "?collection=" + encodeURIComponent(key)}
                      aria-current={!current && collection === key ? "page" : undefined}
                    >
                      <Icon data-kind={key} />
                      <span>{label(key)}</span>
                      <small>{counts.get(key) || 0}</small>
                    </a>
                  )
                })}
            </details>
          )}
          {info && !!notes.length && <Smart notes={notes} url={url} id={info.id} />}
          {!!tags.size && (
            <details open={!!tag}>
              <summary>
                Tags <ChevronRight />
              </summary>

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
              <a href={url + "tags/"} class="tag">
                All tags <ChevronRight />
              </a>
            </details>
          )}
        </nav>
        {info && (
          <button class="help protection" onClick={() => open("storage")}>
            <ShieldCheck />
            {info.backupWarning
              ? "Check backup"
              : info.lastBackup
                ? "Backup · " +
                  new Date(info.lastBackup).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })
                : "Storage & backup"}
          </button>
        )}
        {devices.state && (
          <button class="help" onClick={() => open("pair")}>
            {devices.state.paused
              ? "Sync paused"
              : devices.busy
                ? "Syncing…"
                : devices.conflict
                  ? "Review changes"
                  : devices.status && devices.status !== "Synced"
                    ? "Check sync"
                    : "Devices synced"}
          </button>
        )}
        <button class="help" onClick={() => open("settings")}>
          <Settings />
          Settings & tools
        </button>
      </aside>
      <header inert={drawer} class={focused ? "focused" : ""}>
        <button
          ref={toggle}
          class="icon"
          title="Toggle sidebar"
          aria-label="Toggle sidebar"
          onClick={() => {
            if (focused) {
              setFocused(false)
              return
            }
            if (matchMedia("(max-width: 800px)").matches) setDrawer(true)
            else {
              document.body.classList.toggle("collapsed")
            }
          }}
        >
          <PanelLeft />
        </button>
        <span class="crumb">
          {current ? (
            <>
              <a href={url + "?collection=" + encodeURIComponent(collection!)}>{heading}</a>
              <span>/</span>
              <b>{current.title}</b>
            </>
          ) : (
            heading
          )}
        </span>
        <div class="actions">
          {(!dashboard || info) && (
            <button
              class="icon"
              title="Search all notes"
              aria-label="Search all notes"
              onClick={focusSearch}
            >
              <Search />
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
          {current && info && current.filePath && (
            <button
              class="icon history"
              title="Version history and trash"
              aria-label="Version history and trash"
              onClick={() => open("history")}
            >
              <History />
            </button>
          )}
          {current && star(current)}
          {current && (
            <button
              class="icon focus-toggle"
              aria-label={focused ? "Exit focus mode" : "Focus mode"}
              title={focused ? "Exit focus mode" : "Focus mode"}
              onClick={() => setFocused(!focused)}
            >
              {focused ? <Minimize2 /> : <Maximize2 />}
            </button>
          )}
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
            <h1>
              {!dashboard ? (
                heading
              ) : searching ? (
                "Search"
              ) : !notes.length ? (
                "Your notebook"
              ) : (
                <>
                  Good{" "}
                  <em>
                    {new Date().getHours() < 12
                      ? "morning"
                      : new Date().getHours() < 18
                        ? "afternoon"
                        : "evening"}
                  </em>
                </>
              )}
            </h1>
            <p>
              {dashboard
                ? !status && !notes.length
                  ? "A private space for your ideas."
                  : new Date(today).toLocaleDateString(undefined, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      timeZone: "UTC",
                    })
                : filtered.length + " note" + (filtered.length === 1 ? "" : "s")}
            </p>
          </section>
          {recent && info && (
            <Capture
              inline
              ask={(text) => {
                questionFor(text)
                open("ask")
              }}
              id={info.id}
              today={today}
              done={dismissWelcome}
            />
          )}
          {(!dashboard || !writable || searching || params.has("search")) && (
            <div class="searchbox">
              <Search />
              <input
                type="text"
                ref={input}
                value={query}
                placeholder={
                  dashboard ? "Search notes, dates or #tags…" : "Search within " + heading + "…"
                }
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
          )}
          {period?.start && (
            <p class="period">
              Note dates · {period.start}
              {period.start !== period.end ? " to " + period.end : ""}
              {period.query ? " · " + period.query : ""}
            </p>
          )}
          {collection === "inbox" && info && !searching && (
            <div class="inbox-actions">
              <button class="inbox-add" onClick={() => open("capture")}>
                <Plus />
                Capture a thought
              </button>
              {!!inbox.length && (
                <button class="inbox-add" onClick={() => open("sort")}>
                  Review inbox
                  <ArrowRight />
                </button>
              )}
            </div>
          )}
          {info?.backupWarning && <p role="alert">{info.backupWarning}</p>}
          {recent && welcome && info && (
            <section class="welcome">
              <button class="icon dismiss" aria-label="Dismiss welcome" onClick={dismissWelcome}>
                <X />
              </button>
              <h2>Start here</h2>
              <p>
                Save a thought above, write a longer note or explore a sample notebook. Your files
                stay on this computer.
              </p>
              <div>
                <button
                  class="primary"
                  onClick={() => {
                    dismissWelcome()
                    open("new")
                  }}
                >
                  Start writing
                </button>
                <button onClick={() => open("import")}>Import notes</button>
                <button onClick={() => open("sample")}>Explore examples</button>
                <button onClick={() => open("restore")}>Restore a backup</button>
                {!!info.examples && <button onClick={() => setDialog("fresh")}>Start fresh</button>}
              </div>
            </section>
          )}
          {recent && prefs.agenda && info && (!welcome || !!notes.length) && (
            <Agenda {...{ notes, today, url, open }} />
          )}
          {recent && prefs.resume && resume && !welcome && (
            <div class="pick-up">
              <span>Continue writing</span>
              <a href={url + resume.slug + (resumeEdit ? "?resume" : "")}>
                {resumeEdit ? <Pencil /> : <FileText />}
                {resume.title}
              </a>
              {project && project !== resume && (
                <a href={url + project.slug}>
                  <Folder />
                  {project.title}
                </a>
              )}
            </div>
          )}
          {recent && draftCount > 0 && (
            <button class="resume" onClick={() => open("drafts")}>
              <Pencil /> Drafts · {draftCount} <ArrowRight />
            </button>
          )}
          {recent && prefs.week && !welcome && (
            <p class="week-stat">
              Last 7 days ·{" "}
              {
                notes.filter(
                  (n) =>
                    n.date &&
                    n.date.slice(0, 10) <= today &&
                    Date.parse(n.date.slice(0, 10)) > Date.parse(today) - 7 * 86400000,
                ).length
              }{" "}
              dated notes
            </p>
          )}
          {recent && prefs.review && !status && !welcome && !!notes.length && (
            <Highlights {...{ notes, stars, today, url, open }} id={info?.id} />
          )}
          {!(recent && welcome && !notes.length && !status) && (
            <>
              <div class="list-head">
                <h2>{recent ? "Recent notes" : searching ? "Search results" : "Notes"}</h2>
                {results.length >= 2 && !recent && (
                  <button
                    class="subtle"
                    onClick={() => combine(results.length <= 10 ? results : [])}
                  >
                    <Layers />
                    Combine notes
                  </button>
                )}
                {recent && (
                  <a href={url + "?view=all"}>
                    View all <ArrowRight />
                  </a>
                )}
              </div>
              <section class="rows" aria-live="polite">
                {results.slice(0, recent ? 4 : limit).map((note, index) => {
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
                          <strong>
                            <SearchText text={note.title} terms={hits[index]?.terms ?? []} />
                          </strong>
                          <span>
                            <SearchText
                              text={
                                kind === "inbox" && note.content.trim() === note.title
                                  ? "Inbox · Quick capture"
                                  : note.content || label(kind)
                              }
                              terms={hits[index]?.terms ?? []}
                              excerpt
                            />
                          </span>
                        </span>
                        {typeof date === "number" && Number.isFinite(date) && (
                          <time dateTime={note.date}>{format.format(date)}</time>
                        )}
                      </a>
                      {collection === "inbox" && info && <Move note={note} url={url} />}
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
                          : collection === "inbox"
                            ? "Your inbox is clear. Capture a thought now and organize it later."
                            : "Use New note to add your first entry.")}
                  </div>
                )}
              </section>
            </>
          )}
          {!recent && results.length > limit && (
            <button class="more" onClick={() => setLimit(limit + 50)}>
              Show more
            </button>
          )}
        </main>
      )}
      <dialog
        class={
          dialog === "graph"
            ? "graph-dialog"
            : dialog === "new" || dialog === "edit"
              ? "write-dialog"
              : ""
        }
        ref={modal}
        aria-labelledby="dialog-title"
        onCancel={(e) => {
          if (!modal.current?.querySelector(".focus-writing") && !canClose()) e.preventDefault()
        }}
        onClose={() => {
          questionFor("")
          setDialog("")
          setClip(undefined)
          setDraftSlot(undefined)
        }}
      >
        <button
          class="icon dismiss"
          aria-label="Close"
          onClick={() => {
            if (canClose()) close()
          }}
        >
          <X />
        </button>
        {dialog === "sort" && info && <InboxReview notes={inbox} url={url} done={close} />}
        {dialog === "capture" && info && (
          <Capture
            id={info.id}
            today={today}
            clip={clip}
            done={() => {
              dismissWelcome()
              close()
            }}
          />
        )}
        {dialog === "tasks" && <Tasks notes={notes} url={url} id={info?.id} />}
        {dialog === "combine" && (
          <Combine
            notes={notes}
            initial={chosen}
            local={!!info}
            today={today}
            done={() => {
              close()
              if (!home) location.assign(url)
            }}
          />
        )}
        {dialog === "review" && info && (
          <Review notes={notes} today={today} id={info.id} url={url} />
        )}
        {dialog === "project" && current && (
          <Project project={current} notes={notes} url={url} local={!!info} combine={combine} />
        )}
        {dialog === "preferences" && info && (
          <Customize id={info.id} update={() => redraw((n) => n + 1)} />
        )}
        {dialog === "pair" && info && <Pairing link={devices} notes={notes} />}
        {dialog === "share" && info && <Sharing notes={notes} current={current} />}
        {dialog === "storage" && info && (
          <Storage
            open={open}
            url={url}
            onBackup={(lastBackup) => setInfo({ ...info, lastBackup, backupWarning: undefined })}
          />
        )}
        {dialog === "sample" && (
          <Sample
            start={() => {
              dismissWelcome()
              open("new")
            }}
          />
        )}
        {dialog === "drafts" && info && (
          <Drafts
            id={info.id}
            notes={notes}
            start={() => open("new")}
            resume={(draft, copy) => {
              dismissWelcome()
              setDraftSlot(draft)
              open(draft.file && !copy ? "edit" : "new")
            }}
          />
        )}
        {dialog === "settings" && (
          <section class="settings">
            <h2 id="dialog-title">Settings & tools</h2>
            {info && <Undo id={info.id} url={url} current={current} inline />}
            {info &&
              current &&
              current.filePath?.split("/").length === 2 &&
              ["notes", "inbox", "areas", "projects", "resources", "archive"].includes(
                collection!,
              ) && (
                <div class="move-setting">
                  <FolderInput />
                  Move note
                  <Move note={current} url={url} />
                </div>
              )}
            <button onClick={flipTheme}>
              {dark ? <Sun /> : <Moon />}
              {themeLabel}
            </button>
            {info && (
              <button onClick={() => open("preferences")}>
                <Settings />
                Personalize Compound
              </button>
            )}
            {info && (
              <button onClick={() => open("drafts")}>
                <FilePenLine /> Drafts
              </button>
            )}
            {info && (
              <button onClick={() => open("pair")}>
                <Link2 />
                Pair devices
              </button>
            )}
            {info && (
              <button onClick={() => open("share")}>
                <Share2 />
                Share a copy
              </button>
            )}
            <button onClick={() => combine(current ? [current] : [])}>
              <Layers />
              Combine notes
            </button>
            {info && (
              <button onClick={() => open("review")}>
                <BookOpen />
                Knowledge review
              </button>
            )}
            <button onClick={() => open("discover")}>
              <History />
              {current ? "Related notes" : "Rediscover"}
            </button>
            <button onClick={() => open("graph")}>
              <Share2 />
              Graph view
            </button>
            <button onClick={() => open("ask")}>
              <BookOpen />
              Ask notebook
            </button>
            <button onClick={() => open("ai")}>
              <Sparkles />
              Use with AI
            </button>
            {info && (
              <button onClick={() => open("storage")}>
                <ShieldCheck />
                Storage & backup
              </button>
            )}
            {info && (
              <button onClick={() => open("tools")}>
                <FolderInput />
                Import & backup
              </button>
            )}
            <button onClick={() => open("help")}>
              <CircleHelp />
              Help & shortcuts<kbd>?</kbd>
            </button>
          </section>
        )}
        {dialog === "palette" && (
          <Palette semantic={!!info && prefs.semantic} {...{ url, notes, actions }} />
        )}
        {dialog === "tour" && (
          <Tour
            finish={() => {
              dismissWelcome()
              open("new")
            }}
          />
        )}
        {dialog === "ask" && <Ask initial={question} {...{ notes, url, writable }} />}
        {(dialog === "history" || dialog === "trash") && info && (
          <Recovery file={dialog === "history" ? current?.filePath : undefined} url={url} />
        )}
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
            file={dialog === "edit" ? (draftSlot?.file ?? current?.filePath) : undefined}
            slot={draftSlot}
          />
        )}
        {["tools", "fresh", "import", "restore"].includes(dialog) && info && (
          <Notebook
            trash={() => open("trash")}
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
            <button class="subtle" onClick={() => open("tour")}>
              Take a tour <ArrowRight />
            </button>
            <p>
              Use Ctrl or ⌘ with K to find notes and actions. Type &gt; for commands only. Save a
              search under Smart collections using #tags or in:projects.
            </p>
            <p>
              Press C for Quick capture. Paste a screenshot, URL or text and save to Inbox. Move a
              capture when you’re ready. Try “notes from last week about writing” in search.
            </p>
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
            {writable && (
              <>
                <h3>
                  Plan your day <kbd>T</kbd>
                </h3>
                <p>
                  Open Tasks and press Enter to add a task to today’s note. Choose the calendar to
                  set a due date. You can also add tasks in a project workspace.
                </p>
              </>
            )}
            <h3>Rediscover</h3>
            <p>
              Open Settings & tools for your knowledge review, graph and suggested links. Open
              Weekly digest on Home for the last seven days.
              {writable ? " Choose Today to add an entry to your daily note." : ""}
            </p>
            <h3>Use with AI</h3>
            <p>
              Choose <strong>Use with AI</strong> under Settings & tools to prepare a prompt for any
              chat app. Only selected notes are included. Review the text before sharing it.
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
