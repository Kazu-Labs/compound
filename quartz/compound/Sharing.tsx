import { useState, useRef } from "preact/hooks"
import { unzipSync, strFromU8 } from "fflate"
import { projectNotes } from "./reflect"
import { matches, type Note } from "./library"
import { download } from "./planning"
export function readingCopy(entries: { title: string; body: string }[]) {
  if (!entries.length) throw Error("Select a note first.")
  const escape = (value: string) =>
    value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>' +
    escape(entries[0].title) +
    "</title><style>body{margin:0 auto;padding:6vw;max-width:44rem;color:#272521;background:#fffefa;font:18px/1.7 Georgia,serif;overflow-wrap:anywhere}h1{font-size:2em;font-weight:500;line-height:1.15}nav,small{font:14px/1.7 system-ui}small,a{color:#a73e21}article{border-top:1px solid #ddd;margin-top:2em;padding-top:1em}section{white-space:pre-wrap}@media print{body{font-size:12pt;padding:0}nav{display:none}article+article{break-before:page}h1{break-after:avoid}}@media screen and (prefers-color-scheme:dark){body{background:#201f1d;color:#efebe6}small,a{color:#ffae8a}}</style><body><small>Compound · Reading copy</small>" +
    (entries.length > 1
      ? "<nav><ol>" +
        entries
          .map((entry, i) => '<li><a href="#n' + i + '">' + escape(entry.title) + "</a></li>")
          .join("") +
        "</ol></nav>"
      : "") +
    entries
      .map(
        (entry, i) =>
          '<article id="n' +
          i +
          '"><h1>' +
          escape(entry.title) +
          "</h1><section>" +
          escape(entry.body) +
          "</section></article>",
      )
      .join("") +
    "</body></html>"
  )
}
export function Sharing({ notes, current }: { notes: Note[]; current?: Note }) {
  const [picked, select] = useState<Note[]>(current ? [current] : [])
  const [query, filter] = useState(""),
    [html, set] = useState(""),
    [error, warn] = useState("")
  const [zip, archive] = useState<Blob>(),
    [busy, wait] = useState(false)
  const [media, files] = useState<string[]>([])
  const preview = useRef<HTMLIFrameElement>(null)
  async function prepare(full: boolean) {
    wait(true)
    warn("")
    files([])
    try {
      const res = await fetch("/_compound/vault", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "exportSelection",
          files: picked.map((n) => n.filePath),
          media: full,
        }),
      })
      if (!res.ok) throw Error(await res.text())
      const blob = await res.blob()
      const assets: string[] = []
      const entries = unzipSync(new Uint8Array(await blob.arrayBuffer()), {
        filter: (entry) => {
          if (!entry.name.endsWith(".md")) {
            assets.push(entry.name)
            return false
          }
          return true
        },
      })
      const copy = picked.map((n) => {
        const text = strFromU8(entries[n.filePath!])
        return {
          title: n.title,
          body: full
            ? text
            : text.replace(/^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, "").trim(),
        }
      })
      set(readingCopy(copy))
      files(assets)
      archive(full ? blob : undefined)
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <section class="transfer-panel">
      <h2 id="dialog-title">Share a copy</h2>
      {html ? (
        <>
          <p>
            {zip
              ? "ZIP includes original Markdown, metadata and the listed files."
              : "Only the titles and text below are included. Markdown is shown as text."}{" "}
            Review private details before sharing.
          </p>
          <iframe title="Reading copy" ref={preview} srcDoc={html} />
          {!!media.length && (
            <details>
              <summary>{media.length} linked files</summary>
              {media.map((m) => (
                <div>{m}</div>
              ))}
            </details>
          )}
          <div class="plan-actions">
            <button onClick={() => set("")}>Back</button>
            {zip ? (
              <button
                class="primary"
                onClick={() => {
                  const a = document.createElement("a")
                  a.href = URL.createObjectURL(zip)
                  a.download = "Compound-selection.zip"
                  a.click()
                  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
                }}
              >
                Save ZIP
              </button>
            ) : (
              <>
                <button class="subtle" onClick={() => preview.current?.contentWindow?.print()}>
                  Print / PDF
                </button>
                <button
                  class="primary"
                  onClick={() => download("Compound.html", html, "text/html")}
                >
                  Save HTML
                </button>
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <p>Choose the notes to include. Nothing is published online.</p>
          <input
            aria-label="Find notes to share"
            placeholder="Find notes…"
            value={query}
            onInput={(e) => filter(e.currentTarget.value)}
          />
          {current?.slug.startsWith("projects/") && (
            <button
              class="subtle"
              onClick={() => select([current, ...projectNotes(current, notes)])}
            >
              Select project and related notes
            </button>
          )}
          <div class="pick-notes">
            {matches(notes, query)
              .slice(0, 100)
              .map((n) => (
                <label>
                  <input
                    type="checkbox"
                    checked={picked.includes(n)}
                    onChange={() =>
                      select(picked.includes(n) ? picked.filter((x) => x !== n) : [...picked, n])
                    }
                  />
                  {n.title}
                </label>
              ))}
          </div>
          <p>{picked.length} selected · Preview before saving</p>
          <div class="plan-actions">
            <button
              disabled={busy || !picked.length}
              class="primary"
              onClick={() => prepare(false)}
            >
              Preview HTML / PDF
            </button>
            <button disabled={busy || !picked.length} class="subtle" onClick={() => prepare(true)}>
              Preview ZIP with files
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
