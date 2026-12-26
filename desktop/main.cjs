const { app, BrowserWindow, Menu, dialog, globalShortcut, session, shell } = require("electron")
const { join } = require("node:path")
const { mkdtempSync, readFileSync, readdirSync } = require("node:fs")
const { start } = require("./runtime.cjs")
const { updates } = require("./updates.cjs")
const smoke = process.env.COMPOUND_DESKTOP_SMOKE === "1"
const shortcut = "CommandOrControl+Shift+Space"
let main,
  quick,
  child,
  url,
  quitting = false
if (smoke) app.setPath("userData", mkdtempSync(join(app.getPath("temp"), "compound-test-")))

function show(win) {
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}
function windowFor(options) {
  const win = new BrowserWindow({
    ...options,
    icon: join(__dirname, "icon.png"),
    backgroundColor: "#fffefd",
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: false,
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }))
  win.webContents.on("will-navigate", (event, destination) => {
    if (!url || !destination.startsWith(url)) event.preventDefault()
  })
  win.webContents.on("will-redirect", (event, destination) => {
    if (!url || !destination.startsWith(url)) event.preventDefault()
  })
  return win
}
async function capture() {
  if (quick && !quick.isDestroyed()) {
    show(quick)
    return quick
  }
  const win = (quick = windowFor({
    width: 530,
    height: 365,
    minWidth: 320,
    minHeight: 320,
    show: false,
    alwaysOnTop: true,
    title: "Quick capture",
    autoHideMenuBar: true,
  }))
  win.setMenuBarVisibility(false)
  await win.loadURL(url + "?quick")
  if (!smoke) show(win)
  return win
}
function stop() {
  quitting = true
  globalShortcut.unregisterAll()
  child?.kill()
}
function fail(error) {
  if (quitting) return
  stop()
  console.error(error)
  if (!smoke)
    dialog.showErrorBox(
      "Compound couldn’t open",
      error.message + "\nYour notes are stored separately in the Notebook folder.",
    )
  app.exit(1)
}
const notify = (message) => dialog.showMessageBox({ type: "info", message, title: "Compound" })
async function run() {
  const profile = app.getPath("userData")
  const bundle = app.isPackaged
    ? join(process.resourcesPath, "compound")
    : join(__dirname, ".stage")
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) =>
    callback(false),
  )
  session.defaultSession.setPermissionCheckHandler(() => false)
  main = windowFor({ width: 1200, height: 820, minWidth: 360, minHeight: 480, show: !smoke })
  main.on("closed", () => app.quit())
  await main.loadFile(join(__dirname, "loading.html"))
  const notebook = await start(profile, bundle, (c) => {
    child = c
  })
  child.once("exit", () =>
    fail(new Error("The local notebook stopped. Reopen Compound to restart it.")),
  )
  url = notebook.url
  await main.loadURL(url)
  const registered = globalShortcut.register(shortcut, () => capture().catch(fail))
  if (smoke) {
    const win = await capture()
    // Exercise the packaged renderer, local API and file path in an isolated profile.
    await win.webContents.executeJavaScript(`new Promise((resolve,reject)=>{
      const limit=setTimeout(()=>reject(new Error("Quick capture did not load")),15000)
      const timer=setInterval(()=>{
        const editor=document.querySelector(".quick textarea")
        if(!editor)return
        clearTimeout(limit);clearInterval(timer)
        editor.value="Desktop capture test"
        editor.dispatchEvent(new Event("input",{bubbles:true}))
        resolve(true)
      },100)
    })`)
    await win.webContents.executeJavaScript('document.querySelector(".quick form").requestSubmit()')
    const dir = join(notebook.content, "daily")
    for (let i = 0; i < 100; i++) {
      await new Promise((resolve) => setTimeout(resolve, 100))
      try {
        const [file] = readdirSync(dir)
        if (file && readFileSync(join(dir, file), "utf8").includes("Desktop capture test")) {
          console.log("Compound desktop capture passed. Shortcut registered:", registered)
          stop()
          app.exit(0)
          return
        }
      } catch (error) {
        if (error.code !== "ENOENT") throw error
      }
    }
    throw new Error("Desktop capture was not saved.")
  }
  const eligible = app.isPackaged && (process.platform !== "linux" || process.env.APPIMAGE)
  const check = eligible
    ? updates(require("electron-updater").autoUpdater, notify)
    : () => notify("Install a newer package to update this build.")
  const menu = [
    {
      label: "Compound",
      submenu: [
        {
          label: "Quick capture",
          accelerator: shortcut,
          registerAccelerator: !registered,
          click: () => capture().catch(fail),
        },
        {
          label: "Show notes folder",
          click: async () => {
            const error = await shell.openPath(notebook.content)
            if (error) notify(error)
          },
        },
        { label: "Check for updates…", click: check },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    { role: "editMenu" },
    { role: "viewMenu" },
    { role: "windowMenu" },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(menu))
  if (!registered)
    notify("The global shortcut is unavailable. Use Compound → Quick capture from the menu.")
}
if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on("second-instance", () => show(main))
  app.on("before-quit", stop)
  app.on("will-quit", stop)
  app.whenReady().then(run).catch(fail)
}
