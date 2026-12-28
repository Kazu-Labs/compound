import { meaning } from "./meaning.mjs"
import { transcribe } from "./transcribe.mjs"
import { maxArchiveBytes, portable, restoreZip } from "./portable.mjs"
import { mkdir, realpath, writeFile } from "node:fs/promises"
import path from "node:path"
import { prepareNote } from "./note.mjs"
import { Mutex } from "async-mutex"
import { maxBytes, noteKey, VaultError, vaultRequest } from "./vault.mjs"
import { ask } from "./ask.mjs"
import { walkContent } from "./lib.mjs"

const writes = new Mutex()

export async function createNote(directory, input) {
  const { slug, markdown } = prepareNote(input)
  const { collection } = input
  // Wiki-links resolve by basename across all collections.
  const root = await realpath(directory)
  if (walkContent(root).some((file) => noteKey(file) === noteKey(slug + ".md"))) {
    return null
  }
  const folder = path.join(root, collection)
  await mkdir(folder, { recursive: true })
  if ((await realpath(folder)) !== folder) throw new Error("Invalid directory")
  const filename = collection + "/" + slug + ".md"
  await writeFile(path.join(root, filename), markdown, { flag: "wx" })
  return filename
}

export async function captureRequest(req, res, { port, directory }) {
  const reply = (status, message) => {
    res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" })
    res.end(message)
  }
  const { host, origin } = req.headers
  const vault = req.url === "/_compound/vault"
  const zip = vault && req.headers["content-type"] === "application/zip"
  if (
    req.method !== "POST" ||
    !["localhost", "127.0.0.1", "[::1]"].some((name) => host === name + ":" + port) ||
    origin !== "http://" + host ||
    (!zip && req.headers["content-type"] !== "application/json") ||
    !["::1", "127.0.0.1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress)
  )
    return reply(403, "Open Compound on localhost to save notes.")
  try {
    if (zip) {
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > maxArchiveBytes) return reply(413, "Choose a ZIP under 144 MB.")
        chunks.push(chunk)
      }
      const result = await writes.runExclusive(() =>
        restoreZip(directory, Buffer.concat(chunks), req.headers["x-compound-confirm"]),
      )
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" })
      return res.end(JSON.stringify(result))
    }
    let data = ""
    let size = 0
    req.setEncoding("utf8")
    for await (const chunk of req) {
      data += chunk
      size += Buffer.byteLength(chunk)
      if (vault && size > maxBytes)
        return reply(413, "Select a smaller batch of notes (32 MB maximum).")
      if (!vault && data.length > 100000)
        return reply(413, "This note is too long. Save it in your editor.")
    }
    const input = JSON.parse(data)
    if (vault) {
      if (input.action === "exportZip" || input.action === "exportSelection") {
        const { archive, notes, attachments } = await writes.runExclusive(() =>
          input.action === "exportSelection"
            ? portable(directory, input.files ?? [], input.media === true)
            : portable(directory),
        )
        res.writeHead(200, {
          "Content-Type": "application/zip",
          "Cache-Control": "no-store",
          "Content-Disposition": 'attachment; filename="Compound.zip"',
          "X-Note-Count": String(notes),
          "X-Attachment-Count": String(attachments),
        })
        return res.end(archive)
      }
      let result
      if (input.action === "meaning") {
        try {
          result = await meaning(input)
        } catch {
          throw new VaultError(
            "Start Ollama with nomic-embed-text installed. Keyword search still works.",
          )
        }
      } else if (input.action === "transcribe") result = await transcribe(input.data)
      else if (input.action === "ask") {
        try {
          result = await ask(input)
        } catch (error) {
          throw new VaultError(
            error.message === "fetch failed"
              ? "Could not reach your model. Check that the server is running."
              : error.message,
          )
        }
      } else result = await writes.runExclusive(() => vaultRequest(directory, input))
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" })
      return res.end(JSON.stringify(result))
    }
    const file = await writes.runExclusive(() => createNote(directory, input))
    if (!file)
      return reply(
        409,
        "That file exists. Try a different title, or edit today’s daily file directly.",
      )
    reply(201, file)
  } catch (error) {
    if (error instanceof VaultError) return reply(error.status, error.message)
    if (req.url === "/_compound/vault")
      return reply(
        400,
        "Could not complete this action. Check your files and refresh before retrying.",
      )
    reply(
      400,
      error.code
        ? "Could not create a new file. Check the filename and folder."
        : "Check the title and note. Use a unique, descriptive title.",
    )
  }
}
