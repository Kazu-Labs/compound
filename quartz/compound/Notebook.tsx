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
  History,
  Trash2,
  FileArchive,
} from "lucide-preact"
import { fromZip, isCompoundZip } from "./imports"
import { request } from "./vault"

type Entry = { file: string; text: string }
type Backup = { format: string; entries: Entry[] }
type Plan = {
  files: string[]
  skipped: string[]
  replace: number
  token: string
  attachments?: string[]
  reused?: number
}
type Selection =
  | { entries: Entry[]; format?: string; restore: boolean; overwrite: boolean }
  | { archive: File; restore: true }

async function transfer(selection: Selection, confirm?: string) {
  if (!("archive" in selection)) return request<Plan>("transfer", { ...selection, confirm })
  const headers = new Headers({ "Content-Type": "application/zip" })
  if (confirm) headers.set("X-Compound-Confirm", confirm)
  const response = await fetch("/_compound/vault", {
    method: "POST",
    headers,
    body: selection.archive,
  })
  if (!response.ok) throw new Error(await response.text())
  return (await response.json()) as Plan
}
type Props = { trash: () => void; start: string; examples: number; done: () => void }

function count(n: number, noun = "note") {
  return n + " " + noun + (n === 1 ? "" : "s")
}

function FileList({
  title,
  files,
  open = false,
}: {
  title: string
  files: string[]
  open?: boolean
}) {
  if (!files.length) return null
  return (
    <details open={open}>
      <summary>{title}</summary>
      <ul tabIndex={0} aria-label={title}>
        {files.map((file) => (
          <li>{file}</li>
        ))}
      </ul>
    </details>
  )
}

export function Notebook({ trash, start, examples, done }: Props) {
  const [page, setPage] = useState(start)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")
  const [selection, setSelection] = useState<Selection>()
  const [plan, setPlan] = useState<Plan>()
  const zip = useRef<HTMLInputElement>(null)
  const [copies, setCopies] = useState<{ id: string; date: number }[]>([])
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
    setPlan(await transfer(data))
  }
  function select(input: HTMLInputElement, restore = false) {
    const files = Array.from(input.files ?? [])
    input.value = ""
    if (!files.length) return
    run(async () => {
      const file = files[0]
      if (input === zip.current || (restore && /\.zip$/i.test(file.name))) {
        if (restore || (await isCompoundZip(file))) {
          if (file.size > 144 * 1024 * 1024) throw new Error("Choose a Compound ZIP under 144 MB.")
          await preview({ archive: file, restore: true })
        } else {
          if (file.size > 32 * 1024 * 1024) throw new Error("Choose a ZIP under 32 MB.")
          const entries = fromZip(new Uint8Array(await file.arrayBuffer()))
          await preview({ entries, restore: false, overwrite: false })
        }
      } else if (restore) {
        if (file.size > 32 * 1024 * 1024) throw new Error("Choose a backup under 32 MB.")
        let data: Backup
        try {
          data = JSON.parse(await file.text())
        } catch {
          throw new Error("Choose a Compound ZIP export or JSON backup.")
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
  function downloadFile(blob: Blob, extension: string) {
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = "Compound-" + new Date().toISOString().slice(0, 10) + "." + extension
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  }
  function exportZip() {
    run(async () => {
      const response = await fetch("/_compound/vault", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "exportZip" }),
      })
      if (!response.ok) throw new Error(await response.text())
      if (response.headers.get("content-type") !== "application/zip")
        throw new Error("Restart Compound to export your notes.")
      const notes = Number(response.headers.get("x-note-count"))
      const media = Number(response.headers.get("x-attachment-count"))
      downloadFile(await response.blob(), "zip")
      setMessage(
        "Exported " +
          count(notes) +
          " and " +
          media +
          " attachment" +
          (media === 1 ? "" : "s") +
          ". Unzip to open the folder in any Markdown editor.",
      )
    })
  }
  function download() {
    run(async () => {
      const data = await request<Backup>("backup")
      if (!data.entries.length) throw new Error("Add a note before making a backup.")
      downloadFile(new Blob([JSON.stringify(data)], { type: "application/json" }), "json")
      setMessage(
        "Prepared " + count(data.entries.length) + ". Keep the downloaded file somewhere safe.",
      )
    })
  }
  const titles: Record<string, string> = {
    tools: "Import & backup",
    archive: "Automatic backups",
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
      <h2 id="dialog-title">
        {selection && "archive" in selection ? "Restore from ZIP" : titles[page]}
      </h2>
      <fieldset disabled={busy}>
        {page === "tools" && (
          <>
            {option(
              <Import />,
              "Import Markdown",
              "Markdown, Obsidian vaults and Notion exports.",
              () => go("import"),
            )}
            {option(
              <FileArchive />,
              "Export Markdown ZIP",
              "Visible notes and linked Compound images and PDFs.",
              exportZip,
            )}
            {option(
              <Download />,
              "Download backup",
              "Save your Markdown notes as one JSON file.",
              download,
            )}
            {option(<RotateCcw />, "Restore notes", "Preview a Compound ZIP or JSON backup.", () =>
              go("restore"),
            )}
            {option(
              <History />,
              "Automatic backups",
              "Review a daily copy before restoring it.",
              () =>
                run(async () => {
                  const list = await request<{ id: string; date: number }[]>("records", {
                    kind: "backups",
                  })
                  setCopies(list)
                  go("archive")
                }),
            )}
            {option(<Trash2 />, "Trash", "Recover a deleted note.", trash)}
            {!!examples &&
              option(
                <Sprout />,
                "Start fresh",
                "Move untouched examples out of the notebook.",
                () => go("fresh"),
              )}
            <p>Copy your entire notes folder for private files, templates and other media.</p>
          </>
        )}
        {page === "archive" && (
          <>
            <p>
              Compound keeps the latest 14 daily copies of visible Markdown notes on this device.
              Attachments need a separate folder backup.
            </p>
            {!copies.length && <p>No backups yet. Open the notebook after saving a note.</p>}
            {copies.map((copy) =>
              option(<History />, new Date(copy.date).toLocaleString(), "Review notes", () =>
                run(async () => {
                  const backup = await request<Backup>("record", { kind: "backups", id: copy.id })
                  go("restore")
                  await preview({ ...backup, restore: true, overwrite: false })
                }),
              ),
            )}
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
                  Compound ZIPs keep their folders and linked attachments. Other imports go into{" "}
                  <code>notes/</code>. Existing notes stay unchanged.
                </p>
                <input
                  type="file"
                  hidden
                  ref={zip}
                  accept=".zip"
                  onChange={(e) => select(e.currentTarget)}
                />
                {option(
                  <FileArchive />,
                  "Import ZIP",
                  "Compound exports or Markdown from Notion and Obsidian.",
                  () => zip.current?.click(),
                )}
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
                  Choose a Compound ZIP for notes and attachments or a JSON backup for notes only.
                  You’ll review the files before anything changes.
                </p>
                <input
                  hidden
                  ref={backup}
                  type="file"
                  accept=".json,.zip"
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
            {"archive" in selection && (
              <p>
                <strong>{selection.archive.name}</strong>
                <br />
                Notes keep their folders. Existing files stay unchanged.
              </p>
            )}
            {selection.restore && "entries" in selection && (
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
                {!plan.files.length && (
                  <p>
                    {selection.restore ? "No new notes to restore." : "No new notes to import."}
                  </p>
                )}
                {!!plan.replace && (
                  <p>
                    {count(plan.replace)} will be replaced. A safety copy goes to{" "}
                    <code>.compound/recovery/</code> first.
                  </p>
                )}
                <div class="transfer-files">
                  <FileList
                    title={count(plan.files.length) + " selected"}
                    files={plan.files}
                    open
                  />
                  {plan.attachments && (
                    <FileList
                      title={count(plan.attachments.length, "attachment") + " to add"}
                      files={plan.attachments}
                    />
                  )}
                  {!!plan.reused && (
                    <p>{count(plan.reused, "matching attachment")} already here.</p>
                  )}
                  <FileList title={count(plan.skipped.length) + " skipped"} files={plan.skipped} />
                  {!!plan.skipped.length && (
                    <p>Skipped notes are duplicates, reserved or hidden.</p>
                  )}
                </div>
                {!!plan.files.length && (
                  <button
                    class="primary"
                    onClick={() =>
                      run(async () => {
                        await transfer(selection, plan.token)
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
