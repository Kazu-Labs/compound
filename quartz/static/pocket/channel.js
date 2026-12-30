const encode = new TextEncoder()
export function randomId(length = 12) {
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("")
}
function validate(docs) {
  if (
    !Array.isArray(docs) ||
    docs.length > 2500 ||
    new Set(docs.map((d) => d.id)).size !== docs.length ||
    docs.some(
      (d) =>
        typeof d.id !== "string" ||
        !/^[a-f0-9]{24}$/.test(d.id) ||
        typeof d.title !== "string" ||
        !d.title.trim() ||
        d.title.length > 160 ||
        typeof d.text !== "string" ||
        !d.text.trim() ||
        (d.tags !== undefined && (typeof d.tags !== "string" || d.tags.length > 500)) ||
        (d.starred !== undefined && typeof d.starred !== "boolean") ||
        (d.collection !== undefined &&
          !["notes", "daily", "projects", "areas", "resources", "archive", "inbox"].includes(
            d.collection,
          )),
    )
  )
    throw Error("Check the shared notes for an empty body or invalid title.")
}
async function digest(doc) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    encode.encode(
      JSON.stringify([
        doc.id,
        doc.title,
        doc.text,
        ...(doc.tags != null || doc.collection || doc.starred != null
          ? [doc.tags, doc.collection, doc.starred]
          : []),
      ]),
    ),
  )
  return Array.from(new Uint8Array(bytes), (v) => v.toString(16).padStart(2, "0")).join("")
}
// No last-write-wins and no remote deletes. Resolve simultaneous edits by retaining both bodies.
export async function reconcile(local, remote, base, keepBoth = false) {
  validate(local)
  validate(remote)
  const merged = new Map(remote.map((d) => [d.id, d]))
  const apply = [],
    next = { ...base },
    conflicts = []
  let changed = false
  for (const doc of local) {
    const existing = merged.get(doc.id),
      hash = await digest(doc)
    if (!existing && base[doc.id])
      throw Error("The relay has lost a note. Restore its snapshot or pair a new relay.")
    if (!existing || (await digest(existing)) === base[doc.id]) {
      if (!existing || hash !== base[doc.id]) {
        merged.set(doc.id, doc)
        changed = true
      }
      next[doc.id] = hash
    } else {
      const other = await digest(existing)
      if (other !== hash) {
        if (hash !== base[doc.id]) {
          if (!keepBoth) {
            conflicts.push(doc.title)
            continue
          }
          // Commit a copy to the relay before applying it on the other device.
          const copy = {
            ...existing,
            id: randomId(),
            title: ("Other version · " + existing.title).slice(0, 160),
          }
          merged.set(copy.id, copy)
          merged.set(doc.id, doc)
          changed = true
          apply.push(copy)
          next[copy.id] = await digest(copy)
          next[doc.id] = hash
          continue
        }
        apply.push(existing)
      }
      next[doc.id] = other
    }
  }
  const ids = new Set(local.map((d) => d.id))
  for (const doc of remote) {
    if (ids.has(doc.id) || base[doc.id]) continue
    apply.push(doc)
    next[doc.id] = await digest(doc)
  }
  return { docs: [...merged.values()], apply, next, changed, conflicts }
}
function checkOrigin(origin) {
  if (URL.canParse && !URL.canParse(origin)) throw Error("Enter your sync server’s HTTPS address.")
  const url = new URL(origin)
  if (
    url.origin !== origin ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))
    )
  )
    throw Error("Enter a trusted HTTPS address without a path.")
}
export async function manage(origin, action, token, device) {
  checkOrigin(origin)
  const response = await fetch(origin + "/" + action, {
    method: "POST",
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
    headers: {
      "X-Compound-Sync": "1",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(device ? { "X-Compound-Device": device } : {}),
    },
  })
  if (response.status === 422)
    throw Error(
      "This server has no cloud storage configured. Ask the host to connect a folder or WebDAV.",
    )
  if (!response.ok)
    throw Error(
      response.status === 401
        ? action === "join"
          ? "This code expired or was already used. Create another on desktop."
          : "Check the service access key."
        : response.status === 429
          ? "Device or notebook limit reached."
          : "Could not reach Compound Sync. Check the address and retry.",
    )
  const result = await response.json()
  if (
    ["create", "create-cloud", "join", "invite"].includes(action) &&
    !/^[a-f0-9]{24}_[a-f0-9]{64}$/.test(result.token)
  )
    throw Error("Unexpected sync service response.")
  return result
}
export function recovery(config) {
  return (
    "compound-v1." +
    btoa(JSON.stringify([config.origin, config.token, config.secret, !!config.owner]))
  )
}
export function recover(code) {
  try {
    if (!code.startsWith("compound-v1.")) throw Error()
    const [origin, token, secret, owner] = JSON.parse(atob(code.slice(12)))
    checkOrigin(origin)
    if (!/^[-\w]{32,128}$/.test(token) || !/^[a-f0-9]{64}$/.test(secret)) throw Error()
    return { origin, token, secret, owner: owner === true }
  } catch {
    throw Error("Paste the full recovery key from Pair devices.")
  }
}
export const attachmentName =
  /^(?:[a-z0-9-]{1,48}-[a-f0-9]{8}-[a-f0-9]{3}\.(?:jpg|png|webp|gif|pdf)|voice-[a-f0-9]{24}\.(?:webm|m4a|wav))$/
export function attachmentUrl(name, data) {
  if (
    !attachmentName.test(name) ||
    typeof data !== "string" ||
    !/^[a-zA-Z0-9+/]+={0,2}$/.test(data)
  )
    throw Error("Invalid synced attachment.")
  const type = {
    jpg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    pdf: "application/pdf",
    webm: "audio/webm",
    m4a: "audio/mp4",
    wav: "audio/wav",
  }[name.split(".").pop()]
  return "data:" + type + ";base64," + data
}
export async function exchange(config, local, base, keepBoth = false, extras = {}) {
  const { origin, token, secret } = config
  checkOrigin(origin)
  if (!/^[-\w]{32,128}$/.test(token) || !/^[a-f0-9]{64}$/.test(secret))
    throw Error("Use your relay’s HTTPS origin, access token and pairing key.")
  const key = await crypto.subtle.importKey(
    "raw",
    Uint8Array.from(secret.match(/../g), (b) => parseInt(b, 16)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  )
  const fetchSnapshot = async (method, body, etag) => {
    const response = await fetch(origin + "/snapshot", {
      method,
      body,
      headers: {
        Authorization: "Bearer " + token,
        ...(etag ? { "If-Match": etag } : {}),
        ...(method === "GET" && config.etag && !keepBoth ? { "If-None-Match": config.etag } : {}),
      },
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    })
    if (response.status === 304 && method === "GET" && config.etag) return response
    if (response.status === 410)
      throw Error("The synced copy is missing. Restore the server snapshot before syncing again.")
    if (!response.ok)
      throw Error(
        response.status === 401
          ? "Access denied. Check the relay token or pair again."
          : response.status === 413
            ? "Shared notes exceed the relay limit."
            : "Relay busy or changed. Retry sync.",
      )
    return response
  }
  // Skip unchanged downloads only when the local content exactly matches the last read.
  const fingerprint = await digest({
    id: token,
    title: secret,
    text: JSON.stringify([local, base, extras]),
  })
  if (fingerprint !== config.fingerprint) config = { ...config, etag: undefined }
  const response = await fetchSnapshot("GET")
  if (response.status === 304)
    return { unchanged: true, apply: [], next: base, conflicts: [], etag: config.etag, fingerprint }
  const etag = response.headers.get("etag")
  if (!etag) throw Error("Missing relay revision.")
  const payload = new Uint8Array(await response.arrayBuffer())
  let remote = [],
    devices = {},
    media = {}
  if (payload.length) {
    try {
      const json = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: payload.slice(0, 12) },
        key,
        payload.slice(12),
      )
      const packet = JSON.parse(new TextDecoder().decode(json))
      if (Array.isArray(packet)) remote = packet
      else if (packet.version === 2) ({ notes: remote, devices, media } = packet)
      else throw Error()
    } catch {
      throw Error("Cannot open relay data. Use the original pairing key.")
    }
  } else if (extras.restoring || Object.keys(base).length)
    throw Error("Relay empty. Check the server before syncing.")
  const result = await reconcile(local, remote, base, keepBoth)
  validate(result.docs)
  const previous = JSON.stringify([devices, media])
  if (extras.device && /^[a-f0-9]{24}$/.test(extras.device)) {
    if (extras.share) devices[extras.device] = extras.share
    else delete devices[extras.device]
  }
  for (const [name, data] of Object.entries(extras.media || {})) {
    if (media[name] && media[name] !== data)
      throw Error("An attachment changed. Save a separate copy.")
    media[name] = data
  }
  for (const [name, data] of Object.entries(media)) attachmentUrl(name, data)
  const shared = Object.entries(devices)
    .filter(([id]) => id !== extras.device)
    .map(([, item]) => item)
  for (const item of shared) {
    if (
      !Array.isArray(item.drafts) ||
      item.drafts.some((d) => typeof d !== "string") ||
      !["light", "dark", undefined].includes(item.theme)
    )
      throw Error("Invalid device preferences.")
  }
  if (
    !result.conflicts.length &&
    (result.changed || !payload.length || previous !== JSON.stringify([devices, media]))
  ) {
    const packet =
      Object.keys(devices).length || Object.keys(media).length
        ? { version: 2, notes: result.docs, devices, media }
        : result.docs
    const data = encode.encode(JSON.stringify(packet))
    if (data.length > 2999972) throw Error("Shared notes exceed the 3 MB relay limit.")
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data)
    await fetchSnapshot("PUT", new Blob([iv, cipher]), etag)
  } else if (!result.apply.length && !result.conflicts.length) {
    return { ...result, shared, media, etag, fingerprint }
  }
  return { ...result, shared, media }
}

// Browser timers can be suspended. Check immediately on return and coalesce bursts
// of edits. The clients defer while an editor owns a note.
export function autoSync(run) {
  let timer
  const check = () => {
    if (document.visibilityState !== "hidden" && navigator.onLine !== false) void run()
  }
  const changed = () => {
    clearTimeout(timer)
    timer = setTimeout(check, 800)
  }
  const interval = setInterval(check, 15000)
  const events = ["online", "focus", "pageshow", "compound-change"]
  for (const event of events) window.addEventListener(event, changed)
  document.addEventListener("visibilitychange", changed)
  changed()
  return () => {
    clearInterval(interval)
    clearTimeout(timer)
    for (const event of events) window.removeEventListener(event, changed)
    document.removeEventListener("visibilitychange", changed)
  }
}
