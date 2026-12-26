import { useMemo, useState } from "preact/hooks"
import { ArrowRight, Layers } from "lucide-preact"
import { matches, type Note } from "./library"
import { Tasks } from "./Tasks"
import {
  historyFor,
  projectNotes,
  review,
  highlight,
  sentences,
  synthesize,
  type Style,
} from "./reflect"

type Props = { notes: Note[]; url: string }

function List({
  notes,
  url,
  detail,
}: {
  notes: Note[]
  url: string
  detail?: (n: Note) => string
}) {
  const [limit, more] = useState(4)
  return (
    <div class="record-list">
      {notes.slice(0, limit).map((n) => (
        <a href={url + n.slug}>
          <span>
            {n.title}
            {detail && <small>{detail(n)}</small>}
          </span>
          <ArrowRight />
        </a>
      ))}
      {notes.length > limit && (
        <button class="subtle" onClick={() => more(limit + 10)}>
          Show more
        </button>
      )}
    </div>
  )
}

export function Review({ notes, id, today, url }: { id: string; today: string } & Props) {
  const log = historyFor(id)
  const { learned, repeated, quiet } = review(notes, log, today)
  return (
    <section class="work">
      <h2 id="dialog-title">Knowledge review</h2>
      <p>Based on note dates and reading activity in this browser.</p>
      <h3>Last 30 days</h3>
      {learned.length ? (
        <List notes={learned} url={url} detail={highlight} />
      ) : (
        <p>No notes dated in the past month yet.</p>
      )}
      <h3>Ideas you return to</h3>
      {repeated.length ? (
        <List
          notes={repeated}
          url={url}
          detail={(n) => "Opened on " + log[n.slug].count + " different days"}
        />
      ) : (
        <p>Notes you read on multiple days will appear here.</p>
      )}
      <h3>Worth revisiting</h3>
      {quiet.length ? (
        <List
          notes={quiet}
          url={url}
          detail={(n) =>
            log[n.slug]
              ? "Last opened " + log[n.slug].day
              : "No recent visits · " + n.date?.slice(0, 10)
          }
        />
      ) : (
        <p>Nothing has been quiet for a month yet.</p>
      )}
    </section>
  )
}

export function Project({
  project,
  notes,
  url,
  local,
  combine,
}: Props & { project: Note; local: boolean; combine: (items: Note[]) => void }) {
  const all = useMemo(() => [project, ...projectNotes(project, notes)], [project, notes])
  const connected = all.slice(1)
  const decisions = all.flatMap((n) =>
    sentences(n)
      .filter((s) => /\b(decided|decision|agreed|chose|approved)\b/i.test(s))
      .map((s) => ({ n, s })),
  )
  return (
    <section class="work">
      <h2 id="dialog-title">{project.title}</h2>
      <p>Project workspace · Linked notes and matching tags</p>
      {!!connected.length && (
        <button class="subtle" onClick={() => combine(all.slice(0, 10))}>
          <Layers />
          Combine notes
        </button>
      )}
      {local && <Tasks notes={all} url={url} project={project} />}
      <h3>Decisions</h3>
      {decisions.slice(0, 20).map(({ n, s }) => (
        <p>
          {s}{" "}
          <a class="decision-note" href={url + n.slug}>
            {n.title}
          </a>
        </p>
      ))}
      {!decisions.length && <p>Write “Decision” before an agreement to collect it here.</p>}
      <h3>Notes & resources</h3>
      {connected.length ? (
        <List notes={connected} url={url} detail={(n) => n.filePath!} />
      ) : (
        <p>Link a note or give it the same tag as your project to see it here.</p>
      )}
    </section>
  )
}

export function Combine({
  notes,
  initial,
  today,
  local,
  done,
}: {
  notes: Note[]
  initial: Note[]
  today: string
  local: boolean
  done: () => void
}) {
  const [picked, pick] = useState(initial)
  const [style, choose] = useState<Style>("Summary")
  const [query, search] = useState("")
  const [title, name] = useState("")
  const [body, edit] = useState("")
  const [error, warn] = useState("")
  const [saving, wait] = useState(false)
  const [preview, show] = useState(false)
  async function save(e: SubmitEvent) {
    e.preventDefault()
    if (saving) return
    wait(true)
    try {
      const response = await fetch("/_compound/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, collection: "notes", tags: "", date: today }),
      })
      if (!response.ok) throw Error(await response.text())
      done()
    } catch (e) {
      wait(false)
      warn((e as Error).message)
    }
  }
  return (
    <section class="work">
      <h2 id="dialog-title">Combine notes</h2>
      {preview ? (
        <form onSubmit={save}>
          <p>Review this local draft and its source links before saving.</p>
          <label>
            Title
            <input
              required
              maxLength={160}
              value={title}
              onInput={(e) => name(e.currentTarget.value)}
            />
          </label>
          <label>
            Draft
            <textarea
              rows={10}
              value={body}
              required
              onInput={(e) => edit(e.currentTarget.value)}
            />
          </label>
          <p role="alert">{error}</p>
          <div class="work-actions">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                if (body === synthesize(picked, style) || confirm("Discard edits to this draft?"))
                  show(false)
              }}
            >
              Back
            </button>
            {local ? (
              <button class="primary" disabled={saving || !body.trim() || !title.trim()}>
                Save as new note
              </button>
            ) : (
              <button
                type="button"
                class="primary"
                onClick={() =>
                  navigator.clipboard
                    .writeText(body)
                    .then(() => warn("Copied."))
                    .catch(() => warn("Select and copy the draft."))
                }
              >
                Copy draft
              </button>
            )}
          </div>
        </form>
      ) : (
        <>
          <p>Choose 2–10 notes. Compound arranges excerpts and source links locally.</p>
          <input
            type="search"
            placeholder="Search for a note…"
            aria-label="Choose notes"
            value={query}
            onInput={(e) => search(e.currentTarget.value)}
          />
          <div class="pick-list">
            {[
              ...picked,
              ...matches(notes, query)
                .filter((n) => !picked.includes(n))
                .slice(0, 40),
            ].map((n) => (
              <label key={n.slug}>
                <input
                  type="checkbox"
                  checked={picked.includes(n)}
                  disabled={picked.length >= 10 && !picked.includes(n)}
                  onChange={() =>
                    pick(picked.includes(n) ? picked.filter((item) => item !== n) : [...picked, n])
                  }
                />
                {n.title}
              </label>
            ))}
          </div>
          <label>
            Format
            <select value={style} onChange={(e) => choose(e.currentTarget.value as Style)}>
              {["Summary", "Article", "Plan"].map((s) => (
                <option>{s}</option>
              ))}
            </select>
          </label>
          <button
            class="primary"
            disabled={picked.length < 2}
            onClick={() => {
              name((style + " · " + picked[0].title).slice(0, 100))
              edit(synthesize(picked, style))
              show(true)
              warn("")
            }}
          >
            Create draft · {picked.length} selected
          </button>
        </>
      )}
    </section>
  )
}
