import { collections, prepareNote } from "../../scripts/note.mjs"
import { useState } from "preact/hooks"

export function Composer({ local, initial }: { local: boolean; initial: string | null }) {
  const [destination, setDestination] = useState(
    initial && collections.includes(initial) ? initial : "notes",
  )
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    const form = event.currentTarget as HTMLFormElement
    const fields = new FormData(form)
    const read = (name: string) => String(fields.get(name)).trim()
    const now = new Date()
    const date = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10)
    const title = read("title")
    const collection = read("collection")
    const body = read("body")
    const tags = read("tags")
    const note = { title, body, collection, tags, date }
    let draft
    try {
      draft = prepareNote(note)
    } catch (error) {
      setMessage((error as Error).message)
      return
    }
    if (!local) {
      const { slug, markdown } = draft
      const link = document.createElement("a")
      link.href = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }))
      link.download = slug + ".md"
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      setMessage("Move the downloaded file to content/" + collection + "/ in your vault.")
      return
    }
    setBusy(true)
    try {
      const response = await fetch("/_compound/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(note),
      })
      const text = await response.text()
      setSaved(response.ok)
      setMessage(response.ok ? "Saved to content/" + text + ". Refreshing the vault…" : text)
    } catch {
      setMessage("Could not reach the vault. Copy your draft before restarting Compound.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit}>
      <h2 id="dialog-title">New note</h2>
      <label>
        Title
        <input
          autoFocus
          name="title"
          required
          maxLength={160}
          placeholder="A short, specific title"
        />
      </label>
      <label>
        Note
        <textarea
          name="body"
          required
          rows={7}
          placeholder="Write in Markdown. Link another note with [[its-filename]]."
        />
      </label>
      <div class="fields">
        <label>
          Collection
          <select
            name="collection"
            value={destination}
            onChange={(e) => setDestination(e.currentTarget.value)}
          >
            {collections.map((key) => (
              <option value={key}>{key[0].toUpperCase() + key.slice(1)}</option>
            ))}
          </select>
        </label>
        <label>
          Tags
          <input name="tags" maxLength={500} placeholder="reading, ideas" />
        </label>
      </div>
      <p role="status">
        {message ||
          (local
            ? "Saves a new Markdown file in your vault."
            : "Download a Markdown file to add to your local vault.")}
      </p>
      <button class="primary" disabled={busy || saved}>
        {local ? "Save note" : "Download Markdown"}
      </button>
    </form>
  )
}
