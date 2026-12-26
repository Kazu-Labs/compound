const { fork, execFile } = require("node:child_process")
const { promisify } = require("node:util")
const { once } = require("node:events")
const { createServer } = require("node:net")
const { mkdir, mkdtemp, readFile, writeFile, stat, rename, rm } = require("node:fs/promises")
const { join } = require("node:path")
const { extract } = require("tar")

async function freePort(port) {
  const server = createServer()
  try {
    server.listen(port, "127.0.0.1")
    await once(server, "listening")
    return server.address().port
  } catch (error) {
    if (port && error.code === "EADDRINUSE") return freePort(0)
    throw error
  } finally {
    server.close()
  }
}

async function prepare(profile, bundle) {
  const version = (await readFile(join(bundle, "version.txt"), "utf8")).trim()
  if (!/^[a-f0-9]{64}$/.test(version)) throw new Error("Invalid runtime identifier.")
  const engines = join(profile, "engines")
  const cwd = join(engines, version.slice(0, 20))
  const content = join(profile, "Notebook", "content")
  await mkdir(content, { recursive: true, mode: 0o700 })
  try {
    await writeFile(
      join(content, "index.md"),
      "---\ntitle: Compound\n---\n\nYour Markdown notebook.\n",
      { flag: "wx", mode: 0o600 },
    )
  } catch (error) {
    if (error.code !== "EEXIST") throw error
  }
  await mkdir(engines, { recursive: true })
  try {
    await stat(join(cwd, "quartz", "bootstrap-cli.mjs"))
  } catch (error) {
    if (error.code !== "ENOENT") throw error
    // Extract beside the previous runtime. An interrupted upgrade never touches Notebook.
    const staging = await mkdtemp(join(engines, "install-"))
    try {
      const file = join(bundle, "runtime.tar")
      // Native tar is much faster for the many small files in the bundled runtime.
      const tar =
        process.platform === "win32"
          ? join(process.env.SystemRoot, "System32", "tar.exe")
          : "/usr/bin/tar"
      try {
        await promisify(execFile)(tar, ["-xf", file, "-C", staging], { windowsHide: true })
      } catch (error) {
        if (error.code !== "ENOENT") throw error
        await extract({ cwd: staging, file, strict: true })
      }
      await rename(staging, cwd)
    } finally {
      await rm(staging, { recursive: true, force: true })
    }
  }
  return { cwd, content }
}

async function start(profile, bundle, onSpawn, external = null) {
  const prepared = await prepare(profile, bundle)
  const cwd = prepared.cwd
  const content = external || prepared.content
  const state = join(profile, "Recovery")
  if (external) await mkdir(state, { recursive: true, mode: 0o700 })
  const port = await freePort(18764)
  const wsPort = await freePort(18765 === port ? 0 : 18765)
  const url = "http://127.0.0.1:" + port + "/"
  const child = fork(
    join(cwd, "quartz", "bootstrap-cli.mjs"),
    [
      "build",
      "--serve",
      "--capture",
      "--desktop",
      "--directory",
      content.replaceAll("\\", "/"),
      "--port",
      String(port),
      "--wsPort",
      String(wsPort),
    ],
    {
      cwd,
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: "1",
        COMPOUND_EXTERNAL: external ? "1" : "",
        COMPOUND_STATE_DIR: external ? state : "",
      },
      stdio: ["ignore", "inherit", "inherit", "ipc"],
    },
  )
  onSpawn(child)
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error("Notebook startup timed out."))
    }, 180000)
    const fail = (error) => {
      clearTimeout(timer)
      reject(error)
    }
    child.once("error", fail)
    child.once("exit", (code) => fail(new Error("Notebook process stopped (" + code + ").")))
    child.on("message", (message) => {
      if (message?.ready) {
        clearTimeout(timer)
        resolve()
      }
    })
  })
  return { url, content }
}
module.exports = { prepare, start }
