import { useState, useEffect } from "preact/hooks"
import type { Note } from "./library"
import { request, type Fields } from "./vault"
import { cite, mention } from "./insights"
type Props = { notes: Note[]; url: string; local: boolean }
export function Digest({ notes, url, local }: Props) {
  const [tasks, show] = useState<{ file: string; task: string }[]>([])
  const [error, warn] = useState(false)
  const files = notes.map((n) => n.filePath)
  useEffect(() => {
    if (local && files.length)
      request<typeof tasks>("tasks", { files })
        .then(show)
        .catch(() => warn(true))
  }, [local, JSON.stringify(files)])
  const selected = notes.filter((n) => n.content.trim()).slice(0, 3)
  return (
    <div class="digest">
      {!!selected.length && (
        <>
          <h3>Highlights</h3>
          {selected.map((n) => (
            <p>
              <a href={url + n.slug}>{n.title}</a>
              {n.content
                .trim()
                .split(/(?<=[.!?])\s/)[0]
                .slice(0, 170)}
            </p>
          ))}
        </>
      )}
      {!!tasks.length && (
        <>
          <h3>Still open</h3>
          {tasks.map(({ file, task }) => (
            <a class="task" href={url + notes.find((n) => n.filePath === file)?.slug}>
              □ {task}
            </a>
          ))}
        </>
      )}
      {error && <p>Couldn’t read tasks. Reopen the digest to retry.</p>}
    </div>
  )
}

export function Mentions({
  notes,
  url,
  local,
  current,
  today,
}: Props & { current: Note; today: string }) {
  const [status, set] = useState("")
  const [limit, more] = useState(4)
  const hits = notes.filter(
    (n) => n !== current && !n.links.includes(current.slug) && mention(n.content, current.title),
  )
  async function link(n: Note) {
    try {
      const data = await request<Fields>("open", { file: n.filePath })
      const match = mention(data.body, current.title)
      if (!match) {
        set("No plain text match found. Open the note to review it.")
        return
      }
      if (!confirm("Link the first mention of “" + current.title + "” in “" + n.title + "”?"))
        return
      const body =
        data.body.slice(0, match.from) +
        cite(current, data.body.slice(match.from, match.to)) +
        data.body.slice(match.to)
      await request("edit", { ...data, file: n.filePath, body, date: today })
      set("Linked.")
    } catch (e) {
      set((e as Error).message)
    }
  }
  return (
    <>
      <h3>Unlinked mentions · {hits.length}</h3>
      {!hits.length && <p>No other notes mention this title without linking to it.</p>}
      {hits.slice(0, limit).map((n) => (
        <div class="pair">
          <a href={url + n.slug}>{n.title}</a>
          {local && <button onClick={() => link(n)}>Link mention</button>}
        </div>
      ))}
      {hits.length > limit && (
        <button class="subtle" onClick={() => more(limit + 10)}>
          Show more
        </button>
      )}
      <p role="status">{status}</p>
    </>
  )
}
