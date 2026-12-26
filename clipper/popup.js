// activeTab lasts only for the page where the user invoked the extension.
const kind = document.querySelector("#kind")
const port = document.querySelector("#port")
const message = document.querySelector("[role=status]")
async function prepare() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!/^https?:\/\//.test(tab.url)) throw Error()
  const url = new URL(tab.url)
  if (url.username || url.password || url.href.length > 4096) throw Error()
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      const article =
        document.querySelector("article") || document.querySelector("main") || document.body
      return {
        selection: window.getSelection()?.toString().trim().slice(0, 60001),
        article: article.innerText.trim().slice(0, 60001),
      }
    },
  })
  document.querySelector("#title").textContent = tab.title.slice(0, 120)
  kind.options[0].disabled = !result.selection
  kind.options[1].disabled = !result.article
  kind.value = result.selection ? "selection" : "link"
  port.value = localStorage.getItem("port") || "8080"
  function describe() {
    const text = result[kind.value] || ""
    message.textContent =
      text.length > 60000 ? "Only the first 60,000 characters will be sent." : ""
  }
  kind.addEventListener("change", describe)
  describe()
  document.querySelector("button").disabled = false
  document.querySelector("form").addEventListener("submit", async (e) => {
    e.preventDefault()
    if (!port.validity.valid) return
    const text = (result[kind.value] || "").slice(0, 60000)
    const clip = { title: tab.title.slice(0, 90), source: url.href, text }
    // The fragment stays in the browser. Compound removes it before showing the draft.
    const target =
      "http://127.0.0.1:" +
      port.valueAsNumber +
      "/#clip=" +
      encodeURIComponent(JSON.stringify(clip))
    localStorage.setItem("port", port.value)
    await chrome.tabs.create({ url: target })
    window.close()
  })
}
prepare().catch(() => {
  document.querySelector("#title").textContent = "Open a regular web page to save it."
})
