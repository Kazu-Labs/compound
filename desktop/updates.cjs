// Keep update transport entirely in the desktop main process. Preview builds
// can run offline and no note data is passed to the GitHub provider.
function updates(updater, notify, schedule = setInterval, ready) {
  updater.allowPrerelease = false
  updater.allowDowngrade = false
  updater.autoDownload = true
  updater.autoInstallOnAppQuit = true
  let manual = false
  let downloaded = false
  updater.on("error", () => {
    if (manual) notify("Could not check for updates. Try again later.")
    manual = false
  })
  updater.on("update-not-available", () => {
    if (manual) notify("Compound is up to date.")
    manual = false
  })
  updater.on("update-available", () => {
    if (manual) notify("An update is downloading in the background.")
    manual = false
  })
  updater.on("update-downloaded", () => {
    downloaded = true
    if (ready) return ready()
    notify("An update is ready. It will install when you quit Compound.")
  })
  async function check(interactive = false) {
    if (downloaded) {
      if (interactive && ready) return ready()
      if (interactive) notify("Quit and reopen Compound to finish updating.")
      return
    }
    manual = interactive
    try {
      await updater.checkForUpdates()
    } catch {
      if (manual) notify("Could not check for updates. Check your connection and try again.")
      manual = false
    }
  }
  void check()
  schedule(() => void check(), 6 * 60 * 60 * 1000).unref()
  return () => void check(true)
}
module.exports = { updates }
