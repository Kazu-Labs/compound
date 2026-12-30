// Build the runtime from an explicit source list. Never package the working notebook,
// generated site, caches, local dependencies or a developer's npm configuration.
import { execFileSync } from "node:child_process"
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { createHash } from "node:crypto"
import { createReadStream } from "node:fs"
import { join, basename, resolve } from "node:path"
import { create } from "tar"

const root = resolve(import.meta.dirname, "..")
const out = join(import.meta.dirname, ".stage")
await mkdir(out, { recursive: true })
const stage = await mkdtemp(join(out, "build-"))
try {
  for (const name of [
    "quartz",
    "quartz.ts",
    "scripts",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "quartz.config.yaml",
    "quartz.config.default.yaml",
    "LICENSE.txt",
  ]) {
    await cp(join(root, name), join(stage, name), {
      recursive: true,
      filter: (path) => !basename(path).startsWith("."),
    })
  }
  // Bake only the public origin into the installer. Never include tokens or notebook keys.
  if (process.env.COMPOUND_SYNC_URL) {
    const address = new URL(process.env.COMPOUND_SYNC_URL)
    if (address.protocol !== "https:" || address.href !== address.origin + "/")
      throw Error("COMPOUND_SYNC_URL must be a public HTTPS origin without credentials or a path.")
    await writeFile(
      join(stage, "scripts", "sync-origin.mjs"),
      "export const syncOrigin = " + JSON.stringify(address.origin) + "\n",
    )
  }
  const version = JSON.parse(await readFile(join(stage, "package.json"), "utf8")).version
  if (
    version !==
    JSON.parse(await readFile(join(import.meta.dirname, "package.json"), "utf8")).version
  )
    throw new Error("Desktop and notebook versions must match")
  execFileSync(
    process.execPath,
    [
      process.env.npm_execpath,
      "ci",
      "--legacy-peer-deps",
      "--include=dev",
      "--no-audit",
      "--no-fund",
    ],
    { cwd: stage, stdio: "inherit" },
  )
  const file = join(out, "runtime.tar")
  await create(
    {
      cwd: stage,
      file,
      portable: true,
      noMtime: true,
      filter: (name) => !name.split("/").includes(".bin"),
    },
    ["."],
  )
  const digest = createHash("sha256")
  for await (const chunk of createReadStream(file)) digest.update(chunk)
  await writeFile(join(out, "version.txt"), digest.digest("hex"))
} finally {
  await rm(stage, { recursive: true, force: true })
}
