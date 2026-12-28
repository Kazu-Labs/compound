import { exchange } from "./channel.js"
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
  }
}
async function sync(both = false) {
  if (syncing || editing) return
  const config = settings()
  if (!config) return
  const before = JSON.stringify(read())
  syncing = true
  get("paired").hidden = false
  status.textContent = "Syncing…"
  try {
    const result = await exchange(config, JSON.parse(before).map(wire), config.base, both)
    if (settings()?.secret !== config.secret || editing || JSON.stringify(read()) !== before) {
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
    localStorage.setItem(pairKey, JSON.stringify({ ...config, base: result.next }))
    status.textContent =
      "Synced · " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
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
get("now").onclick = () => sync()
get("both").onclick = () => sync(true)
get("forget").onclick = () => {
  if (confirm("Disconnect from this relay? Your local and encrypted copies stay in place.")) {
    localStorage.removeItem(pairKey)
    get("paired").hidden = true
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
extraControls = (item, line, footer) => {
  const edit = button("Edit", () => {
    if (editing) return
    editing = item.id
    const field = document.createElement("textarea")
    field.setAttribute("aria-label", "Edit note")
    field.value = item.text
    line.replaceChildren(field)
    footer.replaceChildren(
      button("Cancel", () => {
        editing = ""
        render()
      }),
      button("Save changes", () => {
        const text = field.value.trim()
        if (text) update(item, { text })
      }),
    )
    field.focus()
  })
  footer.append(edit)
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
      statusLine.textContent =
        "Download this recording before leaving. Audio stays separate from synced notes."
    }
    session.start()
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
  const pairing = fragment.match(/^#pair=([-\w]{32,128})\.([0-9a-f]{64})$/)
  if (pairing) {
    get("pair").hidden = false
    get("question").textContent =
      "Pair with this trusted notebook? All " +
      items.length +
      " notes on this device and future captures will sync. Only continue if you created this pairing code."
    get("connect").onclick = () => {
      localStorage.setItem(
        pairKey,
        JSON.stringify({
          origin: location.origin,
          token: pairing[1],
          secret: pairing[2],
          base: {},
        }),
      )
      get("pair").hidden = true
      void sync()
    }
    get("cancel").onclick = () => {
      get("pair").hidden = true
    }
  } else if (settings()) void sync()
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
launch()
window.addEventListener("hashchange", launch)
window.addEventListener("beforeunload", (e) => {
  if (editing || pendingDraft || recorder?.state === "recording") {
    e.preventDefault()
    e.returnValue = true
  }
})
window.addEventListener("online", () => sync())
window.addEventListener("focus", () => sync())
setInterval(() => sync(), 45000)
render()
