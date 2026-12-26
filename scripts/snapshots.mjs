import { createHash, randomUUID } from "node:crypto"
import { mkdir, realpath, readdir, readFile, writeFile, rename, rm } from "node:fs/promises"
import path from "node:path"

const digest = (name) => createHash("sha256").update(name).digest("hex")
const recordName = /^\d{13}-[a-f0-9-]{36}\.json$/

export async function safeFolder(root, parts) {
  let directory = root
  for (const part of parts) {
    directory = path.join(directory, part)
    await mkdir(directory, { recursive: true, mode: 0o700 })
    if ((await realpath(directory)) !== directory)
      throw new Error("Choose a folder without symbolic links.")
  }
  return directory
}

// Desktop keeps snapshots out of synced folders and out of the generated site.
export async function storage(root, ...parts) {
  const profile = process.env.COMPOUND_STATE_DIR
  if (profile) return safeFolder(await realpath(profile), [digest(root), ...parts])
  const base = path.basename(root) === "content" ? path.dirname(root) : root
  return safeFolder(base, [".compound", ...parts])
}
async function list(folder) {
  return (await readdir(folder, { withFileTypes: true }))
    .filter((e) => e.isFile() && recordName.test(e.name))
    .map((e) => e.name)
    .sort()
    .reverse()
}
async function save(folder, value, limit) {
  const name = Date.now() + "-" + randomUUID() + ".json"
  const target = path.join(folder, name)
  const temp = target + ".partial"
  await writeFile(temp, JSON.stringify(value), { mode: 0o600, flag: "wx" })
  await rename(temp, target)
  if (limit)
    for (const old of (await list(folder)).slice(limit))
      await rm(path.join(folder, old), { force: true })
  return name
}
export async function dailyBackup(root, build, force = false) {
  const folder = await storage(root, "backups")
  const [latest] = await list(folder)
  if (
    !force &&
    latest &&
    new Date(Number(latest.slice(0, 13))).toDateString() === new Date().toDateString()
  )
    return Number(latest.slice(0, 13))
  const copy = await build()
  if (copy.entries.length) return Number((await save(folder, copy, 14)).slice(0, 13))
}
function directory(root, kind, file) {
  if (kind === "history" && typeof file === "string") return storage(root, "history", digest(file))
  if (kind === "trash" || kind === "backups") return storage(root, kind)
  throw new Error("Invalid archive")
}
export async function snapshot(root, file, text, trash = false) {
  return save(
    await directory(root, trash ? "trash" : "history", file),
    { file, text },
    trash ? 0 : 50,
  )
}
export async function records(root, kind, file) {
  const folder = await directory(root, kind, file)
  const ids = await list(folder)
  return Promise.all(
    ids.map(async (id) => ({
      id,
      date: Number(id.slice(0, 13)),
      file: kind === "trash" ? (await readRecord(root, kind, file, id)).file : file,
    })),
  )
}
export async function readRecord(root, kind, file, id) {
  if (typeof id !== "string" || !recordName.test(id)) throw new Error("Invalid snapshot")
  const folder = await directory(root, kind, file)
  const record = path.join(folder, id)
  if ((await realpath(record)) !== record) throw new Error("Invalid snapshot")
  return JSON.parse(await readFile(record, "utf8"))
}
export async function restored(root, id) {
  if (!recordName.test(id)) throw new Error("Invalid snapshot")
  await rm(path.join(await storage(root, "trash"), id))
}
