import { useState } from "preact/hooks"
import { collectionOf, type Note } from "./library"

function linked(a: Note, b: Note) {
  return a.links.includes(b.slug) || b.links.includes(a.slug)
}

// Use a bounded neighborhood for large vaults so every label stays legible.
export function Graph({ notes, current, url }: { notes: Note[]; current?: Note; url: string }) {
  const [focus, setFocus] = useState(current?.slug ?? "")
  const [page, setPage] = useState(0)
  const selected =
    notes.find((note) => note.slug === focus) ?? (notes.length > 10 ? notes[0] : undefined)
  const others = selected
    ? notes.filter((note) => note !== selected && linked(note, selected))
    : notes
  const visible = others.slice(page * 10, page * 10 + 10)
  const points = visible.map((note, i) => {
    const angle = (i * 2 * Math.PI) / visible.length - Math.PI / 2
    return { note, x: 50 + 34 * Math.cos(angle), y: 50 + 40 * Math.sin(angle) }
  })
  if (selected) points.push({ note: selected, x: 50, y: 50 })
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
          <div class="map">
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
                href={url + note.slug}
                title={note.title}
                data-kind={collectionOf(note.slug)}
                style={{ left: x + "%", top: y + "%" }}
              >
                <span>{note.title}</span>
              </a>
            ))}
          </div>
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
