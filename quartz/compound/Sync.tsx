import { useState, useEffect, useRef } from "preact/hooks"
import qrcode from "qrcode-generator"
import { exchange, randomId, type Pair, type DocumentCopy } from "../static/pocket/channel.js"
import { request, read, remember } from "./vault"
import { matches, type Note } from "./library"
import { localDay } from "./discovery"

type State = Pair & { files: Record<string, string>; base: Record<string, string>; last?: number }
type Local = DocumentCopy & { revision: string; tags: string; file: string }
export function useSync(id: string | undefined, notes: Note[], enabled: boolean) {
  const key = "compound.sync." + id
  const [status, report] = useState(""),
    [busy, wait] = useState(false),
    [conflict, review] = useState("")
  const locked = useRef(false)
  let state: State | undefined
  try {
    state = JSON.parse(read(key) || "null") || undefined
  } catch {
    /* Pair again if storage is damaged. */
  }
  const [version, refresh] = useState(0)
  useEffect(() => {
    function changed(e: StorageEvent) {
      if (e.key === key || e.key === null) refresh((n) => n + 1)
    }
    window.addEventListener("storage", changed)
    return () => window.removeEventListener("storage", changed)
  }, [key])
  function store(config?: State) {
    if (!remember(key, config ? JSON.stringify(config) : undefined))
      throw Error("Device storage unavailable.")
    refresh((n) => n + 1)
  }
  async function sync(config = state, both = false) {
    if (!config || locked.current || !id) return
    locked.current = true
    wait(true)
    const current = read(key)
    try {
      const local = await request<Local[]>("syncRead", { files: config.files })
      const result = await exchange(
        config,
        local.map(({ id, text, title }) => ({ id, text, title })),
        config.base,
        both,
      )
      if (current !== read(key)) throw Error("Pairing changed. Try again.")
      if (result.conflicts.length) {
        review(result.conflicts.join(", "))
        report("Review changes")
        return
      }
      const files = { ...config.files }
      const additions: { file: string; text: string }[] = []
      for (const doc of result.apply) {
        const before = local.find((n) => n.id === doc.id)
        if (before) {
          await request("edit", {
            file: before.file,
            revision: before.revision,
            title: doc.title,
            tags: before.tags,
            body: doc.text,
            date: localDay(),
          })
        } else {
          const file = "inbox/pocket-" + doc.id + ".md"
          files[doc.id] = file
          additions.push({
            file,
            text: [
              "---",
              "title: " + JSON.stringify(doc.title),
              "date: " + localDay(),
              "tags: [pocket]",
              "---",
              "",
              doc.text,
              "",
            ].join("\n"),
          })
        }
      }
      if (additions.length) {
        const batch = { restore: true, entries: additions, format: "compound-markdown-v1" }
        const plan = await request<{ token: string; skipped: string[] }>("transfer", batch)
        if (plan.skipped.length)
          throw Error(
            "An Inbox filename is already in use. Check the existing copy before retrying.",
          )
        await request("transfer", { ...batch, confirm: plan.token })
      }
      for (const item of local) files[item.id] = item.file
      if (current !== read(key)) throw Error("Pairing changed. Check this device.")
      store({ ...config, files, base: result.next, last: Date.now() })
      report("Synced")
      review("")
      return true
    } catch (e) {
      report(
        (e as Error).message === "Failed to fetch" ? "Offline · will retry" : (e as Error).message,
      )
    } finally {
      locked.current = false
      wait(false)
    }
  }
  useEffect(() => {
    if (!enabled || !state || !id) return
    const run = () => {
      if (read(key) !== JSON.stringify(state)) {
        refresh((n) => n + 1)
        return
      }
      if (
        !document.querySelector(
          "dialog[open]:has(.editor,.task-list,.capture),.home-capture textarea:focus",
        )
      )
        void sync(state)
    }
    const timer = setInterval(run, 45000)
    const start = version === 0 ? setTimeout(run, 1500) : undefined
    window.addEventListener("online", run)
    return () => {
      clearInterval(timer)
      clearTimeout(start)
      window.removeEventListener("online", run)
    }
  }, [id, notes, enabled, version])
  function disconnect() {
    if (
      confirm(
        "Forget this pairing here? Local notes and the encrypted relay copy will stay in place. Save your pairing key first.",
      )
    ) {
      store()
      report("")
      review("")
    }
  }
  return { state, status, busy, conflict, sync, disconnect }
}

export function Pairing({ link, notes }: { link: ReturnType<typeof useSync>; notes: Note[] }) {
  const { state, status, busy, sync, disconnect, conflict } = link
  const [origin, host] = useState(""),
    [token, access] = useState(""),
    [secret, restore] = useState("")
  const [selected, pick] = useState<string[]>([]),
    [query, search] = useState(""),
    [show, reveal] = useState(false)
  const paired = new Set(Object.values(state?.files || {}))
  const options = matches(notes, query).filter((n) => n.filePath && !paired.has(n.filePath))
  function pair() {
    const files = { ...state?.files }
    for (const file of selected) files[randomId()] = file
    const config = state
      ? { ...state, files }
      : {
          origin: origin.trim().replace(/\/$/, ""),
          token: token.trim(),
          secret: secret.trim() || randomId(32),
          base: {},
          files,
        }
    if (!state) restore(config.secret)
    void sync(config).then((ok) => {
      if (ok) pick([])
    })
  }
  function code(config: State) {
    const url = config.origin + "/#pair=" + config.token + "." + config.secret
    const qr = qrcode(0, "M")
    qr.addData(url)
    qr.make()
    return (
      <div class="qr">
        <img alt="Private Pocket pairing code" src={qr.createDataURL(5, 20)} />
        <p>
          Scan with your phone’s camera. Anyone with this code can read and edit the synced notes.
          Keep the key somewhere safe.
        </p>
        <code>{config.secret}</code>
      </div>
    )
  }
  return (
    <section class="transfer-panel">
      <h2 id="dialog-title">Pair devices</h2>
      {!state ? (
        <>
          <p>
            Use a trusted Compound relay. The QR code pairs Pocket with your selected notes. Titles
            and Markdown text are encrypted before transfer. Devices keep a local copy.
          </p>
          <details>
            <summary>How do I get a relay?</summary>
            <p>
              Run the included relay on a private HTTPS server you control. See docs/relay.md for
              setup. For a server-free transfer, use Storage &amp; backup → Download phone
              companion.
            </p>
          </details>
          <label>
            Relay address
            <input
              placeholder="https://pocket.example.org"
              type="url"
              value={origin}
              onInput={(e) => host(e.currentTarget.value)}
            />
          </label>
          <label>
            Access token
            <input
              type="password"
              value={token}
              autoComplete="off"
              onInput={(e) => access(e.currentTarget.value)}
            />
          </label>
          <details>
            <summary>Already have a pairing key?</summary>
            <input
              type="password"
              aria-label="Pairing key"
              value={secret}
              onInput={(e) => restore(e.currentTarget.value)}
            />
          </details>
        </>
      ) : (
        <>
          <p>
            {state.origin} · {Object.keys(state.files).length} paired ·{" "}
            {state.last && new Date(state.last).toLocaleString()}
          </p>
          <div class="plan-actions">
            <button class="subtle" disabled={busy} onClick={() => reveal(!show)}>
              {show ? "Hide code" : "Show pairing code"}
            </button>
            <button disabled={busy} onClick={() => sync()}>
              Sync now
            </button>
            <button disabled={busy} onClick={disconnect}>
              Disconnect
            </button>
          </div>
          {show && code(state)}
          <details>
            <summary>Synced files</summary>
            {Object.values(state.files).map((f) => (
              <div>{f}</div>
            ))}
          </details>
        </>
      )}
      <p role="status">{busy ? "Syncing…" : status}</p>
      {conflict && (
        <p>
          Two versions of {conflict}.{" "}
          <button class="subtle" onClick={() => sync(state, true)} disabled={busy}>
            Keep both versions
          </button>
        </p>
      )}
      <h3>{state ? "Add notes" : "Choose notes"}</h3>
      <input
        placeholder="Find notes…"
        aria-label="Find notes to pair"
        value={query}
        onInput={(e) => search(e.currentTarget.value)}
      />
      <div class="pick-notes">
        {options.slice(0, 80).map((n) => (
          <label>
            <input
              type="checkbox"
              checked={selected.includes(n.filePath!)}
              onChange={() =>
                pick(
                  selected.includes(n.filePath!)
                    ? selected.filter((x) => x !== n.filePath)
                    : [...selected, n.filePath!],
                )
              }
            />
            {n.title}
          </label>
        ))}
      </div>
      <p>
        Changes sync while the apps are open. Deleting a local file leaves other copies intact. File
        attachments stay on this computer.
      </p>
      <button
        class="primary"
        disabled={busy || (state ? !selected.length : !origin || !token)}
        onClick={() => {
          reveal(true)
          pair()
        }}
      >
        {state ? "Add notes" : "Connect relay"} · {selected.length} selected
      </button>
    </section>
  )
}
