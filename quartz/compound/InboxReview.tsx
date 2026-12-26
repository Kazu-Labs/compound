import { Archive, BookOpen, Compass, FileText, Folder, Undo2, ArrowUpRight } from "lucide-preact"
import { useEffect, useState } from "preact/hooks"
import { organize } from "./insights"
import { label, type Note } from "./library"
import { request, type Fields } from "./vault"

const destinations = [
  ["notes", FileText],
  ["projects", Folder],
  ["resources", BookOpen],
  ["areas", Compass],
  ["archive", Archive],
] as const

// Freeze the queue for this pass. A rebuild during review must not jump to a different capture.
export function InboxReview({
  notes,
  url,
  done,
}: {
  notes: Note[]
  url: string
  done: () => void
}) {
  const [queue, setQueue] = useState(notes)
  const [skipped, skip] = useState(0)
  const [last, remember] = useState<{ note: Note; destination: string; undo: object }>()
  const [preview, show] = useState<{ note: Note; data: Fields }>()
  const [error, warn] = useState("")
  const [busy, wait] = useState(false)
  const [version, refresh] = useState(0)
  const current = queue[0]
  const opened = current && preview?.note === current ? preview.data : undefined
  const filed = notes.length - queue.length - skipped
  useEffect(() => {
    if (!current) return
    let active = true
    warn("")
    request<Fields>("open", { file: current.filePath })
      .then((data) => {
        if (active) show({ note: current, data })
      })
      .catch((e) => {
        if (active) warn(e.message)
      })
    return () => {
      active = false
    }
  }, [current, version])

  function advance() {
    show(undefined)
    warn("")
    setQueue(queue.slice(1))
  }
  async function file(destination: string) {
    if (!opened || busy) return
    wait(true)
    try {
      const { undo } = await request<{ undo: object }>("move", {
        file: current.filePath,
        collection: destination,
        revision: opened.revision,
      })
      remember({ note: current, destination, undo })
      advance()
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }
  async function undo() {
    if (!last || busy) return
    wait(true)
    try {
      await request("move", last.undo, true)
      show(undefined)
      setQueue([last.note, ...queue])
      remember(undefined)
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }
  const image = opened?.body.match(
    /!\[[^\]\n]*\]\((attachments\/[a-z0-9-]+\.(?:png|jpg|webp|gif))\)/,
  )?.[1]
  const text = opened?.body
    .replace(/^!\[[^\]\n]*\]\(attachments\/[a-z0-9-]+\.(?:png|jpg|webp|gif)\)$/m, "")
    .trim()
  const proposed = organize(opened?.body ?? "", [], "").collection
  const excerpt =
    opened && text?.split("\n")[0] === opened.title ? text.slice(opened.title.length).trim() : text
  return (
    <section class="work inbox-review">
      <h2 id="dialog-title">Review inbox</h2>
      <div role="status" class="review-status">
        <span>
          {filed} filed · {skipped} skipped · {queue.length} left
        </span>
        <progress
          aria-label="Review progress"
          value={notes.length - queue.length}
          max={notes.length}
        />
      </div>
      {current ? (
        <>
          {opened ? (
            <div class="capture-preview" key={current.slug}>
              <h3>{opened.title}</h3>
              {image && <img src={url + image} alt="Attached image" />}
              {excerpt && (
                <div class="review-body" tabIndex={0} aria-label="Capture text">
                  {excerpt}
                </div>
              )}
              <a href={url + current.slug}>
                Open full note <ArrowUpRight />
              </a>
            </div>
          ) : (
            !error && <p role="status">Opening capture…</p>
          )}
          <fieldset disabled={busy || !opened || !!error}>
            <legend>Move to{proposed ? " · Suggested " + label(proposed) : ""}</legend>
            <div class="destinations">
              {destinations.map(([key, Icon]) => (
                <button class={proposed === key ? "proposed" : ""} onClick={() => file(key)}>
                  <Icon />
                  {label(key)}
                </button>
              ))}
            </div>
          </fieldset>
          <button
            class="subtle"
            disabled={busy}
            onClick={() => {
              skip(skipped + 1)
              advance()
            }}
          >
            Skip for now
          </button>
        </>
      ) : (
        <>
          <h3>{skipped ? "Review complete" : "All filed"}</h3>
          <p>
            {skipped
              ? "Skipped captures are still in your Inbox."
              : "You’ve organized every capture in this review."}
          </p>
          <button class="primary" onClick={done}>
            Done
          </button>
        </>
      )}
      {error && (
        <div role="alert">
          <p>{error}</p>
          {current && (
            <button
              class="subtle"
              onClick={() => {
                show(undefined)
                refresh(version + 1)
              }}
            >
              Reload capture
            </button>
          )}
        </div>
      )}
      {last && (
        <div class="inline-undo" role="status">
          <span>Moved to {label(last.destination)}</span>
          <button disabled={busy} onClick={undo}>
            <Undo2 />
            Undo move
          </button>
        </div>
      )}
    </section>
  )
}
