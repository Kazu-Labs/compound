import { useRef, useState } from "preact/hooks"
import { ArrowLeft, ArrowRight, Copy, Download } from "lucide-preact"
import { matches, type Note } from "./library"
import { buildPrompt } from "./prompt"

const starters = {
  Summarize: "Summarize the main ideas in a few sentences.",
  Connect: "Suggest links between these notes and explain each connection.",
  "Draft a note": "Draft a linked Markdown note with a title, comma-separated tags and body.",
}

export function Assistant({ notes, current }: { notes: Note[]; current?: Note }) {
  const [request, setRequest] = useState(starters.Summarize)
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<Note[]>(current ? [current] : [])
  const [prompt, setPrompt] = useState("")
  const [message, setMessage] = useState("")
  const preview = useRef<HTMLTextAreaElement>(null)
  const results = matches(notes, query)

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt)
      setMessage("Copied. Paste into your AI chat.")
    } catch {
      preview.current?.focus()
      preview.current?.select()
      setMessage("Automatic copy is unavailable. Copy the selected text or download the file.")
    }
  }

  function download() {
    const link = document.createElement("a")
    link.href = URL.createObjectURL(new Blob([prompt], { type: "text/plain;charset=utf-8" }))
    link.download = "compound-prompt.txt"
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  return (
    <section class="assistant">
      <h2 id="dialog-title">{prompt ? "Review prompt" : "Use with AI"}</h2>
      {prompt ? (
        <>
          <p>Check the text before sharing it with your AI chat. Compound sends nothing.</p>
          <label>
            {selected.length} {selected.length === 1 ? "note" : "notes"} ·{" "}
            {prompt.length.toLocaleString()} characters
            <textarea
              aria-label="Prompt preview"
              readOnly
              rows={11}
              ref={preview}
              value={prompt}
              spellcheck={false}
            />
          </label>
          <p role="status">{message}</p>
          <div class="prompt-actions">
            <button
              onClick={() => {
                setPrompt("")
                setMessage("")
              }}
            >
              <ArrowLeft /> Back
            </button>
            <button
              class="icon"
              aria-label="Download prompt"
              title="Download prompt"
              onClick={download}
            >
              <Download />
            </button>
            <button class="primary" onClick={copy}>
              <Copy /> Copy prompt
            </button>
          </div>
        </>
      ) : (
        <>
          <p>Choose notes and a question. Review the prompt, then paste it into any AI chat.</p>
          <label>
            Your request
            <textarea
              rows={3}
              value={request}
              onInput={(e) => setRequest(e.currentTarget.value)}
              placeholder="Ask a question about these notes…"
            />
          </label>
          <div class="starters">
            {Object.entries(starters).map(([label, text]) => (
              <button key={label} aria-pressed={request === text} onClick={() => setRequest(text)}>
                {label}
              </button>
            ))}
          </div>
          <label>
            Notes · {selected.length} selected
            <input
              type="search"
              placeholder="Search notes or #tags…"
              value={query}
              onInput={(e) => setQuery(e.currentTarget.value)}
            />
          </label>
          <div class="sources">
            {results.map((note) => (
              <label key={note.slug}>
                <input
                  type="checkbox"
                  checked={selected.includes(note)}
                  onChange={(e) =>
                    setSelected(
                      e.currentTarget.checked
                        ? [...selected, note]
                        : selected.filter((item) => item !== note),
                    )
                  }
                />
                <span>{note.title}</span>
                <small>{note.slug.split("/")[0]}</small>
              </label>
            ))}
            {!results.length && (
              <p>{notes.length ? "No matching notes." : "Create a note to get started."}</p>
            )}
          </div>
          <div class="prompt-actions">
            <span>Nothing is sent automatically.</span>
            <button
              class="primary"
              disabled={!selected.length || !request.trim()}
              onClick={() => setPrompt(buildPrompt(request, selected))}
            >
              Review prompt <ArrowRight />
            </button>
          </div>
        </>
      )}
    </section>
  )
}
