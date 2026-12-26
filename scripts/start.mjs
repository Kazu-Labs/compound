// The platform launchers supply a verified private Node distribution.
// Keep this entry point free of npm imports until npm ci has finished.
import { fork, spawn, spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { createServer } from "node:net"
import { delimiter, dirname, join } from "node:path"
import { once } from "node:events"

const bin = dirname(process.execPath)
const windows = process.platform === "win32"
const npm = join(bin, windows ? "" : "../lib", "node_modules/npm/bin/npm-cli.js")
process.env.PATH = bin + delimiter + process.env.PATH

function install() {
  const stamp = "node_modules/.compound-install"
  const hash = createHash("sha256").update(
    [process.platform, process.arch, process.version].join("/"),
  )
  for (const file of ["package.json", "package-lock.json", ".npmrc"])
    hash.update(readFileSync(file))
  const id = hash.digest("hex")
  if (
    existsSync(stamp) &&
    readFileSync(stamp, "utf8") === id &&
    existsSync("node_modules/.package-lock.json")
  )
    return
  console.log("Installing Compound dependencies. This may take a few minutes…")
  const result = spawnSync(
    process.execPath,
    [npm, "ci", "--include=dev", "--no-audit", "--no-fund"],
    { stdio: "inherit" },
  )
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(1)
  writeFileSync(stamp, id)
}

async function freePort(preferred) {
  const probe = createServer()
  try {
    probe.listen(preferred, "127.0.0.1")
    await once(probe, "listening")
    return probe.address().port
  } catch (error) {
    if (preferred && error.code === "EADDRINUSE") return freePort(0)
    throw error
  } finally {
    probe.close()
  }
}

function openBrowser(url) {
  const [command, ...args] = windows
    ? ["rundll32.exe", "url.dll,FileProtocolHandler"]
    : [process.platform === "darwin" ? "open" : "xdg-open"]
  const browser = spawn(command, [...args, url], { stdio: "ignore" })
  const fallback = () => console.log("Open " + url + " in your browser.")
  browser.on("error", fallback)
  browser.on("exit", (code) => {
    if (code) fallback()
  })
}

install()
console.log("Starting Compound…")
await import("./build-index.mjs")
const port = await freePort(8080)
const wsPort = await freePort(3001)
const url = "http://127.0.0.1:" + port + "/"
const child = fork("quartz/bootstrap-cli.mjs", [
  "build",
  "--serve",
  "--capture",
  "--desktop",
  "--port",
  String(port),
  "--wsPort",
  String(wsPort),
])
const smoke = process.env.COMPOUND_SMOKE_TEST === "1"
let ready = false
child.on("exit", (code, signal) => {
  if (signal === "SIGINT" || (smoke && ready)) return
  process.exitCode = code || 1
})
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal))
child.once("message", async () => {
  try {
    const page = await fetch(url)
    if (!page.ok || !(await page.text()).includes('data-capture="true"'))
      throw new Error("Missing note composer")
    const index = await fetch(url + "static/contentIndex.json")
    if (!index.ok || !(await index.json()).index) throw new Error("Missing vault index")
    if (smoke) {
      const dates = await fetch(url + "static/dates.json")
      if (!dates.ok) throw new Error("Missing note dates")
      const info = await fetch(url + "_compound/vault", {
        method: "POST",
        headers: { origin: new URL(url).origin, "content-type": "application/json" },
        body: JSON.stringify({ action: "info" }),
      })
      if (!info.ok || !(await info.json()).id) throw new Error("Notebook tools unavailable")
      const loader = await fetch(url + "static/compound-index.js")
      if (!loader.ok || !(await loader.text()).includes("fetchData"))
        throw new Error("Missing index loader")
      for (const response of [page, index, dates, info, loader]) {
        if (response.headers.get("cache-control") !== "no-store")
          throw new Error("Stale notes could be cached at " + response.url)
      }
    }
    ready = true
    console.log("Compound is ready at " + url + " — keep this window open. Press Ctrl+C to stop.")
    if (smoke) child.kill()
    else openBrowser(url)
  } catch (error) {
    console.error("Could not load Compound.", error)
    child.kill()
    process.exitCode = 1
  }
})
