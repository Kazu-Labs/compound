import { exchange, manage, autoSync, randomId, attachmentUrl } from "./channel.js"
import { splitSchedule, finishTask } from "./schedule.js"

const pairKey = "compound.pocket.pair"
const today = () => {
  const d = new Date()
  return new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
const status = get("connection")
let syncing = false,
  timer
function settings() {
  try {
    return JSON.parse(localStorage.getItem(pairKey) || "null")
  } catch {
    return null
  }
}
function wire(item) {
  return {
    id: item.id,
    title: item.title || item.text.split("\n")[0].slice(0, 80).trim() || "Pocket note",
    text: asBody(item),
    tags: item.tags ?? "pocket",
    collection: item.collection ?? "inbox",
    starred: item.starred === true,
  }
}
const mediaKey = "compound.pocket.media"
function mediaFiles() {
  return JSON.parse(localStorage.getItem(mediaKey) || "{}")
}
function drafts() {
  const rows = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (key?.startsWith(draftPrefix)) {
      const row = JSON.parse(localStorage.getItem(key))
      if (typeof row?.text === "string" && row.text.trim()) rows.push(row.text)
    }
  }
  return rows
}
function preferences(config) {
  get("paired").hidden = !config
  get("share-drafts").checked = !!config?.drafts
  get("pause").textContent = config?.paused ? "Resume" : "Pause"
  document.documentElement.dataset.theme = config?.shared?.find((item) => item.theme)?.theme || ""
  const list = get("remote-drafts")
  list.replaceChildren()
  for (const text of config?.shared?.flatMap((item) => item.drafts) || []) {
    list.append(
      button("Copy draft · " + text.slice(0, 32), () => {
        if (field.value || photo) {
          statusLine.textContent = "Save your current thought first."
          return
        }
        field.value = text
        keepDraft()
        field.focus()
      }),
    )
  }
}
async function sync(both = false, manual = false) {
  if (syncing || editing) return
  const config = settings()
  if (!config || (config.paused && !manual)) return
  syncing = true
  get("paired").hidden = false
  status.textContent = "Syncing…"
  try {
    const before = JSON.stringify(read())
    const device = config.device || randomId()
    const share = config.drafts ? { drafts: drafts() } : undefined
    const media = mediaFiles()
    const items = JSON.parse(before)
    const docs = items.map(wire)
    const outgoing = Object.fromEntries(
      Object.entries(media).filter(([name]) =>
        docs.some((doc) => doc.text.includes("attachments/" + name + ")")),
      ),
    )
    const result = await exchange(
      config,
      config.legacy || !config.device
        ? docs.map((doc, i) =>
            items[i].collection ? doc : { id: doc.id, title: doc.title, text: doc.text },
          )
        : docs,
      config.base,
      both,
      { device, share, media: outgoing },
    )
    if (
      JSON.stringify(settings()) !== JSON.stringify(config) ||
      editing ||
      JSON.stringify(read()) !== before
    ) {
      status.textContent = "Device changed · waiting to sync"
      return
    }
    get("both").hidden = !result.conflicts.length
    if (result.conflicts.length) {
      status.textContent =
        "Two edits · " +
        result.conflicts.join(", ") +
        ". Keep both to save the other version separately."
      return
    }
    if (result.media && Object.keys(result.media).length) {
      localStorage.setItem(mediaKey, JSON.stringify({ ...media, ...result.media }))
      if (!result.apply.length) render()
    }
    if (result.apply.length) {
      const updates = new Map(
        result.apply.map((n) => [n.id, { ...n, date: today(), markdown: true }]),
      )
      const refreshed = read().map((n) => {
        const update = updates.get(n.id)
        updates.delete(n.id)
        return update || n
      })
      if (!save([...updates.values(), ...refreshed], false))
        throw Error("Storage full. Export notes to free space.")
    }
    const next = {
      ...config,
      legacy: config.legacy || !config.device,
      device,
      base: result.next,
      shared: result.shared ?? config.shared,
      etag: result.etag,
      fingerprint: result.fingerprint,
    }
    localStorage.setItem(pairKey, JSON.stringify(next))
    preferences(next)
    status.textContent =
      (config.paused ? "Paused · synced " : "Synced · ") +
      new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  } catch (e) {
    status.textContent =
      e.message === "Failed to fetch"
        ? "Offline · changes stay here until you reconnect"
        : e.message
  } finally {
    syncing = false
  }
}
changed = () => {
  clearTimeout(timer)
  timer = setTimeout(() => sync(), 600)
}
function option(changes) {
  const config = settings()
  if (!config) return
  const next = { ...config, ...changes }
  localStorage.setItem(pairKey, JSON.stringify(next))
  preferences(next)
  if (next.paused) status.textContent = "Auto-sync paused"
  else changed()
}
get("pause").onclick = () => option({ paused: !settings()?.paused })
get("share-drafts").onchange = () => option({ drafts: get("share-drafts").checked })
get("now").onclick = () => sync(false, true)
get("both").onclick = () => sync(true, true)
get("forget").onclick = () => {
  if (confirm("Disconnect from this relay? Your local and encrypted copies stay in place.")) {
    localStorage.removeItem(pairKey)
    preferences(null)
    status.textContent = "Disconnected"
  }
}
get("search").oninput = () => {
  if (!editing) render()
}
function update(item, fields) {
  const data = read()
  const previous = data.find((n) => n.id === item.id)
  if (JSON.stringify(previous) !== JSON.stringify(item)) {
    statusLine.textContent = "This note changed. Copy your edits before reloading."
    return
  }
  editing = ""
  if (!save(data.map((n) => (n.id === item.id ? { ...n, ...fields } : n)))) editing = item.id
}
function button(label, click) {
  const b = document.createElement("button")
  b.textContent = label
  b.onclick = click
  return b
}
// Read the potentially large media cache once per list render.
renderControls = () => {
  const media = mediaFiles()
  const config = settings()
  return (item, line, footer) => addControls(item, line, footer, media, config)
}
function addControls(item, line, footer, media, config) {
  const edit = button("Edit", () => {
    if (editing) return
    editing = item.id
    const field = document.createElement("textarea")
    const tags = document.createElement("input")
    tags.type = "text"
    tags.maxLength = 500
    tags.className = "edit-tags"
    tags.placeholder = "Tags, separated by commas"
    tags.setAttribute("aria-label", "Tags")
    tags.value = item.tags ?? "pocket"
    field.setAttribute("aria-label", "Edit note")
    field.value = item.text
    line.replaceChildren(field)
    if (settings() && !settings().legacy) line.append(tags)
    footer.replaceChildren(
      button("Cancel", () => {
        editing = ""
        render()
      }),
      button("Save changes", () => {
        const text = field.value.trim()
        if (text) update(item, { text, tags: tags.value })
      }),
    )
    field.focus()
  })
  footer.append(edit)
  if ((config?.device && !config.legacy) || item.collection) {
    const star = button(item.starred ? "Unstar" : "Star", () => {
      if (!editing) update(item, { starred: !item.starred })
    })
    star.setAttribute("aria-pressed", String(!!item.starred))
    footer.append(star)
    const details = document.createElement("time")
    details.textContent = [item.collection, item.tags].filter(Boolean).join(" · ")
    if (details.textContent) footer.append(details)
  }
  const links = new Set(
    Array.from(item.text.matchAll(/attachments\/([a-z0-9.-]+)\)/g), (m) => m[1]),
  )
  for (const name of links) {
    if (!Object.hasOwn(media, name)) continue
    const data = media[name]
    const url = attachmentUrl(name, data)
    const link = document.createElement("a")
    link.download = name
    link.href = url
    link.textContent = "Save " + name
    if (url.startsWith("data:audio/")) {
      const audio = document.createElement("audio")
      audio.controls = true
      audio.src = url
      footer.append(audio)
    } else if (url.startsWith("data:image/")) {
      const image = document.createElement("img")
      image.alt = name
      image.src = url
      footer.append(image)
    }
    footer.append(link)
  }
  if (item.task || item.markdown) {
    const text = asBody(item)
    let fence = ""
    line.replaceChildren()
    let cursor = 0
    for (const match of text.matchAll(/^.*$/gm)) {
      const raw = match[0].trim()
      if (fence) {
        if (raw.startsWith(fence)) fence = ""
        continue
      }
      if (/^(?:~~~|```)/.test(raw)) {
        fence = raw.slice(0, 3)
        continue
      }
      const box = raw.match(/^(?:[-*+]|\d+[.)])\s+\[ \]\s+(.+)/)
      if (!box) continue
      const schedule = splitSchedule(box[1]),
        end = match.index + match[0].trimEnd().length
      const offset = match.index + match[0].indexOf("[ ]") + 1
      const plain = (part) =>
        part.replace(/!\[Photo\]\(data:image\/jpeg;base64,[a-zA-Z0-9+/=]+\)/g, "")
      line.append(plain(text.slice(cursor, match.index)).trimEnd())
      cursor = match.index + match[0].length
      const complete = button(
        "□  " +
          schedule.task +
          (schedule.due ? " · " + schedule.due : "") +
          (schedule.time ? " " + schedule.time : ""),
        () => {
          if (editing) return
          const next = finishTask(text, {
            ...schedule,
            end,
            offset,
            suffix: end - box[1].length + schedule.task.length,
          })
          update(item, { ...wire(item), text: next, markdown: true, task: false, photo: "" })
        },
      )
      complete.className = "task"
      complete.setAttribute("aria-label", "Complete " + schedule.task)
      line.append(complete)
    }
    line.append(
      text
        .slice(cursor)
        .trimStart()
        .replace(/!\[Photo\]\(data:image\/jpeg;base64,[a-zA-Z0-9+/=]+\)/g, ""),
    )
  }
}
get("pick-photo").onclick = () => {
  if (photo) {
    photo = ""
    get("photo-preview").hidden = true
    get("pick-photo").textContent = "Photo"
    keepDraft()
    return
  }
  get("photo").click()
}
get("photo").onchange = async (e) => {
  try {
    const file = e.target.files[0]
    if (!file) return
    const image = await createImageBitmap(file)
    const scale = Math.min(1, 900 / Math.max(image.width, image.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height)
    image.close()
    photo = canvas.toDataURL("image/jpeg", 0.72)
    get("photo-preview").src = photo
    get("photo-preview").hidden = false
    get("pick-photo").textContent = "Remove photo"
    if (!field.value) field.value = "Photo · " + today()
    keepDraft()
  } catch {
    statusLine.textContent = "Try a smaller JPEG or PNG."
  }
  e.target.value = ""
}
get("dictate").onclick = async () => {
  const Speech = window.SpeechRecognition || window.webkitSpeechRecognition
  try {
    if (!Speech || !("processLocally" in Speech.prototype)) throw Error()
    const recognition = new Speech()
    recognition.lang = navigator.language
    recognition.processLocally = true
    recognition.onresult = (e) => {
      field.value = (field.value + " " + e.results[0][0].transcript).trim()
      keepDraft()
      if (!pendingDraft) statusLine.textContent = "Check your transcript before saving."
    }
    recognition.onerror = () => {
      statusLine.textContent = "Check microphone access and offline language support."
    }
    recognition.start()
    statusLine.textContent = "Listening on this device…"
  } catch {
    statusLine.textContent = "On-device dictation unavailable. Try your keyboard microphone."
  }
}
let recorder
get("record").onclick = async () => {
  if (recorder?.state === "recording") {
    recorder.stop()
    return
  }
  let stream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const session = (recorder = new MediaRecorder(stream))
    const parts = []
    session.ondataavailable = (e) => parts.push(e.data)
    session.onstop = () => {
      stream.getTracks().forEach((t) => t.stop())
      get("record").textContent = "Record voice"
      const a = get("keep"),
        player = get("audio")
      if (player.src) URL.revokeObjectURL(player.src)
      a.href = player.src = URL.createObjectURL(new Blob(parts, { type: session.mimeType }))
      player.hidden = a.hidden = false
      a.download = session.mimeType.includes("mp4") ? "Voice.m4a" : "Voice.webm"
      statusLine.textContent = "Save a voice note to include it in sync, or download the recording."
      get("save-voice").hidden = false
      get("save-voice").onclick = async () => {
        if (editing) return
        try {
          const blob = await (await fetch(player.src)).blob()
          if (blob.size > 1500000) throw Error()
          const reader = new FileReader()
          const data = await new Promise((resolve, reject) => {
            reader.onload = () => resolve(reader.result.split(",")[1])
            reader.onerror = reject
            reader.readAsDataURL(blob)
          })
          const id = randomId()
          const name = "voice-" + id + (session.mimeType.includes("mp4") ? ".m4a" : ".webm")
          const prior = mediaFiles()
          localStorage.setItem(mediaKey, JSON.stringify({ ...prior, [name]: data }))
          if (
            !save([
              {
                id,
                date: today(),
                title: "Voice note · " + today(),
                markdown: true,
                text: "[Voice recording](attachments/" + name + ")",
              },
              ...read(),
            ])
          ) {
            localStorage.setItem(mediaKey, JSON.stringify(prior))
            return
          }
          get("save-voice").hidden = true
          statusLine.textContent = "Voice note saved here."
        } catch {
          statusLine.textContent = "Try a shorter recording or download the audio instead."
        }
      }
    }
    session.start()
    get("save-voice").hidden = true
    get("record").textContent = "Stop recording"
    setTimeout(() => {
      if (session.state === "recording") session.stop()
    }, 120000)
  } catch {
    stream?.getTracks().forEach((t) => t.stop())
    statusLine.textContent = "Microphone unavailable."
  }
}
function launch() {
  const fragment = location.hash
  if (fragment && location.protocol !== "file:") history.replaceState(null, "", location.pathname)
  const pairing = fragment.match(/^#(?:pair|join)=([-\w]{32,128})\.([0-9a-f]{64})$/)
  if (pairing) {
    get("pair").hidden = false
    get("question").textContent =
      "Pair with this trusted notebook? All " +
      items.length +
      " saved notes here, their shared files and future captures will sync. Only continue if you created this pairing code."
    get("connect").onclick = async () => {
      if (settings()) {
        status.textContent = "Disconnect the current notebook before pairing again."
        return
      }
      get("connect").disabled = true
      try {
        const token = fragment.startsWith("#join=")
          ? (await manage(location.origin, "join", pairing[1])).token
          : pairing[1]
        const config = {
          origin: location.origin,
          token,
          secret: pairing[2],
          base: {},
          device: randomId(),
        }
        localStorage.setItem(pairKey, JSON.stringify(config))
        preferences(config)
        get("pair").hidden = true
        void sync()
      } catch (e) {
        status.textContent =
          e.message === "Failed to fetch" ? "Connect to the internet to pair." : e.message
      } finally {
        get("connect").disabled = false
      }
    }
    get("cancel").onclick = () => {
      get("pair").hidden = true
    }
  } else if (settings()?.paused) status.textContent = "Auto-sync paused"
  if (fragment.startsWith("#share=")) {
    try {
      const shared = decodeURIComponent(fragment.slice(7))
      if (pendingDraft) throw Error()
      if (field.value || photo) {
        activeDraft = lastDraft = photo = ""
        get("photo-preview").hidden = true
        get("pick-photo").textContent = "Photo"
        get("task").checked = false
      }
      field.value = shared
      keepDraft()
    } catch {
      statusLine.textContent = "This share could not be opened."
    }
  }
  if (fragment === "#task" || fragment === "#write") {
    get("task").checked = fragment === "#task"
    if (field.value || photo) keepDraft()
  }
  if (["#task", "#write"].includes(fragment)) field.focus()
  if (fragment === "#search") get("search").focus()
}
preferences(settings())
launch()
window.addEventListener("hashchange", launch)
window.addEventListener("beforeunload", (e) => {
  if (editing || pendingDraft || recorder?.state === "recording") {
    e.preventDefault()
    e.returnValue = true
  }
})
window.addEventListener("offline", () => {
  if (settings() && !settings().paused)
    status.textContent = "Offline · changes stay here until you reconnect"
})
window.addEventListener("storage", (event) => {
  if (event.key === pairKey) preferences(settings())
})
autoSync(() => sync())
render()
