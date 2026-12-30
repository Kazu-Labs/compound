import { useState, useEffect } from "preact/hooks"
import qrcode from "qrcode-generator"
import {
  manage,
  randomId,
  recovery,
  recover,
  type Devices,
  type Pair,
} from "../static/pocket/channel.js"
import { request } from "./vault"
import { matches, type Note } from "./library"
import type { useSync, State } from "./useSync"
import { collections } from "../../scripts/note.mjs"

function Code({ url, expires }: { url: string; expires?: number }) {
  const qr = qrcode(0, "M")
  qr.addData(url)
  qr.make()
  return (
    <div class="qr">
      <img alt="Private Pocket pairing code" src={qr.createDataURL(5, 20)} />
      <p>
        Scan with your phone camera and tap <strong>Pair this device</strong>.{" "}
        {expires
          ? "One use · expires " +
            new Date(expires).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) +
            "."
          : "Keep this reusable code private."}
      </p>
    </div>
  )
}

export function Pairing({ link, notes }: { link: ReturnType<typeof useSync>; notes: Note[] }) {
  const { state, status, busy, sync, disconnect, conflict, configure } = link
  const [mode, choose] = useState("service"),
    [origin, host] = useState(link.origin || ""),
    [token, access] = useState(""),
    [secret, restore] = useState(""),
    [selected, pick] = useState<string[]>([]),
    [query, search] = useState(""),
    [groups, include] = useState<string[]>([]),
    [media, attach] = useState(false),
    [working, wait] = useState(false),
    [error, warn] = useState(""),
    [code, reveal] = useState<{ url: string; expires?: number }>(),
    [list, show] = useState<Devices>(),
    [key, display] = useState(false)
  const paired = new Set(Object.values(state?.files || {}))
  const options = matches(notes, query).filter((n) => n.filePath && !paired.has(n.filePath))
  const blocked = busy || working
  const recovering = mode === "restore" && !state
  async function run(job: () => Promise<void>) {
    wait(true)
    warn("")
    try {
      await job()
    } catch (e) {
      warn(
        (e as Error).message === "Failed to fetch"
          ? "Check the service address and connection."
          : (e as Error).message,
      )
    } finally {
      wait(false)
    }
  }
  async function invite(config: State) {
    const access = config.owner
      ? await manage(config.origin, "invite", config.token)
      : { token: config.token, expires: undefined }
    reveal({
      url:
        config.origin + (config.owner ? "/#join=" : "/#pair=") + access.token + "." + config.secret,
      expires: access.expires,
    })
  }
  useEffect(() => {
    if (!code?.expires || !state) return
    const timer = setInterval(async () => {
      if (Date.now() >= code.expires!) {
        reveal(undefined)
        return
      }
      try {
        const data = await manage(state.origin, "devices", state.token)
        if (data.expires !== code.expires) {
          show(data)
          reveal(undefined)
        }
      } catch {
        /* Retry until this code expires. */
      }
    }, 3500)
    return () => clearInterval(timer)
  }, [code, state?.token])
  async function pair() {
    const files: Record<string, string> = {}
    if (!recovering) for (const file of selected) files[randomId()] = file
    const device = state?.device || randomId()
    const selection = { files, device, collections: recovering ? [] : groups }
    // Read only this selection, never the existing notebook's file map.
    const attachments =
      media && !recovering
        ? await request<Record<string, string>>("syncMedia", selection)
        : undefined
    if (
      attachments &&
      Object.keys(attachments).length &&
      !confirm(
        "Share these linked files with paired devices?\n" + Object.keys(attachments).join("\n"),
      )
    )
      return
    let config: State
    if (state)
      config = {
        ...state,
        legacy: state.legacy || !state.device,
        files: { ...state.files, ...files },
        device,
        collections: [...new Set([...(state.collections || []), ...groups])],
      }
    else {
      const address = origin.trim().replace(/\/$/, "")
      let connection: Pair
      if (recovering) {
        connection = recover(secret.trim())
        if (
          !confirm(
            "Restore encrypted notes from " +
              connection.origin +
              " into this notebook? Only use your own recovery key.",
          )
        )
          return
      } else if (mode === "relay")
        connection = { origin: address, token: token.trim(), secret: secret.trim() || randomId(32) }
      else {
        const book = await manage(
          address,
          mode === "cloud" ? "create-cloud" : "create",
          token.trim(),
        )
        connection = { origin: address, token: book.token, secret: randomId(32), owner: true }
      }
      config = { ...connection, ...selection, base: {} }
      // Keep the approved note IDs even if the server accepts a write but its
      // response never arrives. Re-reading attachments requires fresh consent.
      if (config.owner && !recovering) {
        configure({ ...config, pendingFiles: !!attachments && Object.keys(attachments).length > 0 })
        pick([])
        include([])
        attach(false)
        access("")
      }
    }
    if (await sync(config, false, attachments, recovering)) {
      pick([])
      include([])
      attach(false)
      restore("")
      access("")
      if (!state && !recovering) await invite(config)
    }
  }
  const toggle = (values: string[], item: string) =>
    values.includes(item) ? values.filter((v) => v !== item) : [...values, item]
  function devices(config: State, target?: string) {
    void run(async () => {
      if (
        target &&
        !confirm("Revoke this device’s access? Copies already saved there will remain.")
      )
        return
      show(await manage(config.origin, target ? "revoke" : "devices", config.token, target))
    })
  }
  const count = new Set([...selected, ...optionsForGroups(notes, groups, paired)]).size
  const submit = (
    <button
      class="primary"
      disabled={
        blocked ||
        (state
          ? !count && !groups.length
          : recovering
            ? !secret
            : !origin || (mode === "relay" && !token))
      }
      onClick={() => run(pair)}
    >
      {working
        ? "Connecting…"
        : recovering
          ? "Restore sync"
          : state
            ? "Add notes"
            : mode === "relay"
              ? "Connect relay"
              : "Turn on auto-sync"}
      {count > 0 && !recovering ? " · " + count + " selected" : ""}
    </button>
  )
  const picker = (
    <>
      <details>
        <summary>Sync entire collections</summary>
        <p>
          Include existing and future notes in selected collections. Private and hidden notes stay
          local.
        </p>
        <div class="sync-groups">
          {collections.map((group) => (
            <label>
              <input
                type="checkbox"
                checked={groups.includes(group) || state?.collections?.includes(group)}
                disabled={state?.collections?.includes(group)}
                onChange={() => include(toggle(groups, group))}
              />
              {group}
            </label>
          ))}
        </div>
      </details>
      <input
        placeholder="Find notes…"
        aria-label="Find notes to pair"
        value={query}
        onInput={(e) => search(e.currentTarget.value)}
      />
      <div class="pick-notes">
        {options.slice(0, 80).map((n) => {
          const included = groups.includes(n.filePath!.split("/")[0])
          return (
            <label key={n.filePath}>
              <input
                type="checkbox"
                disabled={included}
                checked={included || selected.includes(n.filePath!)}
                onChange={() => pick(toggle(selected, n.filePath!))}
              />
              {n.title}
            </label>
          )
        })}
        {!options.length && <p>No more notes here.</p>}
      </div>
      {(!!count || groups.length > 0) && (
        <label>
          <input type="checkbox" checked={media} onChange={() => attach(!media)} /> Include files
          linked from this selection now
        </label>
      )}
    </>
  )
  return (
    <section class="transfer-panel sync-panel">
      <h2 id="dialog-title">Pair devices</h2>
      {!state ? (
        <>
          <p>
            Save on your phone and pick up on desktop. Changes sync automatically while both apps
            are open. You can work offline.
          </p>
          <label>
            Connection
            <select
              value={mode}
              onChange={(e) => {
                choose(e.currentTarget.value)
                access("")
                restore("")
                warn("")
                host(e.currentTarget.value === "service" ? link.origin || "" : "")
              }}
            >
              <option value="service">Compound Sync</option>
              <option value="cloud">Your cloud storage</option>
              <option value="relay">Private relay</option>
              <option value="restore">Use a recovery key</option>
            </select>
          </label>
          {recovering ? (
            <label>
              Recovery key
              <input
                type="password"
                autoComplete="off"
                value={secret}
                onInput={(e) => restore(e.currentTarget.value)}
              />
            </label>
          ) : (
            <>
              {mode === "cloud" && (
                <p>
                  Use a Compound Sync server connected to WebDAV or a local Google Drive, Dropbox,
                  OneDrive or iCloud Drive folder. Enter the server address below. Never paste cloud
                  credentials here.
                </p>
              )}
              {mode === "service" && link.origin ? (
                <p>End-to-end encrypted · {origin}</p>
              ) : (
                <>
                  <label>
                    {mode === "relay" ? "Relay address" : "Sync server address"}
                    <input
                      type="url"
                      placeholder="https://sync.example.org"
                      value={origin}
                      onInput={(e) => host(e.currentTarget.value)}
                    />
                  </label>
                  <details>
                    <summary>Where do I get this address?</summary>
                    <p>
                      Ask your host or run the included server using docs/relay.md. No public
                      service is bundled. For a one-time transfer, use Pocket’s Export and Restore
                      notes.
                    </p>
                  </details>
                </>
              )}
              {mode === "relay" ? (
                <>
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
                <details>
                  <summary>Server requires a setup key?</summary>
                  <input
                    type="password"
                    autoComplete="off"
                    aria-label="Setup key"
                    value={token}
                    onInput={(e) => access(e.currentTarget.value)}
                  />
                </details>
              )}
              <h3>What to sync</h3>
              <p>
                Start with phone captures only or choose desktop notes too. Paired notes include
                text, tasks, tags and stars.
              </p>
              <details class="choose-notes">
                <summary>Choose notes and collections{count ? " · " + count : ""}</summary>
                {picker}
              </details>
            </>
          )}
          <div class="sync-submit">{submit}</div>
        </>
      ) : (
        <>
          <p>
            {state.paused ? "Auto-sync paused" : "Auto-sync on"} · {paired.size} paired
            {state.last
              ? " · Last sync " +
                new Date(state.last).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
              : ""}
          </p>
          {state.owner && !state.last && !blocked && (
            <p>
              Your selection is saved. Pairing will be available after the first successful sync.
            </p>
          )}
          {state.pendingFiles && !blocked && (
            <p>
              After the first sync, open Synced files → Share linked files to confirm your
              attachments again.
            </p>
          )}
          {code && <Code {...code} />}
          <div class="plan-actions">
            <button
              class="subtle"
              disabled={blocked || (state.owner && !state.last)}
              onClick={() => (code ? reveal(undefined) : run(() => invite(state)))}
            >
              {code ? "Hide code" : state.owner ? "Pair another device" : "Show pairing code"}
            </button>
            <button disabled={blocked} onClick={() => sync()}>
              Sync now
            </button>
            <button
              disabled={blocked}
              onClick={() => configure({ ...state, paused: !state.paused })}
            >
              {state.paused ? "Resume" : "Pause"}
            </button>
          </div>
        </>
      )}
      <p role="status">{error || (busy ? "Syncing…" : status)}</p>
      {conflict && (
        <p>
          Two versions of {conflict}.{" "}
          <button class="subtle" disabled={blocked} onClick={() => sync(state, true)}>
            Keep both versions
          </button>
        </p>
      )}
      {state && (
        <>
          {(state.legacy || !state.device) && (
            <button
              disabled={blocked}
              onClick={() =>
                configure({ ...state, device: state.device || randomId(), legacy: false })
              }
            >
              Include tags, stars and collections
            </button>
          )}
          {state.owner && (
            <details
              onToggle={(e) => {
                if (e.currentTarget.open) devices(state)
              }}
            >
              <summary>Connected devices{list ? " · " + list.devices.length : ""}</summary>
              {list?.devices.length === 0 && <p>No phones paired yet.</p>}
              {list?.devices.map((d) => (
                <div class="plan-actions">
                  Pocket · {new Date(d.added).toLocaleString()} · {d.id.slice(-4)}
                  <button disabled={blocked} onClick={() => devices(state, d.id)}>
                    Revoke
                  </button>
                </div>
              ))}
              {!!list?.expires && (
                <button disabled={blocked} onClick={() => devices(state, "invite")}>
                  Cancel unused code
                </button>
              )}
            </details>
          )}
          <details onToggle={(e) => display(e.currentTarget.open)}>
            <summary>Save recovery key</summary>
            <p>
              Keep this in your password manager. Anyone with it can read and change your synced
              notes{state.owner ? " and manage devices" : ""}.
            </p>
            {key && (
              <input
                aria-label="Recovery key"
                readonly
                value={recovery(state)}
                onFocus={(e) => e.currentTarget.select()}
              />
            )}
            {!state.owner && (
              <p>
                Original pairing key <code>{state.secret}</code>
              </p>
            )}
          </details>
          <details>
            <summary>Add notes or collections</summary>
            {picker}
            {submit}
          </details>
          <details>
            <summary>Synced files · {paired.size}</summary>
            {(state.collections || []).map((group) => (
              <div class="plan-actions">
                {group}
                <button
                  disabled={blocked}
                  onClick={() =>
                    configure({
                      ...state,
                      collections: state.collections?.filter((g) => g !== group),
                    })
                  }
                >
                  Stop adding new notes
                </button>
              </div>
            ))}
            {Object.values(state.files).map((file) => (
              <div>{file}</div>
            ))}
            {!!paired.size && (
              <button
                disabled={blocked}
                onClick={() =>
                  run(async () => {
                    const media = await request<Record<string, string>>("syncMedia", {
                      files: state.files,
                    })
                    if (!Object.keys(media).length) throw Error("No linked files to share.")
                    if (
                      confirm(
                        "Share these attachments with paired devices?\n" +
                          Object.keys(media).join("\n"),
                      )
                    )
                      await sync(state, false, media)
                  })
                }
              >
                Share linked files…
              </button>
            )}
          </details>
          <details>
            <summary>Drafts and appearance</summary>
            <p>
              Other devices can copy unfinished text. Shared drafts stay available until the next
              sync after you save or discard them.
            </p>
            <label>
              <input
                type="checkbox"
                disabled={blocked}
                checked={!!state.drafts}
                onChange={() => configure({ ...state, drafts: !state.drafts })}
              />{" "}
              Share new note drafts
            </label>
            <label>
              <input
                type="checkbox"
                disabled={blocked}
                checked={!!state.theme}
                onChange={() => configure({ ...state, theme: !state.theme })}
              />{" "}
              Use this theme on Pocket
            </label>
            {state.shared
              ?.flatMap((s) => s.drafts)
              .map((d) => (
                <textarea readOnly aria-label="Draft from Pocket" value={d} />
              ))}
          </details>
          <p>{state.origin} · Deleting a local file leaves other copies intact.</p>
          <button
            disabled={blocked}
            onClick={() => {
              disconnect()
              reveal(undefined)
              show(undefined)
              display(false)
              warn("")
            }}
          >
            Disconnect
          </button>
        </>
      )}
    </section>
  )
}
function optionsForGroups(notes: Note[], groups: string[], paired: Set<string>) {
  return notes.flatMap((n) =>
    n.filePath && !paired.has(n.filePath) && groups.includes(n.filePath.split("/")[0])
      ? [n.filePath]
      : [],
  )
}
