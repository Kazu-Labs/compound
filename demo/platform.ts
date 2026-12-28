// Prefer an architecture-specific link only when the browser supplies the CPU family.
export function recommended(platform: string, arch: string) {
  if (/win/i.test(platform) && !/darwin/i.test(platform) && arch === "x86") return "win-x64.exe"
  if (/mac/i.test(platform))
    return arch === "arm" ? "mac-arm64.dmg" : arch === "x86" ? "mac-x64.dmg" : ""
  if (/linux/i.test(platform) && arch === "x86") return "linux-x86_64.AppImage"
  return ""
}
