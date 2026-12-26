import { read } from "to-vfile"
import type { ChangeEvent } from "../plugins/types"
import { type FilePath, slugifyFilePath } from "./path"

// Resolve short links against the entire incoming batch, even if the target
// appears after its source. Watchers can also split a large restore into batches.
export function planRebuild(
  files: Iterable<FilePath>,
  changes: Record<FilePath, ChangeEvent["type"]>,
) {
  const paths = new Set(files)
  const changedNames = new Set<string>()
  for (const [name, type] of Object.entries(changes)) {
    const file = name as FilePath
    const exists = type !== "delete"
    if (paths.has(file) === exists) continue
    if (exists) paths.add(file)
    else paths.delete(file)
    changedNames.add(slugifyFilePath(file).split("/").pop()!)
  }

  const allFiles = [...paths]
  return {
    allFiles,
    allSlugs: allFiles.map((file) => slugifyFilePath(file)),
    affects(links: string[]) {
      return changedNames.size > 0 && links.some((slug) => changedNames.has(slug.split("/").pop()!))
    },
  }
}

// A move followed by Undo can remove a file after the watcher queues its add
// but before the parser opens it. Only tolerate this in live rebuilds.
export async function readMarkdown(file: FilePath, incremental: boolean) {
  try {
    return await read(file)
  } catch (error) {
    if (incremental && (error as NodeJS.ErrnoException).code === "ENOENT") return undefined
    throw error
  }
}
