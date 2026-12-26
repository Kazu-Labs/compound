import { readFile, realpath, stat } from "node:fs/promises"
import path from "node:path"
import { zipSync, strToU8 } from "fflate"
import { vaultRequest, VaultError } from "./vault.mjs"

// Only follow links written by Compound. Never walk the attachments folder,
// resolve arbitrary Markdown destinations or fetch a remote image.
const link =
  /\x60{3}[\s\S]*?(?:\x60{3}|$)|~{3}[\s\S]*?(?:~{3}|$)|\x60[^\x60\n]*\x60|(!?\[[^\]\n]*\]\()((?:\.\.\/)*)(attachments\/[a-z0-9-]{1,48}-[a-f0-9]{8}-[a-f0-9]{3}\.(?:png|jpg|webp|gif|pdf))\)/g
const cap = 128 * 1024 * 1024

export async function portable(directory) {
  const root = await realpath(directory)
  const { entries } = await vaultRequest(root, { action: "backup" })
  if (!entries.length) throw new VaultError("Add a note before exporting.")
  const linked = new Set()
  const files = Object.create(null)
  let bytes = 0
  for (const { file, text } of entries) {
    const prefix = "../".repeat(file.split("/").length - 1)
    const clean = text.replace(link, (all, label, relative, name) => {
      if (!name || (relative && relative !== prefix)) return all
      linked.add(name)
      return label + prefix + name + ")"
    })
    files[file] = strToU8(clean)
    bytes += files[file].length
  }
  if (entries.length + linked.size > 60000 || bytes > cap)
    throw new VaultError("Copy your notes folder to export this large notebook.")
  for (const name of linked) {
    const filename = path.join(root, name)
    try {
      if ((await realpath(filename)) !== filename) throw Error()
      const info = await stat(filename)
      if (!info.isFile() || info.size > 12 * 1024 * 1024) throw Error()
      if (bytes + info.size > cap)
        throw new VaultError("The ZIP would exceed 128 MB. Copy your notes folder instead.")
      const media = await readFile(filename)
      if (media.length !== info.size) throw Error()
      files[name] = [media, { level: 0 }]
      bytes += media.length
    } catch (e) {
      if (e instanceof VaultError) throw e
      throw new VaultError("Cannot include " + name + ". Check the attachment before exporting.")
    }
  }
  return { archive: zipSync(files, { level: 3 }), notes: entries.length, attachments: linked.size }
}
