const { join, resolve, parse, relative, isAbsolute, sep } = require("node:path")
const { homedir } = require("node:os")
const { realpath, stat, access, writeFile, readFile, rename } = require("node:fs/promises")
const { constants } = require("node:fs")

async function checkFolder(folder, profile) {
  const path = await realpath(folder)
  const app = await realpath(profile)
  const within = (base, file) => {
    const diff = relative(base, file)
    return diff !== ".." && !diff.startsWith(".." + sep) && !isAbsolute(diff)
  }
  if (
    path === parse(path).root ||
    path === homedir() ||
    within(path, app) ||
    within(app, path) ||
    !(await stat(path)).isDirectory()
  )
    throw new Error("Select a dedicated notes folder outside Compound’s application data.")
  await access(path, constants.R_OK | constants.W_OK)
  return path
}
async function chooseFolder(profile, folder) {
  const selected = folder ? await checkFolder(folder, profile) : null
  const config = join(profile, "notebook.json")
  await writeFile(config + ".tmp", JSON.stringify({ folder: selected }), { mode: 0o600 })
  await rename(config + ".tmp", config)
}
async function selectedFolder(profile) {
  const config = join(profile, "notebook.json")
  let value
  try {
    value = JSON.parse(await readFile(config, "utf8")).folder
  } catch (error) {
    if (error.code === "ENOENT") return null
    throw error
  }
  return value ? checkFolder(value, profile) : null
}
module.exports = { chooseFolder, selectedFolder, checkFolder }
