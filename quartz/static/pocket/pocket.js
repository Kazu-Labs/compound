const get = (id) => document.getElementById(id)
const field = get("thought")
const statusLine = get("status")
const key = "compound.pocket.v1"
let items = []
function read() {
  const data = JSON.parse(localStorage.getItem(key) || "[]")
  if (!Array.isArray(data)) throw Error()
  return data
}
function save(data) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    items = data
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
  for (const item of items) {
    const article = document.createElement("article")
    const line = document.createElement("div")
    line.textContent = (item.task ? "□ " : "") + item.text
    const time = document.createElement("time")
    time.textContent = item.date
    const remove = document.createElement("button")
    remove.textContent = "Remove"
    remove.onclick = () => {
      if (confirm("Remove this capture from this device?"))
        save(read().filter((i) => i.id !== item.id))
    }
    const footer = document.createElement("footer")
    footer.append(time, remove)
    article.append(line, footer)
    get("items").append(article)
  }
}
function backup() {
  const entries = items.map(({ text, task, id, date }) => {
    const title = text.split("\n")[0].slice(0, 80)
    const body = text.replace(/[\\`*_[\]<>#!~|]/g, "\\$&").replace(/^([-+>]|\d+\.) /gm, "\\$1 ")
    return {
      file: "inbox/pocket-" + id + ".md",
      text: [
        "---",
        "title: " + JSON.stringify(title),
        "date: " + date,
        "tags: [pocket]",
        "---",
        "",
        task ? "- [ ] " + body.replace(/\s+/g, " ") + " 📅 " + date : body,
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
  if (!text) return
  const now = new Date()
  const date = new Date(+now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("")
  try {
    if (save([{ id, date, text, task: get("task").checked }, ...read()])) {
      field.value = ""
      get("task").checked = false
      statusLine.textContent = "Saved on this device."
    }
  } catch {
    statusLine.textContent = "Storage unavailable. Copy your text before closing."
  }
}
function reload() {
  try {
    items = read()
    render()
  } catch {
    statusLine.textContent = "Open in a browser with local storage enabled."
  }
}
reload()
window.addEventListener("storage", reload)
if (location.protocol !== "file:" && "serviceWorker" in navigator)
  navigator.serviceWorker.register("./sw.js").catch(() => {
    statusLine.textContent = "Offline setup failed. Export before closing."
  })
