import { spawnSync } from "node:child_process"
import { join } from "node:path"
import { existsSync } from "node:fs"
const choices = {
  linux: ["linux-unpacked/compound-desktop", "linux-unpacked/compound", "linux-unpacked/Compound"],
  win32: ["win-unpacked/Compound.exe"],
  darwin: [
    "mac-arm64/Compound.app/Contents/MacOS/Compound",
    "mac/Compound.app/Contents/MacOS/Compound",
  ],
}
const exe = choices[process.platform]
  .map((file) => join(import.meta.dirname, "dist", file))
  .find(existsSync)
if (!exe) throw new Error("Build an unpacked desktop app before running the smoke test.")
const result = spawnSync(
  exe,
  process.platform === "linux"
    ? ["--ozone-platform=headless", "--no-sandbox", "--disable-gpu"]
    : [],
  { stdio: "inherit", env: { ...process.env, COMPOUND_DESKTOP_SMOKE: "1" }, timeout: 240000 },
)
if (result.error) throw result.error
if (result.status !== 0) throw new Error("Desktop smoke test failed.")
