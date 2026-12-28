import { recommended } from "./platform"
import { render } from "preact"
import { useEffect, useRef, useState } from "preact/hooks"
import {
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Files,
  Maximize2,
  Menu,
  Moon,
  MousePointer2,
  PanelLeft,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  SquarePen,
  Star,
  Sun,
  X,
} from "lucide-preact"
import { matches, type Note } from "../quartz/compound/library"
import { connections } from "../quartz/compound/discovery"
import { connected, initial, linkPattern, makeNote, slugify } from "./model"

// Download links must always target a published release.
const version = "0.5.0"

const repo = "https://github.com/Kazu-Labs/compound"
const downloads = [
  ["Mac · Apple silicon", "DMG", "mac-arm64.dmg"],
  ["Mac · Intel", "DMG", "mac-x64.dmg"],
  ["Windows · x64", "EXE", "win-x64.exe"],
  ["Debian or Ubuntu · x64", "DEB", "linux-amd64.deb"],
  ["Linux · x64", "AppImage", "linux-x86_64.AppImage"],
  ["Browser edition", "ZIP", "Compound.zip"],
]
const stops = [
  { page: initial[0].slug, caption: "Follow “Morning pages” back to the original journal entry." },
  { page: initial[1].slug, caption: "Backlinks show where this entry has been used." },
  { page: "Graph view", caption: "The graph reveals a connection to “The quiet mile”." },
  { page: initial[5].slug, caption: "One line from the journal became the opening of an essay." },
]
const views = ["All notes", "Starred", "Graph view", "Search", "Related notes"]
const start = initial[0].slug
const formatDate = (note: Note) =>
  new Date(note.date!).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
  })
const titleOf = (notes: Note[], slug: string) => notes.find((n) => n.slug === slug)?.title || slug

function MapView({
  notes,
  focus,
  go,
  small = false,
  cue = false,
}: {
  notes: Note[]
  focus: Note
  go: (slug: string) => void
  small?: boolean
  cue?: boolean
}) {
  const neighbors = notes.filter((n) => connected(focus, n))
  const [page, setPage] = useState(0)
  const current = page * 4 >= neighbors.length ? 0 : page
  const others = neighbors.slice(current * 4, current * 4 + 4)
  const coords = [
    [50, 47],
    [24, 14],
    [78, 21],
    [24, 75],
    [77, 81],
  ]
  const points = [focus, ...others].map((note, i) => ({ note, x: coords[i][0], y: coords[i][1] }))
  if (!others.length)
    return <p class="empty">Use [[note title]] in the editor to connect this note.</p>
  return (
    <>
      <div class={small ? "map mini" : "map large"}>
        <svg width="100%" height="100%" aria-hidden="true">
          {points.flatMap((a, i) =>
            points
              .slice(i + 1)
              .filter((b) => connected(a.note, b.note))
              .map((b) => <line x1={a.x + "%"} y1={a.y + "%"} x2={b.x + "%"} y2={b.y + "%"} />),
          )}
        </svg>
        {points.map(({ note, x, y }, i) => (
          <button
            class={"point p" + i + (cue && note === initial[5] ? " cue" : "")}
            style={{ left: x + "%", top: y + "%" }}
            onClick={() => go(note.slug)}
            title={note.title}
          >
            <i />
            <span>{note.title}</span>
          </button>
        ))}
      </div>
      {neighbors.length > 4 && (
        <button
          class="text"
          onClick={() => setPage((current + 1) % Math.ceil(neighbors.length / 4))}
        >
          More connections <ArrowRight />
        </button>
      )}
    </>
  )
}

function App() {
  const [dark, theme] = useState(false)
  const [notes, saveNotes] = useState(initial)
  const [stars, star] = useState([start, initial[1].slug])
  const [stack, navigate] = useState([start])
  const [pos, seek] = useState(0)
  const [hidden, hide] = useState(false)
  const [drawer, show] = useState(false)
  const [suggested, recommend] = useState("")
  useEffect(() => {
    const ua = (
      navigator as Navigator & {
        userAgentData?: {
          platform: string
          getHighEntropyValues: (
            keys: string[],
          ) => Promise<{ architecture: string; bitness: string }>
        }
      }
    ).userAgentData
    if (ua)
      ua.getHighEntropyValues(["architecture", "bitness"])
        .then(({ architecture, bitness }) => {
          if (bitness === "64") recommend(recommended(ua.platform, architecture))
        })
        .catch(() => {})
  }, [])
  const [download, modal] = useState(false)
  const [draft, edit] = useState<Note | null>(null)
  const [error, fail] = useState("")
  const [query, search] = useState("")
  const [tour, watch] = useState(-1)
  const [paused, pause] = useState(false)
  const [intro, resetIntro] = useState(0)
  const [finished, finish] = useState(false)
  const clock = useRef({ step: -1, ms: 6000 })
  const [expanded, expand] = useState(false)
  const main = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const inTour = tour >= 0
  const data = inTour ? initial : notes
  const current = inTour ? stops[tour].page : stack[pos]
  const fallback =
    stack
      .slice(0, pos + 1)
      .reverse()
      .find((s) => !views.includes(s)) || start
  const focus =
    data.find(
      (n) => n.slug === (views.includes(current) ? (inTour ? initial[1].slug : fallback) : current),
    ) || data[0]
  const active = !views.includes(current)
  const backlinks = data.filter((n) => n !== focus && n.links.includes(focus.slug))
  const related = connections(data, focus)
  const starred = stars.includes(focus.slug)
  function go(slug: string, q = "") {
    if (inTour) return
    show(false)
    edit(null)
    search(q)
    if (slug === current) {
      main.current?.scrollTo(0, 0)
      return
    }
    navigate([...stack.slice(0, pos + 1), slug])
    seek(pos + 1)
  }
  function begin(n?: Note) {
    fail("")
    show(false)
    edit(n || makeNote("", "", "", 0))
  }
  function reset() {
    if (
      notes !== initial &&
      !confirm("Reset this sample notebook? Your changes in this demo will be lost.")
    )
      return
    saveNotes(initial)
    star([start, initial[1].slug])
    navigate([start])
    seek(0)
    edit(null)
    show(false)
    hide(false)
    search("")
    resetIntro(intro + 1)
  }
  function play() {
    if (draft || inTour) return
    show(false)
    pause(false)
    finish(false)
    watch(0)
    requestAnimationFrame(() => {
      const box = stage.current!.getBoundingClientRect()
      if (box.bottom > innerHeight || box.top < 0)
        stage.current!.scrollIntoView({
          block: "start",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
        })
    })
  }
  useEffect(() => {
    if (clock.current.step !== tour) clock.current = { step: tour, ms: 6000 }
    if (!inTour || paused || download || finished) return
    const now = performance.now()
    const timer = setTimeout(() => (tour < 3 ? watch(tour + 1) : finish(true)), clock.current.ms)
    return () => {
      clearTimeout(timer)
      clock.current.ms = Math.max(0, clock.current.ms - (performance.now() - now))
    }
  }, [tour, paused, download, finished])
  useEffect(() => {
    if (download) dialog.current?.showModal()
    else dialog.current?.close()
  }, [download])
  useEffect(() => {
    main.current?.scrollTo(0, 0)
    const list = stage.current?.querySelector<HTMLElement>(".notelist")
    const row = list?.querySelector<HTMLElement>(".selected")
    if (list && row) {
      const top = row.offsetTop
      if (top < list.scrollTop || top + row.offsetHeight > list.scrollTop + list.clientHeight)
        list.scrollTop = Math.max(0, top - 2 * (row.offsetHeight + 2))
    }
    if (current === "Search" && !draft)
      main.current?.querySelector("input")?.focus({ preventScroll: true })
    if (draft) main.current?.querySelector("input")?.focus({ preventScroll: true })
  }, [current, !!draft, inTour, intro])
  useEffect(() => {
    const closeDrawer = () => {
      if (innerWidth > 900) show(false)
    }
    window.addEventListener("resize", closeDrawer)
    function keys(e: KeyboardEvent) {
      if (download) return
      if (e.key === "Escape") {
        if (drawer) show(false)
        else if (inTour) watch(-1)
        else if (expanded) expand(false)
        else if (current === "Search" && !draft) seek(Math.max(0, pos - 1))
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && !draft && !inTour) {
        e.preventDefault()
        go("Search")
      }
    }
    window.addEventListener("keydown", keys)
    return () => {
      window.removeEventListener("keydown", keys)
      window.removeEventListener("resize", closeDrawer)
    }
  })
  function inline(text: string) {
    return text.split(linkPattern).map((piece, i) => {
      if (i % 2 === 0) return piece
      const note = data.find(
        (n) => n.slug === slugify(piece) || slugify(n.title) === slugify(piece),
      )
      if (!note) return "[[" + piece + "]]"
      return (
        <button
          class={"wikilink" + (tour === 0 && note === initial[1] ? " cue" : "")}
          onClick={() => go(note.slug)}
        >
          {note.title}
        </button>
      )
    })
  }
  function list(items: Note[], reasons?: string[]) {
    return items.length ? (
      items.map((n, i) => (
        <button class="result" onClick={() => go(n.slug)}>
          <FileText />
          <span>
            <b>{n.title}</b>
            <small>{reasons?.[i] || n.content.replaceAll(/\[\[|\]\]/g, "")}</small>
          </span>
          <ChevronRight />
        </button>
      ))
    ) : (
      <p class="empty">
        {current === "Search"
          ? "No matches. Try “coffee” or #writing."
          : current === "Starred"
            ? "Star a note to find it here."
            : "No suggestions for this note yet."}
      </p>
    )
  }
  function editor(note: Note) {
    return (
      <form
        class="editor"
        onSubmit={(e) => {
          e.preventDefault()
          const fields = new FormData(e.currentTarget)
          const title = String(fields.get("title")).trim(),
            key = slugify(title)
          if (
            !key ||
            views.includes(title) ||
            notes.some((n) => n !== note && (n.slug === key || slugify(n.title) === key))
          )
            return fail("Choose a unique note title.")
          const body = String(fields.get("body"))
            .trim()
            .replace(linkPattern, (raw, text: string) => {
              const found = notes.find((n) => slugify(n.title) === slugify(text))
              return found && slugify(found.title) !== found.slug ? "[[" + found.slug + "]]" : raw
            })
          if (!body) return fail("Write something before saving.")
          const updated = makeNote(title, String(fields.get("tags")), body, 0, note.slug || key)
          updated.date = new Date().toISOString()

          saveNotes([updated, ...notes.filter((n) => n !== note)])
          go(updated.slug)
        }}
      >
        <input
          aria-label="Note title"
          name="title"
          defaultValue={note.title}
          placeholder="Note title"
          maxLength={64}
          required
        />
        <input
          aria-label="Tags"
          name="tags"
          defaultValue={note.tags.join(", ")}
          placeholder="Tags, separated by commas"
        />
        <textarea
          aria-label="Note body"
          name="body"
          defaultValue={note.content}
          placeholder="Write an idea. Link to another note with [[Morning pages]]."
          required
        />
        <div class="choices">
          {data
            .filter((n) => n !== note)
            .map((n) => (
              <button
                type="button"
                onClick={(e) => {
                  const area = e.currentTarget.form!.querySelector("textarea")!
                  area.setRangeText(
                    "[[" + (slugify(n.title) === n.slug ? n.title : n.slug) + "]]",
                    area.selectionStart,
                    area.selectionEnd,
                    "end",
                  )
                  area.focus()
                }}
              >
                <Plus />
                {n.title}
              </button>
            ))}
        </div>
        <div class="actions">
          <span role="status">{error || "Only in this demo"}</span>
          <button type="button" onClick={() => edit(null)}>
            Cancel
          </button>
          <button class="solid">
            <Check /> Save note
          </button>
        </div>
      </form>
    )
  }
  function rail() {
    return (
      <aside class="rail">
        <div class="label">
          Connections
          <button aria-label="Open graph" title="Open graph" onClick={() => go("Graph view")}>
            <Maximize2 />
          </button>
        </div>
        <MapView key={focus.slug} notes={data} focus={focus} go={go} small />
        <div class={"backs" + (tour === 1 ? " cue" : "")}>
          <div class="label">
            Backlinks <span>{backlinks.length}</span>
          </div>
          {backlinks.map((n) => (
            <button onClick={() => go(n.slug)}>
              <FileText />
              {n.title}
            </button>
          ))}
          {!backlinks.length && <small>No incoming links yet.</small>}
        </div>
        <button class="related" onClick={() => go("Related notes")}>
          <Sparkles />
          Related notes
          <ChevronRight />
        </button>
      </aside>
    )
  }
  function view() {
    if (draft) return editor(draft)
    if (!active)
      return (
        <section class="listing">
          <h2>{current}</h2>
          {current === "Graph view" ? (
            <>
              <select
                aria-label="Center graph on"
                value={focus.slug}
                onChange={(e) => {
                  navigate([...stack.slice(0, pos), e.currentTarget.value, "Graph view"])
                  seek(pos + 1)
                }}
              >
                {data.map((n) => (
                  <option value={n.slug}>{n.title}</option>
                ))}
              </select>
              <MapView key={focus.slug} notes={data} focus={focus} go={go} cue={inTour} />
            </>
          ) : current === "Search" ? (
            <>
              <input
                type="search"
                aria-label="Search notes"
                value={query}
                onInput={(e) => search(e.currentTarget.value)}
                placeholder="Search for a word or #tag"
              />
              {list(matches(data, query))}
            </>
          ) : current === "Related notes" ? (
            <>
              <p>
                Suggestions for <b>{focus.title}</b>
              </p>
              {list(
                related.map((p) => p.to),
                related.map((p) => p.reason),
              )}
            </>
          ) : (
            list(current === "Starred" ? data.filter((n) => stars.includes(n.slug)) : data)
          )}
        </section>
      )
    return (
      <>
        <article key={focus.slug}>
          <h2>{focus.title}</h2>
          <div class="meta">
            <CalendarDays />
            {formatDate(focus)}
            {focus.tags.length > 0 && <span />}
            {focus.tags.map((t) => (
              <button onClick={() => go("Search", "#" + t)}>#{t}</button>
            ))}
          </div>
          {focus.content
            .split(/\n+/g)
            .map((para) =>
              para.startsWith("> ") ? (
                <blockquote>{inline(para.slice(2))}</blockquote>
              ) : para.startsWith("## ") ? (
                <h3>{inline(para.slice(3))}</h3>
              ) : (
                <p>{inline(para)}</p>
              ),
            )}
          <div class="compactLinks">{rail()}</div>
        </article>
        <div class="wideLinks">{rail()}</div>
      </>
    )
  }
  const editing = !!draft
  const sidebar = (
    <aside class="sidebar">
      <div class="window">
        <i />
        <i />
        <i />
        <button
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
          onClick={() => {
            if (!drawer) hide(true)
            show(false)
          }}
        >
          <PanelLeft />
        </button>
      </div>
      <nav>
        <button onClick={() => go("Search")}>
          <Search />
          Search<kbd>{/Mac/.test(navigator.platform) ? "⌘" : "Ctrl"} K</kbd>
        </button>
        <button onClick={() => go("All notes")}>
          <Files />
          All notes
        </button>
        <button onClick={() => go("Starred")}>
          <Star />
          Starred
        </button>
        <button class={current === "Graph view" ? "selected" : ""} onClick={() => go("Graph view")}>
          <Share2 />
          Graph view
        </button>
      </nav>
      <div class="label">
        Notes
        <button aria-label="Create a note" title="Create a note" onClick={() => begin()}>
          <Plus />
        </button>
      </div>
      <div class="notelist">
        {data.map((n) => (
          <button
            onClick={() => go(n.slug)}
            key={n.slug}
            class={n.slug === current ? "selected" : ""}
          >
            <FileText />
            <span>{n.title}</span>
          </button>
        ))}
      </div>
      <button class="new" onClick={() => begin()}>
        <SquarePen />
        New note
      </button>
    </aside>
  )
  return (
    <>
      <div class={"canvas" + (dark ? " dark" : "") + (expanded ? " expanded" : "")}>
        <header>
          <div class="brand">
            <svg width="32" height="32" viewBox="0 0 36 36" fill="currentColor" aria-hidden="true">
              <path d="M18 1 35 10 18 19 1 10Z M1 13l17 9 17-9v5l-17 9L1 18Z M1 21l17 9 17-9v5l-17 9L1 26Z" />
            </svg>
            Compound
          </div>
          <div class="tools">
            <a href={repo} target="_blank" rel="noopener noreferrer">
              GitHub <ArrowUpRight />
            </a>
            <button
              aria-label={dark ? "Light mode" : "Dark mode"}
              title={dark ? "Light mode" : "Dark mode"}
              onClick={() => theme(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button class="solid" onClick={() => modal(true)}>
              <Download />
              Download
            </button>
          </div>
        </header>
        <main>
          <div class="intro">
            <h1>
              Your notes, <em>connected.</em>
            </h1>
            <p>Link ideas, rediscover old notes, and keep your Markdown files on your device.</p>
          </div>
          <div ref={stage} class="stage">
            {!inTour ? (
              <div class="mode">
                <span>
                  <MousePointer2 />
                  Interactive demo
                </span>
                <button disabled={editing} onClick={play}>
                  <Play fill="currentColor" />
                  Watch tour <small>0:24</small>
                </button>
              </div>
            ) : (
              <div class="tour">
                <i
                  key={tour}
                  style={{ animationPlayState: paused || download ? "paused" : "running" }}
                />
                <div class="steps">
                  <button
                    disabled={tour === 0}
                    aria-label="Previous step"
                    onClick={() => {
                      finish(false)
                      watch(tour - 1)
                    }}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    aria-label={finished ? "Replay" : paused ? "Resume" : "Pause"}
                    onClick={() => {
                      if (finished) {
                        watch(0)
                        finish(false)
                      } else pause(!paused)
                    }}
                  >
                    {finished ? <RotateCcw /> : paused ? <Play /> : <Pause />}
                  </button>
                  <button
                    disabled={tour === 3}
                    aria-label="Next step"
                    onClick={() => watch(tour + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
                <span aria-live="polite">
                  <b>{tour + 1} / 4</b> {stops[tour].caption}
                </span>
                <button
                  class="exit"
                  aria-label="Exit tour"
                  title="Exit tour"
                  onClick={() => watch(-1)}
                >
                  <X />
                </button>
              </div>
            )}
            <div
              class={
                "notebook" +
                (hidden && !inTour ? " hidden" : "") +
                (drawer ? " drawer" : "") +
                (inTour ? " playing step" + tour : "")
              }
              inert={inTour}
            >
              {drawer && (
                <button class="scrim" aria-label="Close navigation" onClick={() => show(false)} />
              )}
              <div class="sideWrap" inert={editing}>
                {sidebar}
              </div>
              <div class="page" inert={drawer}>
                <div class="bar">
                  {!draft && (
                    <>
                      <button
                        class="hamburger"
                        aria-label="Open navigation"
                        onClick={() => {
                          hide(false)
                          show(true)
                        }}
                      >
                        <Menu />
                      </button>
                      <button class="reopen" aria-label="Show sidebar" onClick={() => hide(false)}>
                        <PanelLeft />
                      </button>
                      <button disabled={!pos} aria-label="Back" onClick={() => seek(pos - 1)}>
                        <ChevronLeft />
                      </button>
                      <button
                        disabled={pos >= stack.length - 1}
                        aria-label="Forward"
                        onClick={() => seek(pos + 1)}
                      >
                        <ChevronRight />
                      </button>
                      <span class="crumb">
                        <button onClick={() => go("All notes")}>Notebook</button>
                        <span>/</span>
                        <b>{titleOf(data, current)}</b>
                      </span>
                      {active && (
                        <>
                          <button
                            class={starred ? "favorite" : ""}
                            aria-label={starred ? "Unstar note" : "Star note"}
                            title={starred ? "Unstar note" : "Star note"}
                            onClick={() =>
                              star(
                                starred
                                  ? stars.filter((s) => s !== focus.slug)
                                  : [...stars, focus.slug],
                              )
                            }
                          >
                            <Star fill={starred ? "currentColor" : "none"} />
                          </button>
                          <button
                            onClick={() => begin(focus)}
                            aria-label="Edit note"
                            title="Edit note"
                          >
                            <Pencil />
                          </button>
                        </>
                      )}
                    </>
                  )}
                  {draft && <span class="crumb">{draft.slug ? "Edit note" : "New note"}</span>}
                  <button
                    aria-label={expanded ? "Exit full screen" : "Full screen"}
                    title={expanded ? "Exit full screen" : "Full screen"}
                    onClick={() => expand(!expanded)}
                  >
                    {expanded ? <X /> : <Maximize2 />}
                  </button>
                </div>
                <div ref={main} class="reading">
                  {view()}
                </div>
              </div>
            </div>
            {!inTour ? (
              <footer>
                <span>Sample notebook · Edits reset on refresh.</span>
                <button disabled={editing} onClick={reset}>
                  <RotateCcw />
                  Reset demo
                </button>
              </footer>
            ) : (
              <footer>
                <button onClick={() => watch(-1)}>
                  Explore the notebook <ArrowRight />
                </button>
              </footer>
            )}
          </div>
        </main>
        <dialog
          aria-labelledby="downloads"
          ref={dialog}
          onCancel={() => modal(false)}
          onClick={(e) => {
            if (e.target === dialog.current) modal(false)
          }}
        >
          <section>
            <button aria-label="Close" class="close" onClick={() => modal(false)}>
              <X />
            </button>
            <h2 id="downloads">Download Compound</h2>
            <p>Version {version} · Free and open source</p>
            {[...downloads]
              .sort((a, b) => Number(b[2] === suggested) - Number(a[2] === suggested))
              .map(([label, ext, file]) => (
                <a
                  href={
                    repo +
                    `/releases/download/v${version}/` +
                    (ext === "ZIP" ? "" : `Compound-${version}-`) +
                    file
                  }
                >
                  <ArrowDownToLine />
                  {label}
                  <small>
                    {file === suggested ? "Recommended · " : ""}
                    {ext}
                  </small>
                </a>
              ))}
            <p>
              Desktop builds are unsigned. If your device blocks installation, keep security
              protections on and try the browser edition.
            </p>
            <a
              href={repo + "#download-compound-v" + version.replaceAll(".", "")}
              target="_blank"
              rel="noopener noreferrer"
            >
              Installation guide <ArrowUpRight />
            </a>
          </section>
        </dialog>
      </div>
    </>
  )
}
render(<App />, document.querySelector("#demo")!)
