import { useState } from "preact/hooks"
import { ChevronRight, FileText, Maximize2, Sparkles } from "lucide-preact"
import { collectionOf, type Note } from "./library"

type Props = { notes: Note[]; current?: Note; url: string }
function linked(a: Note, b: Note) {
  return a.links.includes(b.slug) || b.links.includes(a.slug)
}

// Keep node labels inside the frame. The reader shows four neighbors at a time.
function NoteMap({ notes, current, url, compact = false }: Props & { compact?: boolean }) {
  const corners = [
    [24, 14],
    [76, 19],
    [24, 75],
    [76, 80],
  ]
  const points = notes.map((note, i) => {
    const angle = (i * 2 * Math.PI) / notes.length - Math.PI / 2
    const [x, y] = compact ? corners[i] : [50 + 34 * Math.cos(angle), 47 + 36 * Math.sin(angle)]
    return { note, x, y }
  })
  if (current) points.push({ note: current, x: 50, y: compact ? 46 : 47 })
  return (
    <div class={compact ? "map mini" : "map"}>
      <svg width="100%" height="100%" aria-hidden="true">
        {points.flatMap((a, i) =>
          points
            .slice(i + 1)
            .filter((b) => linked(a.note, b.note))
            .map((b) => <line x1={a.x + "%"} y1={a.y + "%"} x2={b.x + "%"} y2={b.y + "%"} />),
        )}
      </svg>
      {points.map(({ note, x, y }) => (
        <a
          key={note.slug}
          href={url + note.slug}
          title={note.title}
          data-kind={collectionOf(note.slug)}
          aria-current={note === current ? "true" : undefined}
          style={{ left: x + "%", top: y + "%" }}
        >
          <span>{note.title}</span>
        </a>
      ))}
    </div>
  )
}

export function Connections({
  notes,
  current,
  url,
  open,
}: Props & { current: Note; open: (dialog: string) => void }) {
  const [limit, show] = useState(5)
  const neighbors = notes.filter((n) => n !== current && linked(n, current))
  const backlinks = neighbors.filter((n) => n.links.includes(current.slug))
  // Keep the order in which links appear in the note, then show incoming links.
  const bySlug = new Map(neighbors.map((n) => [n.slug, n]))
  const preview = [...new Set([...current.links, ...backlinks.map((n) => n.slug)])]
    .map((slug) => bySlug.get(slug))
    .filter((n): n is Note => !!n)
    .slice(0, 4)
  return (
    <section class="connections" aria-label="Note connections">
      <div class="connection-head">
        <h2>Connections</h2>
        <button
          class="icon"
          aria-label="Open graph"
          title="Open graph"
          onClick={() => open("graph")}
        >
          <Maximize2 />
        </button>
      </div>
      {neighbors.length ? (
        <NoteMap notes={preview} current={current} url={url} compact />
      ) : (
        <p>
          Type <code>[[</code> while writing to link another note.
        </p>
      )}
      {neighbors.length > 4 && (
        <button class="more" onClick={() => open("graph")}>
          View all {neighbors.length} connections <ChevronRight />
        </button>
      )}
      <div class="incoming">
        <h2>
          Backlinks <small>{backlinks.length}</small>
        </h2>
        {backlinks.length ? (
          backlinks.slice(0, limit).map((n) => (
            <a key={n.slug} href={url + n.slug}>
              <FileText />
              <span>{n.title}</span>
            </a>
          ))
        ) : (
          <p>No other notes link to this one yet.</p>
        )}
        {backlinks.length > limit && (
          <button class="more" onClick={() => show(limit + 10)}>
            Show more
          </button>
        )}
      </div>
      <button class="suggest" onClick={() => open("discover")}>
        <Sparkles />
        Related notes
        <ChevronRight />
      </button>
    </section>
  )
}
// Use a bounded neighborhood for large vaults so every label stays legible.
export function Graph({ notes, current, url }: Props) {
  const [focus, setFocus] = useState(current?.slug ?? "")
  const [page, setPage] = useState(0)
  const selected =
    notes.find((note) => note.slug === focus) ?? (notes.length > 10 ? notes[0] : undefined)
  const others = selected
    ? notes.filter((note) => note !== selected && linked(note, selected))
    : notes
  const visible = others.slice(page * 10, page * 10 + 10)
  return (
    <>
      <h2 id="dialog-title">Graph view</h2>
      {notes.length ? (
        <>
          <label>
            Explore connections
            <select
              value={selected?.slug ?? ""}
              onChange={(e) => {
                setFocus(e.currentTarget.value)
                setPage(0)
              }}
            >
              {notes.length <= 10 && <option value="">All notes</option>}
              {notes.map((note) => (
                <option value={note.slug}>{note.title}</option>
              ))}
            </select>
          </label>
          <NoteMap notes={visible} current={selected} url={url} />
          <p>
            {selected && !others.length
              ? "No links yet. Add a [[wiki-link]] to connect this note."
              : "Lines show links between notes. Choose a title to read it."}
          </p>
          {others.length > 10 && (
            <button
              class="more"
              onClick={() => setPage((page + 1) % Math.ceil(others.length / 10))}
            >
              Next connections
            </button>
          )}
        </>
      ) : (
        <p>Create a note to start your graph.</p>
      )}
    </>
  )
}
