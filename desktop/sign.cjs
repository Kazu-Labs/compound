// Explicit signed builds only. Ordinary development builds stay usable without credentials.
const { execFileSync } = require("node:child_process")
const { join } = require("node:path")
const { existsSync } = require("node:fs")
const { build: config } = require("./package.json")

function signingConfig(platform, env) {
  if (!["darwin", "win32"].includes(platform)) throw new Error("Use a macOS or Windows build host.")
  const mac = platform === "darwin"
  const prefix = !mac && env.WIN_CSC_LINK ? "WIN_" : ""
  const required = [prefix + "CSC_LINK", prefix + "CSC_KEY_PASSWORD"]
  if (mac) required.push("APPLE_ID", "APPLE_APP_SPECIFIC_PASSWORD", "APPLE_TEAM_ID")
  const missing = required.filter((k) => !env[k]?.trim())
  if (missing.length) throw new Error("Missing signing settings: " + missing.join(", "))
  return {
    ...config,
    forceCodeSigning: true,
    dmg: { ...config.dmg, sign: true },
    mac: { ...config.mac, hardenedRuntime: true, notarize: true },
  }
}
function verify(platform, paths, run = execFileSync) {
  if (platform === "darwin") {
    const app = paths.find((p) => p.endsWith(".app"))
    const dmg = paths.find((p) => p.endsWith(".dmg"))
    if (!app || !dmg) throw new Error("Missing macOS application or disk image.")
    run("codesign", ["--verify", "--deep", "--strict", app])
    run("xcrun", ["stapler", "validate", app])
    run("codesign", ["--verify", "--strict", dmg])
    run("hdiutil", ["verify", dmg])
  } else {
    const exes = paths.filter((p) => p.endsWith(".exe"))
    if (exes.length < 2) throw new Error("Missing Windows application or installer.")
    for (const file of exes)
      run(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          "if ((Get-AuthenticodeSignature -LiteralPath $env:COMPOUND_VERIFY_FILE).Status -ne 'Valid') { exit 1 }",
        ],
        { env: { ...process.env, COMPOUND_VERIFY_FILE: file } },
      )
  }
}
async function main() {
  const platform = process.platform
  const options = signingConfig(platform, process.env)
  const app = join(
    __dirname,
    "dist",
    platform === "darwin"
      ? (process.arch === "arm64" ? "mac-arm64" : "mac") + "/Compound.app"
      : "win-unpacked/Compound.exe",
  )
  const { build } = require("electron-builder")
  const artifacts = await build({ publish: "never", config: options })
  if (!existsSync(app)) throw new Error("Missing packaged application.")
  verify(platform, [app, ...artifacts])
  console.log("Signature checks passed.")
}
if (require.main === module)
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
module.exports = { signingConfig, verify }
