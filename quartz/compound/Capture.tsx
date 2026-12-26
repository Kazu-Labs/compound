import { useEffect, useRef, useState } from "preact/hooks"
import { Paperclip, ArrowUpRight, Undo2, ListChecks } from "lucide-preact"
import { request, remember, read, lastChange, type Fields } from "./vault"
import { collections } from "../../scripts/note.mjs"
import { label, type Note } from "./library"

type Clip = { source: string; title: string; text: string }
export function takeClip(): Clip | undefined {
  if (!location.hash.startsWith("#clip=")) return
  const payload = location.hash.slice(6)
  history.replaceState(null, "", location.pathname + location.search)
  try {
    const clip = JSON.parse(decodeURIComponent(payload))
    const url = new URL(clip.source)
    if (
      !/^https?:$/.test(url.protocol) ||
      url.username ||
      url.password ||
      typeof clip.title !== "string" ||
      typeof clip.text !== "string" ||
      clip.text.length > 60000
    )
      return
    // Import inert text. A clipped page cannot inject HTML, embeds or Markdown links.
    const plain = (s: string) =>
      s.replace(/[\u0000-\u0008]/g, "").replace(/[\\\x60*_\[\]<>#!~|]/g, "\\$&")
    return {
      source: url.href,
      title: clip.title.slice(0, 90),
      text:
        (clip.text ? plain(clip.text).replace(/^/gm, "> ") + "\n\n" : "") +
        "[Original page](<" +
        url.href +
        ">)",
    }
  } catch {
    return
  }
}

export function Capture({
  id,
  today,
  standalone = false,
  inline = false,
  clip,
  done,
}: {
  id: string
  today: string
  standalone?: boolean
  inline?: boolean
  clip?: Clip
  done: () => void
}) {
  const key = "compound.quick." + id
  const [text, change] = useState(() => clip?.text ?? read(key) ?? "")
  const [task, setTask] = useState(() => !clip && !!text && read(key + ".task") === "yes")
  const [busy, wait] = useState(false)
  const [message, warn] = useState("")
  const picker = useRef<HTMLInputElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (inline) return
    field.current?.focus()
    if (!standalone) return
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") window.close()
    }
    window.addEventListener("keydown", close)
    return () => window.removeEventListener("keydown", close)
  }, [])
  function update(value: string) {
    change(value)
    if (!clip && !text.startsWith("- [ ] ") && value.startsWith("- [ ] ")) toggleTask(true)
    warn(clip || remember(key, value || undefined) ? "" : "Draft storage unavailable.")
  }
  function toggleTask(value: boolean) {
    setTask(value)
    remember(key + ".task", value ? "yes" : undefined)
    field.current?.focus()
  }
  async function attach(files: File[]) {
    if (task) {
      warn("Switch off Task to attach a file.")
      return
    }
    if (busy) return
    wait(true)
    let value = text
    try {
      for (const file of files) {
        if (file.size > 12 * 1024 * 1024) throw Error("Choose a file up to 12 MB.")
        const data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result).split(",")[1])
          reader.onerror = () => reject(Error("Could not read attachment."))
          reader.readAsDataURL(file)
        })
        const result = await request<{ markdown: string }>("attachment", { name: file.name, data })
        value += (value ? "\n\n" : "") + result.markdown
        update(value)
      }
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
      requestAnimationFrame(() => field.current?.focus())
    }
  }
  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (busy || !text.trim()) return
    wait(true)
    try {
      if (task)
        await request("addTask", {
          task: text.trim().replace(/^- \[ \] /, ""),
          date: today,
          due: /📅 \d{4}-\d\d-\d\d$/.test(text.trim()) ? "" : today,
        })
      else
        await request("capture", {
          body: text,
          date: today,
          title: clip?.title,
          source: clip?.source,
        })
      if (!clip) {
        remember(key)
        remember(key + ".task")
      }
      if (inline) {
        change("")
        setTask(false)
        wait(false)
        field.current?.blur()
      }
      if (standalone) window.close()
      else done()
    } catch (e) {
      warn((e as Error).message)
      wait(false)
    }
  }
  return (
    <section class={inline ? "home-capture capture" : standalone ? "quick capture" : "capture"}>
      {!inline && <h2 id="dialog-title">{clip ? "Save web clip" : "Quick capture"}</h2>}
      {clip && (
        <p class="clip-source">
          {clip.title} · {new URL(clip.source).hostname}
        </p>
      )}
      <form onSubmit={submit}>
        <textarea
          ref={field}
          disabled={busy}
          aria-label="Quick thought"
          placeholder={
            task
              ? "What needs doing today?"
              : inline
                ? "What’s on your mind?"
                : "Type a thought, paste a link or drop a screenshot…"
          }
          rows={inline ? 2 : 5}
          value={text}
          onInput={(e) => update(e.currentTarget.value)}
          onPaste={(e) => {
            if (e.clipboardData?.files.length) {
              e.preventDefault()
              attach(Array.from(e.clipboardData.files))
            }
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            if (e.dataTransfer?.files.length) {
              e.preventDefault()
              attach(Array.from(e.dataTransfer.files))
            }
          }}
          onKeyDown={(e) => {
            if ((task || e.ctrlKey || e.metaKey) && e.key === "Enter" && !e.isComposing) {
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }
          }}
        />
        {message && <p role="alert">{message}</p>}
        <div class="capture-controls">
          <input
            hidden
            type="file"
            multiple
            accept="image/png,image/jpeg,image/gif,image/webp,application/pdf"
            ref={picker}
            onChange={(e) => {
              attach(Array.from(e.currentTarget.files ?? []))
              e.currentTarget.value = ""
            }}
          />
          <button
            type="button"
            class="icon"
            disabled={busy || task}
            aria-label="Attach image or PDF"
            title="Attach image or PDF"
            onClick={() => picker.current?.click()}
          >
            <Paperclip />
          </button>
          {!clip && (
            <button
              class="task-toggle"
              type="button"
              aria-pressed={task}
              disabled={busy}
              onClick={() => toggleTask(!task)}
            >
              <ListChecks />
              Task
            </button>
          )}
          {!inline && (
            <small>{standalone ? "Esc to close" : task ? "Daily note" : "Organize later"}</small>
          )}
          <button type="submit" class="primary" disabled={busy || !text.trim()}>
            {task ? "Add task" : "Save to Inbox"}
            <ArrowUpRight />
          </button>
        </div>
      </form>
    </section>
  )
}

export function Move({ note, url }: { note: Note; url: string }) {
  const [message, warn] = useState("")
  const [busy, wait] = useState(false)
  async function move(collection: string) {
    wait(true)
    try {
      const file = note.filePath
      const { revision } = await request<Fields>("open", { file })
      await request("move", { file, revision, collection })
      // Stay on the collection while filing a batch.
      if (document.body.dataset.slug !== "index") location.assign(url + "?collection=" + collection)
    } catch (e) {
      warn((e as Error).message)
      wait(false)
    }
  }
  return (
    <div class="file-note">
      <select
        aria-label={"Move " + note.title}
        disabled={busy}
        value=""
        onChange={(e) => move(e.currentTarget.value)}
      >
        <option value="" disabled>
          Move to…
        </option>
        {collections
          .filter((c) => c !== "daily" && c !== note.filePath?.split("/")[0])
          .map((c) => (
            <option value={c}>{label(c)}</option>
          ))}
      </select>
      {message && <p role="alert">{message}</p>}
    </div>
  )
}

export function Undo({
  id,
  url,
  current,
  inline = false,
}: {
  id: string
  url: string
  current?: Note
  inline?: boolean
}) {
  const [item, set] = useState(() => lastChange(id))
  const [message, warn] = useState("")
  const [busy, wait] = useState(false)
  useEffect(() => {
    function update() {
      set(lastChange(id))
      warn("")
    }
    window.addEventListener("compound-change", update)
    window.addEventListener("storage", update)
    return () => {
      window.removeEventListener("compound-change", update)
      window.removeEventListener("storage", update)
    }
  }, [id])
  useEffect(() => {
    if (!item || inline) return
    const timer = setTimeout(() => set(undefined), Math.max(0, item.at + 12000 - Date.now()))
    return () => clearTimeout(timer)
  }, [item, inline])
  if (!item) return null
  async function undo() {
    if (!item) return
    if (!["recover", "move", "trash"].includes(item.action)) return
    wait(true)
    try {
      if (lastChange(id)?.at !== item.at) throw Error("There’s a newer change. Reopen Settings.")
      await request(item.action, item, true)
      if (item.file === current?.filePath && ["move", "trash"].includes(item.action))
        location.assign(url)
      else if (inline) document.querySelector<HTMLDialogElement>("dialog[open]")?.close()
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <div class={inline ? "inline-undo" : "undo-bar"} role="status">
      <span>{message || item.label}</span>
      <button disabled={busy} onClick={undo}>
        <Undo2 />
        Undo
      </button>
    </div>
  )
}
