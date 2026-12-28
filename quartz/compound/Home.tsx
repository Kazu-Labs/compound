import { useState, useEffect } from "preact/hooks"
import { ArrowRight, Check, CalendarDays, Folder, Smartphone, ShieldCheck } from "lucide-preact"
import type { Note } from "./library"
import { request } from "./vault"
import type { Task } from "./Tasks"

export function Agenda({
  notes,
  today,
  url,
  open,
}: {
  notes: Note[]
  today: string
  url: string
  open: (name: string) => void
}) {
  const [items, set] = useState<Task[]>([])
  const [busy, wait] = useState(false)
  const [error, warn] = useState("")
  const daily = "daily/" + today
  useEffect(() => {
    let active = true
    // Only possible deadlines and today's unscheduled entries need a disk read.
    const files = notes
      .filter((n) => n.slug === daily || n.content.includes("📅"))
      .map((n) => n.filePath)
    if (files.length)
      request<Task[]>("taskList", { files })
        .then((rows) => {
          if (active)
            set(
              rows
                .filter((t) => (t.due ? t.due <= today : t.file === daily + ".md"))
                .sort((a, b) => (a.due || today).localeCompare(b.due || today)),
            )
        })
        .catch((e) => {
          if (active) warn(e.message)
        })
    else set([])
    return () => {
      active = false
    }
  }, [notes, today])
  async function complete(task: Task) {
    wait(true)
    try {
      const { items: changed } = await request<{ items: Task[] }>("complete", task)
      set(
        [
          ...items.filter((t) => t.file !== task.file),
          ...changed.filter((t) => (t.due ? t.due <= today : t.file === daily + ".md")),
        ].sort((a, b) => (a.due || today).localeCompare(b.due || today)),
      )
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <section class="agenda">
      <div class="list-head">
        <button onClick={() => open("today")}>
          <CalendarDays />
          Today
        </button>
        <button onClick={() => open("tasks")}>
          {items.length > 3 ? "All tasks · " + items.length : "All tasks"} <ArrowRight />
        </button>
      </div>
      {items.slice(0, 3).map((t) => (
        <div class="agenda-item" key={t.file + t.offset}>
          <button aria-label={"Complete " + t.task} disabled={busy} onClick={() => complete(t)}>
            <Check />
          </button>
          <a href={url + notes.find((n) => n.filePath === t.file)?.slug}>{t.task}</a>
          {t.time && <small>{t.time}</small>}
          {t.due && t.due < today && <small>Overdue</small>}
        </div>
      ))}
      {!items.length && !error && (
        <button class="empty-day" onClick={() => open("today")}>
          Write in today’s note <ArrowRight />
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

type Status = {
  location: string
  external: boolean
  last?: number
  copies: number
  warning?: string
}
export function Storage({
  open,
  url,
  onBackup,
}: {
  onBackup: (time: number) => void
  open: (name: string) => void
  url: string
}) {
  const [data, set] = useState<Status>()
  const [error, warn] = useState("")
  const [busy, wait] = useState(false)
  async function refresh(backup = false) {
    wait(true)
    try {
      const status = await request<Status>(backup ? "backupNow" : "storage")
      set(status)
      if (backup && status.last) onBackup(status.last)
      warn("")
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    void refresh()
  }, [])
  return (
    <section class="storage">
      <h2 id="dialog-title">Storage & backup</h2>
      {data && (
        <>
          <h3>
            <Folder />
            Notes folder
          </h3>
          <code>{data.location}</code>
          <p>
            {data.external
              ? "You chose this folder. If it syncs, check your sync app for its status."
              : "Stored on this computer. Compound does not sync this folder."}
          </p>
          <h3>
            <ShieldCheck />
            Local backups
          </h3>
          <p>
            {data.last ? "Latest copy · " + new Date(data.last).toLocaleString() : "No backup yet."}{" "}
            · {data.copies} of 14 copies
          </p>
          <p>
            Daily copies cover visible Markdown. Export a ZIP for linked images and PDFs, or copy
            the entire folder for a full backup.
          </p>
          <div class="storage-actions">
            <button class="primary" disabled={busy} onClick={() => refresh(true)}>
              Back up now
            </button>
            <button class="subtle" onClick={() => open("tools")}>
              Import & backup <ArrowRight />
            </button>
          </div>
          <h3>
            <Smartphone />
            Phone capture
          </h3>
          <p>
            Open this file in a phone browser that supports local HTML. Transfer notes by file with
            Restore notes. For automatic sync, choose Pair devices in Settings &amp; tools.
          </p>
          <a
            class="subtle"
            href={url + "static/pocket/compound-pocket.html"}
            download="Compound Pocket.html"
          >
            Download phone companion <ArrowRight />
          </a>
        </>
      )}
      <p role="status">{error || (busy ? "Checking backups…" : "")}</p>
    </section>
  )
}

const examples = [
  [
    "Morning pages",
    "Write one page before checking notifications. This morning a sentence about the river gave me the opening for my essay.",
    1,
  ],
  [
    "The quiet mile",
    "Without headphones, I heard the river for the first time in months. I want to write about the things I miss when I fill every silence.",
    2,
  ],
  [
    "Friday review",
    "I wrote on three mornings. Leaving my notebook open the night before made it easier to start. Next week I’ll try four.",
    0,
  ],
] as const
export function Sample({ start }: { start: () => void }) {
  const [index, pick] = useState(0)
  const [title, body, next] = examples[index]
  return (
    <section class="sample">
      <p>Example notebook · Separate from your files</p>
      <h2 id="dialog-title">{title}</h2>
      <p>{body}</p>
      <button class="subtle" onClick={() => pick(next)}>
        Follow link to {examples[next][0]} <ArrowRight />
      </button>
      <h3>Browse notes</h3>
      {examples.map(([name], i) => (
        <button class="sample-row" aria-pressed={index === i} onClick={() => pick(i)}>
          {name}
        </button>
      ))}
      <button class="primary" onClick={start}>
        Write my first note
      </button>
    </section>
  )
}

import { preferences } from "./preferences"
import { remember } from "./vault"
export function Customize({ id, update }: { id: string; update: () => void }) {
  const [options, set] = useState(() => preferences(id))
  const [message, warn] = useState("")
  function change(patch: Partial<typeof options>) {
    const next = { ...options, ...patch }
    if (!remember("compound.preferences." + id, JSON.stringify(next))) {
      warn("Can’t save preferences on this device.")
      return
    }
    set(next)
    update()
  }
  return (
    <section class="transfer-panel">
      <h2 id="dialog-title">Personalize Compound</h2>
      <h3>Home</h3>
      <div class="pick-notes">
        {(
          [
            ["agenda", "Today’s tasks"],
            ["resume", "Continue writing"],
            ["review", "Worth revisiting and weekly digest"],
            ["week", "This week’s activity"],
          ] as const
        ).map(([key, label]) => (
          <label>
            <input
              type="checkbox"
              checked={options[key]}
              onChange={() => change({ [key]: !options[key] })}
            />
            {label}
          </label>
        ))}
      </div>
      <h3>While writing</h3>
      <label>
        Related ideas
        <select
          value={options.frequency}
          onChange={(e) => change({ frequency: e.currentTarget.value })}
        >
          {["Normal", "Strong matches only", "Off"].map((v) => (
            <option>{v}</option>
          ))}
        </select>
      </label>
      <button
        class="subtle"
        onClick={() => {
          remember("compound.feedback." + id)
          warn("Feedback cleared.")
        }}
      >
        Reset suggestion feedback
      </button>
      <h3>Local intelligence</h3>
      <div class="pick-notes">
        <label>
          <input
            type="checkbox"
            checked={options.semantic}
            onChange={() => change({ semantic: !options.semantic })}
          />
          Search and suggest by meaning
        </label>
      </div>
      <p>
        Requires Ollama with nomic-embed-text on this computer. Sends search text, draft excerpts
        and excerpts of up to 2,000 visible notes to the local model. First use can take a while.
      </p>
      <p role="status">{message}</p>
    </section>
  )
}
