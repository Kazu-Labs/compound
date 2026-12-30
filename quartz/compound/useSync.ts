import { useEffect, useRef, useState } from "preact/hooks"
import {
  autoSync,
  exchange,
  randomId,
  type Pair,
  type DocumentCopy,
  type Share,
  type Media,
} from "../static/pocket/channel.js"
import { request, read, remember, type VaultInfo } from "./vault"
import { draftsFor } from "./drafts"
import { localDay } from "./discovery"
import { collections } from "../../scripts/note.mjs"

export type State = Pair & {
  files: Record<string, string>
  base: Record<string, string>
  last?: number
  device?: string
  collections?: string[]
  drafts?: boolean
  theme?: boolean
  paused?: boolean
  pendingFiles?: boolean
  legacy?: boolean
  shared?: Share[]
}
type Local = DocumentCopy & { revision: string; tags: string; file: string; slug: string }

function share(config: State, id: string): Share | undefined {
  if (!config.drafts && !config.theme) return
  return {
    drafts: config.drafts
      ? draftsFor(id)
          .filter((d) => !d.file)
          .map(({ fields }) => [fields.title, fields.body].filter(Boolean).join("\n"))
          .filter(Boolean)
      : [],
    theme: config.theme
      ? document.documentElement.getAttribute("saved-theme") === "dark"
        ? "dark"
        : "light"
      : undefined,
  }
}

export function useSync(
  info: VaultInfo | undefined,
  enabled: boolean,
  updateStars: (stars: string[]) => void,
) {
  const id = info?.id
  const key = "compound.sync." + id
  const starKey = info?.external ? "compound.stars." + id : "compound.stars"
  const [status, report] = useState(""),
    [busy, wait] = useState(false),
    [conflict, review] = useState("")
  const locked = useRef(false)
  const [, refresh] = useState(0)
  function settings(): State | undefined {
    try {
      return JSON.parse(read(key) || "null") || undefined
    } catch {
      return
    }
  }
  const state = settings()
  function store(config?: State) {
    if (!remember(key, config ? JSON.stringify(config) : undefined))
      throw Error("Device storage unavailable.")
    refresh((n) => n + 1)
  }
  async function sync(config = settings(), both = false, media?: Media, restoring = false) {
    if (!config || locked.current || !id) return
    locked.current = true
    wait(true)
    const current = read(key)
    const starsBefore = read(starKey)
    const check = () => {
      if (current !== read(key) || starsBefore !== read(starKey))
        throw Error("Device changed. Retrying shortly.")
    }
    try {
      const files = { ...config.files }
      const local = await request<Local[]>("syncRead", {
        files,
        collections: config.collections,
        device: config.device,
      })
      const stars = new Set<string>(JSON.parse(starsBefore || "[]"))
      const docs = local.map(({ id, text, title, tags, file, slug }) => {
        files[id] = file
        if (config.legacy || !config.device) return { id, title, text }
        const collection = file.split("/")[0]
        return {
          id,
          text,
          title,
          tags,
          collection: collections.includes(collection) ? collection : undefined,
          starred: stars.has(slug),
        }
      })
      check()
      const result = await exchange(config, docs, config.base, both, {
        device: config.device,
        share: share(config, id),
        media,
        restoring,
      })
      check()
      if (result.conflicts.length) {
        review(result.conflicts.join(", "))
        report("Review changes")
        return
      }
      if (result.media && Object.keys(result.media).length)
        await request("syncReceive", { media: result.media })
      const additions: { file: string; text: string }[] = []
      for (const doc of result.apply) {
        check()
        const before = local.find((n) => n.id === doc.id)
        const file = before?.file || (doc.collection || "inbox") + "/pocket-" + doc.id + ".md"
        const slug = before?.slug || file.slice(0, -3)
        if (doc.starred === true) stars.add(slug)
        if (doc.starred === false) stars.delete(slug)
        if (before) {
          if (
            before.title !== doc.title ||
            before.text !== doc.text ||
            (doc.tags !== undefined && doc.tags !== before.tags)
          )
            await request("edit", {
              file,
              revision: before.revision,
              title: doc.title,
              tags: doc.tags ?? before.tags,
              body: doc.text,
              date: localDay(),
            })
        } else {
          files[doc.id] = file
          additions.push({
            file,
            text: [
              "---",
              "title: " + JSON.stringify(doc.title),
              "date: " + localDay(),
              "tags: " +
                JSON.stringify(
                  (doc.tags ?? "pocket")
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean),
                ),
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
            "A synced filename is already in use. Check the existing copy before retrying.",
          )
        check()
        await request("transfer", { ...batch, confirm: plan.token })
      }
      check()
      if (result.apply.length) {
        if (!remember(starKey, JSON.stringify([...stars]))) throw Error("Could not save favorites.")
        updateStars([...stars])
      }
      store({
        ...config,
        files,
        base: result.next,
        pendingFiles: media ? undefined : config.pendingFiles,
        last: Date.now(),
        shared: result.shared ?? config.shared,
        etag: result.etag,
        fingerprint: result.fingerprint,
      })
      report("Synced")
      review("")
      return true
    } catch (e) {
      report(
        (e as Error).message === "Failed to fetch"
          ? "Offline · changes will sync when you reconnect"
          : (e as Error).message,
      )
    } finally {
      locked.current = false
      wait(false)
    }
  }
  useEffect(() => {
    function changed(e: StorageEvent) {
      if (e.key === key || e.key === null) refresh((n) => n + 1)
    }
    window.addEventListener("storage", changed)
    return () => window.removeEventListener("storage", changed)
  }, [key])
  useEffect(() => {
    if (!enabled || !id || !state || state.paused) return
    const offline = () => report("Offline · changes will sync when you reconnect")
    window.addEventListener("offline", offline)
    if (!navigator.onLine) offline()
    const stop = autoSync(() => {
      const config = settings()
      if (
        config &&
        !config.paused &&
        !document.querySelector(
          "dialog[open]:has(.editor,.task-list,.capture),.home-capture textarea:focus",
        )
      )
        void sync(config)
    })
    return () => {
      stop()
      window.removeEventListener("offline", offline)
    }
  }, [id, enabled, state?.token, state?.paused])
  function disconnect() {
    if (
      confirm(
        "Disconnect here? Keep your recovery key. Local notes and encrypted copies will remain.",
      )
    ) {
      store()
      report("")
      review("")
    }
  }
  function configure(config: State) {
    store({
      ...config,
      legacy: config.legacy || !config.device,
      device: config.device || randomId(),
    })
    window.dispatchEvent(new Event("compound-change"))
  }
  return { state, status, busy, conflict, sync, disconnect, configure, origin: info?.syncOrigin }
}
