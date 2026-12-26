import { useEffect, useMemo, useState } from "preact/hooks"
import { ArrowRight, CalendarDays, Link2, History, CalendarRange } from "lucide-preact"
import type { Note } from "./library"
import { connections, discover, localDay, week, type Pair } from "./discovery"
import { read, remember, request } from "./vault"

export function visits(id: string): Record<string, string> {
  try {
    return JSON.parse(read("compound.visits." + id) || "{}") ?? {}
  } catch {
    return {}
  }
}

export function useDay() {
  const [today, setToday] = useState(localDay())
  useEffect(() => {
    const update = () => setToday(localDay())
    const timer = setInterval(update, 30000)
    window.addEventListener("focus", update)
    return () => {
      clearInterval(timer)
      window.removeEventListener("focus", update)
    }
  }, [])
  return today
}

type Props = {
  notes: Note[]
  id?: string
  url: string
  today: string
  stars: string[]
  current?: Note
}
type Mode = "today" | "discover" | "week"
type Open = (mode: Mode) => void
const formatDay = (date: string) =>
  new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" })

export function Highlights({ notes, id, stars, today, open }: Props & { open: Open }) {
  const data = useMemo(
    () => discover(notes, today, id ? visits(id) : {}, stars),
    [notes, id, today, stars],
  )
  const lead = data.anniversary[0] ?? data.revisit[0]
  const suggestion = lead?.title ?? data.pairs[0]?.from.title
  return (
    <div class="highlights">
      {suggestion && (
        <button onClick={() => open("discover")}>
          <History />
          <span>
            <strong>Rediscover</strong> · {suggestion}
          </span>
          <ArrowRight />
        </button>
      )}
      <button onClick={() => open("week")}>
        <CalendarRange />
        Weekly reflection
      </button>
    </div>
  )
}

function Connect({
  pair,
  id,
  url,
  today,
}: {
  pair: Pair
  id?: string
  url: string
  today: string
}) {
  const { from, to, reason } = pair
  const [status, setStatus] = useState("")
  async function link() {
    if (!confirm("Add a link to “" + to.title + "” at the end of “" + from.title + "”?")) return
    setStatus("Saving…")
    try {
      await request("connect", { file: from.filePath, target: to.filePath, date: today })
      setStatus("Link saved")
    } catch (error) {
      setStatus((error as Error).message)
    }
  }
  return (
    <div class="pair">
      <small>{reason}</small>
      <a href={url + from.slug}>{from.title}</a>
      <a href={url + to.slug}>{to.title}</a>
      {id && (
        <button disabled={!!status} onClick={link}>
          <Link2 />
          Link notes
        </button>
      )}
      <span role="status">{status}</span>
    </div>
  )
}

export function Rediscover({
  notes,
  id,
  stars,
  url,
  today,
  current,
  mode,
}: Props & { mode: Mode }) {
  const { anniversary, revisit, pairs } = useMemo(
    () => discover(notes, today, id ? visits(id) : {}, stars),
    [notes, today, id, stars],
  )
  const related = current ? connections(notes, current) : pairs
  const { start, entries, topics, days } = week(notes, today)
  const daily = notes.find((n) => n.slug === "daily/" + today)
  const review = mode === "week"
  function list(items: Note[]) {
    return (
      <div class="review-list">
        {items.map((n) => (
          <a href={url + n.slug}>
            <span>
              {n.title}
              <small>{n.content.slice(0, 140)}</small>
            </span>
            <ArrowRight />
          </a>
        ))}
      </div>
    )
  }
  if (mode === "discover")
    return (
      <section class="reflection">
        <h2 id="dialog-title">{current ? "Related notes" : "Rediscover"}</h2>
        {!current && !!anniversary.length && (
          <>
            <h3>On this day</h3>
            {list(anniversary)}
          </>
        )}
        {!current && !!revisit.length && (
          <>
            <h3>Worth revisiting</h3>
            <p>At least two weeks since you opened or updated these.</p>
            {list(revisit)}
          </>
        )}
        <h3>Possible connections</h3>
        {related.length ? (
          related.map((pair) => <Connect key={pair.from.slug} {...{ pair, id, url, today }} />)
        ) : (
          <p>
            Notes with shared tags, links or title words will appear here when they’re not already
            linked.
          </p>
        )}
      </section>
    )
  return (
    <section class="reflection">
      <h2 id="dialog-title">{review ? "Weekly reflection" : "Today’s note"}</h2>
      {review ? (
        <>
          <p>
            {formatDay(start)} – {formatDay(today)} · {entries.length}{" "}
            {entries.length === 1 ? "note" : "notes"} across {days} {days === 1 ? "day" : "days"}
          </p>
          {!!topics.length && (
            <div class="topics">
              {topics.map(([tag, n]) => (
                <a href={url + "?tag=" + encodeURIComponent(tag)}>
                  #{tag} · {n}
                </a>
              ))}
            </div>
          )}
          {entries.length ? (
            list(entries)
          ) : (
            <p>No notes dated this week yet. What’s one thing you learned?</p>
          )}
        </>
      ) : (
        <>
          <p>
            {new Date(today).toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
              timeZone: "UTC",
            })}
          </p>
          {daily ? (
            <a class="today-link" href={url + daily.slug}>
              <CalendarDays />
              Open today’s full note
              <ArrowRight />
            </a>
          ) : (
            <p>Your first entry creates a daily Markdown note.</p>
          )}
          {daily && <p class="excerpt">{daily.content.slice(-320)}</p>}
        </>
      )}
      {id && <Entry key={mode + today} {...{ id, today, review }} />}
    </section>
  )
}

export function QuickCapture({ id, today }: { id: string; today: string }) {
  useEffect(() => {
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") window.close()
    }
    window.addEventListener("keydown", close)
    return () => window.removeEventListener("keydown", close)
  }, [])
  return (
    <section class="quick">
      <h2>Quick capture</h2>
      <Entry id={id} today={today} review={false} quick />
    </section>
  )
}
function Entry({
  id,
  today,
  review,
  quick,
}: {
  id: string
  today: string
  review: boolean
  quick?: boolean
}) {
  const key = quick
    ? "compound.quick." + id
    : "compound.entry." + id + "." + today + (review ? ".week" : "")
  const [text, setText] = useState(() => read(key) ?? "")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  async function submit(e: SubmitEvent) {
    e.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    try {
      await request("daily", {
        date: today,
        body: (review ? "## Weekly reflection\n\n" : "") + text.trim(),
      })
      remember(key)
      if (quick) window.close()
      setMessage("Saved to today’s note.")
      setText("")
    } catch (error) {
      setMessage((error as Error).message)
      setBusy(false)
    }
  }
  return (
    <form
      onSubmit={submit}
      ref={(el) => {
        if (quick && el && document.activeElement === document.body)
          el.querySelector("textarea")?.focus()
      }}
    >
      <label>
        {quick
          ? "Today · " + formatDay(today)
          : review
            ? "What will you carry into next week?"
            : "Add an entry"}
        <textarea
          rows={4}
          autoFocus={!review}
          placeholder={review ? "One idea I’ll put into practice…" : "What’s on your mind?"}
          required
          disabled={busy}
          value={text}
          onInput={(e) => {
            setText(e.currentTarget.value)
            setMessage(remember(key, e.currentTarget.value) ? "" : "Draft storage unavailable.")
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !e.isComposing) {
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }
          }}
        />
      </label>
      <p role="status">{message || (quick ? "Ctrl or ⌘ + Enter to save · Esc to close" : "")}</p>
      <button class="primary" disabled={busy || !text.trim()}>
        Add to today’s note
      </button>
    </form>
  )
}
