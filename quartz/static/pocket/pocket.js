const get = (id) => document.getElementById(id)
const field = get("thought")
const statusLine = get("status")
const key = "compound.pocket.v1"
let items = []
let photo = "",
  editing = ""
let changed = () => {}
let renderControls = () => () => {}
// Each in-progress capture has a separate key. Draft sharing is separate from exports.
const draftPrefix = "compound.pocket.draft."
let activeDraft = "",
  lastDraft = "",
  pendingDraft = false
function clearDraft() {
  if (activeDraft && localStorage.getItem(activeDraft) === lastDraft)
    localStorage.removeItem(activeDraft)
  activeDraft = lastDraft = ""
  pendingDraft = false
}
function draftList() {
  const container = get("drafts")
  container.replaceChildren()
  try {
    const rows = []
    for (let i = 0; i < localStorage.length; i++) {
      const id = localStorage.key(i)
      if (!id?.startsWith(draftPrefix) || id === activeDraft) continue
      try {
        const data = JSON.parse(localStorage.getItem(id))
        if (typeof data?.text === "string") rows.push({ ...data, id })
      } catch {
        /* Ignore incomplete storage records. */
      }
    }
    for (const row of rows.sort((a, b) => b.time - a.time)) {
      const resume = document.createElement("button")
      resume.type = "button"
      resume.textContent = "Resume · " + (row.text.trim().slice(0, 65) || "Photo")
      resume.onclick = () => {
        if (pendingDraft) {
          statusLine.textContent = "Save your current thought before switching."
          return
        }
        restoreDraft(row.id)
        field.focus()
      }
      container.append(resume)
    }
    return rows[0]?.id
  } catch {
    return
  }
}
function restoreDraft(id) {
  try {
    if (!id?.startsWith(draftPrefix)) return
    const raw = localStorage.getItem(id)
    const row = JSON.parse(raw)
    if (typeof row?.text !== "string") return
    activeDraft = id
    lastDraft = raw
    field.value = row.text
    get("task").checked = row.task === true
    photo =
      typeof row.photo === "string" && row.photo.startsWith("data:image/jpeg;base64,")
        ? row.photo
        : ""
    if (photo) get("photo-preview").src = photo
    get("photo-preview").hidden = !photo
    get("pick-photo").textContent = photo ? "Remove photo" : "Photo"
    get("discard").hidden = false
    statusLine.textContent = "Draft restored. Choose Save here to add it to your notes."
    draftList()
  } catch {
    statusLine.textContent = "Could not open this draft."
  }
}
function keepDraft() {
  const text = field.value
  get("discard").hidden = !text && !photo
  try {
    if (!text && !photo) {
      clearDraft()
      statusLine.textContent = "Ready for a new thought."
      draftList()
      return
    }
    if (!activeDraft || localStorage.getItem(activeDraft) !== lastDraft) {
      activeDraft = draftPrefix + crypto.randomUUID()
      lastDraft = ""
      draftList()
    }
    const raw = JSON.stringify({ text, task: get("task").checked, photo, time: Date.now() })
    localStorage.setItem(activeDraft, raw)
    lastDraft = raw
    pendingDraft = false
    statusLine.textContent = "Draft on this device · Save here to finish."
  } catch {
    pendingDraft = true
    statusLine.textContent = "Draft unavailable. Save or copy your text before leaving."
  }
}
field.addEventListener("input", keepDraft)
get("task").addEventListener("change", () => {
  if (field.value || photo) keepDraft()
})
get("discard").onclick = () => {
  if (!confirm("Discard this unfinished thought?")) return
  field.value = photo = ""
  get("task").checked = false
  get("photo-preview").hidden = true
  get("pick-photo").textContent = "Photo"
  keepDraft()
  field.focus()
}
function asBody(item) {
  if (item.markdown) return item.text
  const body = item.text.replace(/[\\`*_[\]<>#!~|]/g, "\\$&").replace(/^([-+>]|\d+\.) /gm, "\\$1 ")
  return (
    (item.task ? "- [ ] " + body.replace(/\s+/g, " ") + " 📅 " + item.date : body) +
    (item.photo ? "\n\n![Photo](" + item.photo + ")" : "")
  )
}
function read() {
  const data = JSON.parse(localStorage.getItem(key) || "[]")
  if (!Array.isArray(data)) throw Error()
  return data
}
function save(data, manual = true) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    items = data
    if (manual) changed()
    render()
    return true
  } catch {
    statusLine.textContent = "Can’t save on this device. Copy your text before closing."
    return false
  }
}
function render() {
  get("items").replaceChildren()
  get("count").textContent = items.length + " saved here"
  get("export").hidden = !items.length
  get("share").hidden = !items.length || !navigator.canShare
  const extraControls = renderControls()
  const query = (get("search").value || "").toLowerCase()
  for (const item of items) {
    const article = document.createElement("article")
    if (
      query &&
      ![item.title, item.text, item.collection, item.tags, item.starred ? "starred" : ""]
        .join(" ")
        .toLowerCase()
        .includes(query)
    )
      continue
    if (
      item.title &&
      item.title !== item.text.trim() &&
      item.title !==
        item.text
          .split("\n")[0]
          .replace(/^- \[ \] /, "")
          .replace(/ 📅 .+$/, "")
    ) {
      const heading = document.createElement("h3")
      heading.textContent = item.title
      article.append(heading)
    }
    const line = document.createElement("div")
    const picture =
      item.photo || item.text.match(/!\[Photo\]\((data:image\/jpeg;base64,[a-zA-Z0-9+/=]+)\)/)?.[1]
    if (picture) {
      const image = document.createElement("img")
      image.src = picture
      image.alt = "Attached photo"
      article.append(image)
    }
    line.textContent =
      (item.task ? "□ " : "") +
      item.text.replace(/!\[Photo\]\(data:image\/jpeg;base64,[a-zA-Z0-9+/=]+\)/g, "")
    const time = document.createElement("time")
    time.textContent = item.date
    const remove = document.createElement("button")
    remove.textContent = "Remove"
    remove.onclick = () => {
      if (editing) return
      if (confirm("Remove this capture from this device?"))
        save(read().filter((i) => i.id !== item.id))
    }
    const footer = document.createElement("footer")
    footer.append(time)
    extraControls(item, line, footer)
    footer.append(remove)
    article.append(line, footer)
    get("items").append(article)
  }
  if (items.length && get("items").childElementCount === 0)
    get("items").textContent = "No matching notes."
}
function backup() {
  const entries = items.map((item) => {
    const { id, date } = item
    const title = item.title || item.text.split("\n")[0].slice(0, 80)
    return {
      file: "inbox/pocket-" + id + ".md",
      text: [
        "---",
        "title: " + JSON.stringify(title),
        "date: " + date,
        "tags: " +
          JSON.stringify(
            (item.tags ?? "pocket")
              .split(",")
              .map((tag) => tag.trim())
              .filter(Boolean),
          ),
        "---",
        "",
        asBody(item),
        "",
      ].join("\n"),
    }
  })
  return new File(
    [JSON.stringify({ format: "compound-markdown-v1", entries })],
    "Compound-Pocket.json",
    { type: "application/json" },
  )
}
get("export").onclick = () => {
  const a = document.createElement("a")
  const file = backup()
  a.download = file.name
  a.href = URL.createObjectURL(file)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
  statusLine.textContent = "Open the JSON file in Compound using Restore notes."
}
get("share").onclick = async () => {
  try {
    const files = [backup()]
    if (!navigator.canShare({ files })) throw Error()
    await navigator.share({ files })
  } catch (e) {
    if (e.name !== "AbortError")
      statusLine.textContent = "Sharing isn’t available. Use Export instead."
  }
}
document.querySelector("form").onsubmit = (e) => {
  e.preventDefault()
  const text = field.value.trim()
  if (editing) {
    statusLine.textContent = "Finish editing the open note before saving another."
    return
  }
  if (!text) return
  const now = new Date()
  const date = new Date(+now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("")
  try {
    if (save([{ id, date, text, task: get("task").checked, photo }, ...read()])) {
      try {
        clearDraft()
      } catch {
        pendingDraft = false
      }
      get("discard").hidden = true
      draftList()
      if (get("search").value) {
        get("search").value = ""
        render()
      }
      photo = ""
      get("photo-preview").hidden = true
      get("pick-photo").textContent = "Photo"
      field.value = ""
      get("task").checked = false
      statusLine.textContent = "Saved on this device."
    }
  } catch {
    statusLine.textContent = "Storage unavailable. Copy your text before closing."
  }
}
function reload() {
  if (editing) return
  try {
    items = read()
    render()
  } catch {
    statusLine.textContent = "Open in a browser with local storage enabled."
  }
}
reload()
const recentDraft = draftList()
if (!location.hash && recentDraft) restoreDraft(recentDraft)
window.addEventListener("storage", (e) => {
  if (e.key === key || !e.key) reload()
  if (!e.key || e.key.startsWith(draftPrefix)) draftList()
})
if (location.protocol !== "file:" && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {
    statusLine.textContent = "Offline setup failed. Export before closing."
  })
