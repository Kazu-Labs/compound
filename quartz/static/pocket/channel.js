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
        !d.text.trim(),
    )
  )
    throw Error("Check the shared notes for an empty body or invalid title.")
}
async function digest(doc) {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    encode.encode(JSON.stringify([doc.id, doc.title, doc.text])),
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
export async function exchange(config, local, base, keepBoth = false) {
  const { origin, token, secret } = config
  const url = new URL(origin)
  if (
    url.origin !== origin ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))
    ) ||
    !/^[-\w]{32,128}$/.test(token) ||
    !/^[a-f0-9]{64}$/.test(secret)
  )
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
      headers: { Authorization: "Bearer " + token, ...(etag ? { "If-Match": etag } : {}) },
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok)
      throw Error(
        response.status === 401
          ? "Check the relay token."
          : response.status === 413
            ? "Shared notes exceed the relay limit."
            : "Relay busy or changed. Retry sync.",
      )
    return response
  }
  const response = await fetchSnapshot("GET")
  const etag = response.headers.get("etag")
  if (!etag) throw Error("Missing relay revision.")
  const payload = new Uint8Array(await response.arrayBuffer())
  let remote = []
  if (payload.length) {
    try {
      const json = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: payload.slice(0, 12) },
        key,
        payload.slice(12),
      )
      remote = JSON.parse(new TextDecoder().decode(json))
    } catch {
      throw Error("Cannot open relay data. Use the original pairing key.")
    }
  } else if (Object.keys(base).length) throw Error("Relay empty. Check the server before syncing.")
  const result = await reconcile(local, remote, base, keepBoth)
  if (!result.conflicts.length && (result.changed || !payload.length)) {
    const data = encode.encode(JSON.stringify(result.docs))
    if (data.length > 2999972) throw Error("Shared notes exceed the 3 MB relay limit.")
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data)
    await fetchSnapshot("PUT", new Blob([iv, cipher]), etag)
  }
  return result
}
