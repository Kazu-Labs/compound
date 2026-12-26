import { useRef, useState } from "preact/hooks"
import {
  ArrowLeft,
  ChevronRight,
  Download,
  FilePlus2,
  FolderOpen,
  Import,
  RotateCcw,
  Sprout,
} from "lucide-preact"
import { request } from "./vault"

type Entry = { file: string; text: string }
type Backup = { format: string; entries: Entry[] }
type Plan = { files: string[]; skipped: string[]; replace: number; token: string }
type Selection = { entries: Entry[]; format?: string; restore: boolean; overwrite: boolean }
type Props = { start: string; examples: number; done: () => void }

function count(n: number) {
  return n + " note" + (n === 1 ? "" : "s")
}

export function Notebook({ start, examples, done }: Props) {
  const [page, setPage] = useState(start)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [selection, setSelection] = useState<Selection>()
  const [plan, setPlan] = useState<Plan>()
  const single = useRef<HTMLInputElement>(null)
  const folder = useRef<HTMLInputElement>(null)
  const backup = useRef<HTMLInputElement>(null)

  function go(next: string) {
    setPage(next)
    setMessage("")
    setSelection(undefined)
    setPlan(undefined)
  }
  async function run(work: () => Promise<void>) {
    setBusy(true)
    setMessage("")
    try {
      await work()
    } catch (e) {
      setMessage((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function preview(data: Selection) {
    setPlan(undefined)
    setSelection(data)
    setPlan(await request<Plan>("transfer", data))
  }
  function select(input: HTMLInputElement, restore = false) {
    const files = Array.from(input.files ?? [])
    input.value = ""
    if (!files.length) return
    run(async () => {
      if (restore) {
        const file = files[0]
        if (file.size > 32 * 1024 * 1024) throw new Error("Choose a backup under 32 MB.")
        let data: Backup
        try {
          data = JSON.parse(await file.text())
        } catch {
          throw new Error("Choose a Compound backup (.json).")
        }
        await preview({ entries: data?.entries, format: data?.format, restore, overwrite: false })
      } else {
        const entries: Entry[] = []
        let total = 0
        for (const item of files) {
          const parts = item.webkitRelativePath?.split("/") ?? []
          if (
            !/\.md$/i.test(item.name) ||
            item.name.startsWith(".") ||
            parts.some((part) => /^\.|^(private|templates)$/i.test(part))
          )
            continue
          total += item.size
          if (total > 32 * 1024 * 1024)
            throw new Error("Choose a smaller batch of notes (32 MB maximum).")
          const file = (parts.length > 1 ? parts.slice(1).join("/") : item.name).replace(
            /\.md$/i,
            ".md",
          )
          const text = new TextDecoder("utf-8", { fatal: true }).decode(await item.arrayBuffer())
          entries.push({ file, text })
        }
        if (!entries.length)
          throw new Error("No Markdown notes found. Choose .md files or a different folder.")
        await preview({ entries, restore, overwrite: false })
      }
    })
  }
  function download() {
    run(async () => {
      const data = await request<Backup>("backup")
      if (!data.entries.length) throw new Error("Add a note before making a backup.")
      const a = document.createElement("a")
      a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }))
      a.download = "Compound-" + new Date().toISOString().slice(0, 10) + ".json"
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
      setMessage(
        "Prepared " + count(data.entries.length) + ". Keep the downloaded file somewhere safe.",
      )
    })
  }
  const titles: Record<string, string> = {
    tools: "Import & backup",
    import: "Import Markdown",
    restore: "Restore notes",
    fresh: "Start fresh",
  }
  function option(icon: preact.ComponentChildren, title: string, hint: string, click: () => void) {
    return (
      <button class="tool" onClick={click}>
        {icon}
        <span>
          {title}
          <small>{hint}</small>
        </span>
        <ChevronRight />
      </button>
    )
  }
  return (
    <section class="notebook">
      {page !== "tools" && (
        <button class="back" disabled={busy} onClick={() => go("tools")}>
          <ArrowLeft />
          Import & backup
        </button>
      )}
      <h2 id="dialog-title">{titles[page]}</h2>
      <fieldset disabled={busy}>
        {page === "tools" && (
          <>
            {option(
              <Import />,
              "Import Markdown",
              "Add files or a folder from this computer.",
              () => go("import"),
            )}
            {option(
              <Download />,
              "Download backup",
              "Save your Markdown notes as one JSON file.",
              download,
            )}
            {option(<RotateCcw />, "Restore notes", "Review a backup before restoring it.", () =>
              go("restore"),
            )}
            {!!examples &&
              option(
                <Sprout />,
                "Start fresh",
                "Move untouched examples out of the notebook.",
                () => go("fresh"),
              )}
            <p>
              Backups cover visible Markdown notes. Copy the entire <code>content/</code> folder to
              include attachments, templates and private files.
            </p>
          </>
        )}
        {page === "fresh" && (
          <>
            <p>
              Move {count(examples)} from the original examples to <code>.compound/recovery/</code>?
              You can restore the JSON file later. Your notes and edited examples stay here.
            </p>
            <p>Links to the moved examples will stop working.</p>
            <button
              class="primary"
              onClick={() =>
                run(async () => {
                  await request("fresh")
                  done()
                })
              }
            >
              Move examples
            </button>
          </>
        )}
        {(page === "import" || page === "restore") && !selection && (
          <>
            <p>Only open files you trust. Markdown can contain HTML and load remote content.</p>
            {page === "import" ? (
              <>
                <p>
                  Compound copies .md files to <code>content/notes/</code> and keeps subfolders.
                  Existing notes stay unchanged. Private, hidden and template folders are skipped.
                </p>
                <input
                  hidden
                  type="file"
                  multiple
                  accept=".md"
                  ref={single}
                  onChange={(e) => select(e.currentTarget)}
                />
                <input
                  hidden
                  type="file"
                  multiple
                  ref={(el) => {
                    folder.current = el
                    el?.setAttribute("webkitdirectory", "")
                  }}
                  onChange={(e) => select(e.currentTarget)}
                />
                {option(<FilePlus2 />, "Choose files", "Select one or more Markdown notes.", () =>
                  single.current?.click(),
                )}
                {option(
                  <FolderOpen />,
                  "Choose folder",
                  "Copy notes from a Markdown or Obsidian folder.",
                  () => folder.current?.click(),
                )}
              </>
            ) : (
              <>
                <p>
                  Choose a Compound JSON backup. You’ll see which notes can be restored before
                  anything changes.
                </p>
                <input
                  hidden
                  ref={backup}
                  type="file"
                  accept=".json"
                  onChange={(e) => select(e.currentTarget, true)}
                />
                <button class="primary" onClick={() => backup.current?.click()}>
                  Choose backup
                </button>
              </>
            )}
          </>
        )}
        {selection && (
          <>
            {selection.restore && (
              <label class="replace">
                <input
                  type="checkbox"
                  checked={selection.overwrite}
                  onChange={(e) => {
                    const overwrite = e.currentTarget.checked
                    run(() => preview({ ...selection, overwrite }))
                  }}
                />
                Replace changed notes at matching paths
              </label>
            )}
            {plan && (
              <>
                <p>
                  <strong>{count(plan.files.length)} selected</strong> · {plan.skipped.length}{" "}
                  skipped
                </p>
                {!!plan.replace && (
                  <p>
                    {count(plan.replace)} will be replaced. A safety copy goes to{" "}
                    <code>.compound/recovery/</code> first.
                  </p>
                )}
                {!!plan.files.length && (
                  <ul>
                    {plan.files.map((file) => (
                      <li>{file}</li>
                    ))}
                  </ul>
                )}
                {!!plan.skipped.length && (
                  <details>
                    <summary>Skipped duplicate, reserved or hidden notes</summary>
                    <ul>
                      {plan.skipped.map((file) => (
                        <li>{file}</li>
                      ))}
                    </ul>
                  </details>
                )}
                {!!plan.files.length && (
                  <button
                    class="primary"
                    onClick={() =>
                      run(async () => {
                        await request("transfer", { ...selection, confirm: plan.token })
                        done()
                      })
                    }
                  >
                    {selection.restore ? "Restore " : "Import "}
                    {count(plan.files.length)}
                  </button>
                )}
              </>
            )}
            <button class="back" onClick={() => go(page)}>
              Choose again
            </button>
          </>
        )}
      </fieldset>
      <p role="status">{busy ? "Working…" : message}</p>
    </section>
  )
}
