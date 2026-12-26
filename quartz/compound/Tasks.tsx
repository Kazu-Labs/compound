import { useEffect, useMemo, useRef, useState } from "preact/hooks"
import { ArrowUp, CalendarDays, CalendarPlus, Check } from "lucide-preact"
import type { Note } from "./library"
import { useDay } from "./Rediscover"
import { request, type UndoAction } from "./vault"

export type Task = { file: string; task: string; offset: number; revision: string; due: string }
type Change = { file: string; items: Task[]; undo?: UndoAction }
type Props = { notes: Note[]; url: string; project?: Note }

function group(due: string, today: string) {
  if (!due) return "No date"
  return due < today ? "Overdue" : due === today ? "Today" : "Upcoming"
}
function dateLabel(day: string, today: string, tomorrow: string) {
  if (day === today) return "Today"
  if (day === tomorrow) return "Tomorrow"
  return new Date(day).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
    year: day.slice(0, 4) === today.slice(0, 4) ? undefined : "numeric",
  })
}

function DatePicker({
  today,
  tomorrow,
  due,
  choose,
}: {
  today: string
  tomorrow: string
  due: string
  choose: (day: string) => void
}) {
  const [value, setValue] = useState(due)
  return (
    <form
      class="task-dates"
      aria-label="Choose due date"
      onSubmit={(e) => {
        e.preventDefault()
        if (value) choose(value)
      }}
    >
      <div>
        <button type="button" onClick={() => choose(today)}>
          Today
        </button>
        <button type="button" onClick={() => choose(tomorrow)}>
          Tomorrow
        </button>
        {due && (
          <button type="button" aria-label="Remove date" onClick={() => choose("")}>
            Clear
          </button>
        )}
      </div>
      <div>
        <input
          aria-label="Due date"
          type="date"
          required
          max="9999-12-31"
          value={value}
          onInput={(e) => setValue(e.currentTarget.value)}
        />
        <button disabled={!value}>Set date</button>
      </div>
    </form>
  )
}

export function Tasks({ notes, url, project }: Props) {
  const today = useDay()
  const tomorrow = new Date(Date.parse(today) + 86400000).toISOString().slice(0, 10)
  const files = useMemo(() => new Map(notes.map((n) => [n.filePath, n])), [notes])
  const [items, setItems] = useState<Task[]>([])
  const [query, search] = useState("")
  const [limit, more] = useState(40)
  const [error, warn] = useState("")
  const [loading, setLoading] = useState(true)
  const [busy, wait] = useState(false)
  const [version, refresh] = useState(0)
  const [last, remember] = useState<{ before: Task[]; undo: UndoAction }>()
  const [editing, edit] = useState<Task | "new">()
  const [task, write] = useState("")
  const [due, schedule] = useState("")
  const input = useRef<HTMLInputElement>(null)

  // Include a daily note created during this session, before the live index catches up.
  useEffect(() => {
    let alive = true
    setLoading(true)
    const scope = notes.map((n) => n.filePath)
    if (!project) scope.push("daily/" + today + ".md")
    request<Task[]>("taskList", { files: scope })
      .then((list) => {
        if (alive) {
          setItems(list)
          edit(undefined)
          remember(undefined)
          warn("")
        }
      })
      .catch((e) => {
        if (alive) warn(e.message)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [notes, project, today, version])

  async function change(action: "complete" | "schedule" | "addTask" | "undo", fields: object = {}) {
    if (busy || loading) return
    wait(true)
    warn("")
    try {
      if (action === "undo") {
        if (!last) return
        await request(last.undo.action, last.undo, true)
        setItems(last.before)
        remember(undefined)
      } else {
        const result = await request<Change>(action, fields)
        remember(result.undo ? { before: items, undo: result.undo } : undefined)
        // A date edit shifts the remaining checkboxes. Refresh just this file.
        const remaining = items.filter((t) => t.file !== result.file)
        const position = items.findIndex((t) => t.file === result.file)
        const rows = result.items.slice()
        // Put a new task first among tasks with the same deadline, even in a long note.
        const added = action === "addTask" ? rows.pop() : undefined
        remaining.splice(Math.max(0, position), 0, ...rows)
        if (added) remaining.unshift(added)
        setItems(remaining)
        if (action === "addTask") {
          write("")
          schedule("")
          search("")
          requestAnimationFrame(() => input.current?.focus())
        }
      }
      edit(undefined)
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }
  function choose(day: string) {
    if (editing === "new") {
      schedule(day)
      edit(undefined)
      input.current?.focus()
    } else if (editing && day !== editing.due) {
      void change("schedule", { ...editing, due: day })
    } else edit(undefined)
  }
  const title = (file: string) => files.get(file)?.title ?? "Daily log · " + file.slice(6, -3)
  const results = useMemo(() => {
    const term = query.trim().toLowerCase()
    return items
      .filter(
        (t) => !term || (t.task + " " + title(t.file) + " " + t.due).toLowerCase().includes(term),
      )
      .sort((a, b) => {
        if (!a.due || !b.due) return Number(!a.due) - Number(!b.due)
        return a.due.localeCompare(b.due)
      })
  }, [items, query, files])
  const dated = !!results[0]?.due
  const Heading = project ? "h4" : "h3"
  return (
    <section
      class="task-list"
      onKeyDown={(event) => {
        if (editing && event.key === "Escape") {
          event.preventDefault()
          event.currentTarget
            .querySelector<HTMLButtonElement>(".task-date[aria-expanded=true]")
            ?.focus()
          edit(undefined)
        }
      }}
    >
      {project ? <h3>Open tasks</h3> : <h2 id="dialog-title">Tasks</h2>}
      <form
        class="new-task"
        onSubmit={(e) => {
          e.preventDefault()
          if (task.trim())
            void change("addTask", { task, due, date: today, project: project?.filePath })
        }}
      >
        <input
          name="task"
          ref={input}
          aria-label="New task"
          placeholder={project ? "Add a project task…" : "Add a task…"}
          maxLength={500}
          value={task}
          readOnly={busy}
          onInput={(e) => write(e.currentTarget.value)}
        />
        <button
          type="button"
          class="task-date"
          aria-label="Due date for new task"
          aria-description={due || "No date"}
          aria-expanded={editing === "new"}
          title="Choose due date"
          disabled={busy}
          onClick={() => edit(editing === "new" ? undefined : "new")}
        >
          <CalendarDays />
          {due && dateLabel(due, today, tomorrow)}
        </button>
        <button
          class="primary"
          aria-label="Add task"
          title="Add task"
          disabled={!task.trim() || busy || loading}
        >
          <ArrowUp />
        </button>
      </form>
      {editing === "new" && <DatePicker {...{ today, tomorrow, due, choose }} />}
      {task.trim() && <p class="task-hint">Saves to {project?.title ?? "today’s note"}.</p>}
      {(items.length > 5 || query) && (
        <input
          type="text"
          aria-label="Filter tasks"
          placeholder="Filter by task, note or date…"
          value={query}
          onInput={(e) => {
            search(e.currentTarget.value)
            more(40)
          }}
        />
      )}
      {last && (
        <div class="inline-undo" role="status">
          <span>{last.undo.label}</span>
          <button disabled={busy} onClick={() => change("undo")}>
            Undo task
          </button>
        </div>
      )}
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button class="subtle" onClick={() => refresh(version + 1)}>
            Reload tasks
          </button>
        </div>
      )}
      {loading ? (
        <p role="status">Reading checklists…</p>
      ) : (
        !error &&
        !results.length && (
          <p class="task-hint" role="status">
            {query
              ? "No matching tasks."
              : last
                ? "All tasks complete."
                : project
                  ? "Add a task to this project or one of its linked notes."
                  : "New tasks go in today’s note. Checklists from other notes appear here too."}
          </p>
        )
      )}
      {results.slice(0, limit).map((row, index) => {
        const section = group(row.due, today)
        return (
          <div key={row.file + ":" + row.offset} class="task-item">
            {dated && (!index || section !== group(results[index - 1].due, today)) && (
              <Heading class="task-group">{section}</Heading>
            )}
            <div class="task-line">
              <button
                class="task-check"
                aria-label={"Complete " + row.task}
                disabled={busy || loading}
                onClick={() => change("complete", row)}
              >
                <Check />
              </button>
              <div>
                {row.task}
                <a href={url + (files.get(row.file)?.slug ?? row.file.slice(0, -3))}>
                  {title(row.file)}
                </a>
              </div>
              <button
                class="task-date"
                aria-label={"Due date for " + row.task}
                aria-description={row.due || "No date"}
                aria-expanded={editing === row}
                disabled={busy || loading}
                title={row.due || "Set due date"}
                onClick={() => edit(editing === row ? undefined : row)}
              >
                {row.due ? (
                  <time dateTime={row.due}>{dateLabel(row.due, today, tomorrow)}</time>
                ) : (
                  <CalendarPlus />
                )}
              </button>
            </div>
            {editing === row && <DatePicker {...{ today, tomorrow, choose }} due={row.due} />}
          </div>
        )
      })}
      {results.length > limit && (
        <button class="subtle" onClick={() => more(limit + 40)}>
          More tasks
        </button>
      )}
    </section>
  )
}
