# Compound desktop

[Back to the README](../README.md) · [Backups](setup.md#keep-your-notes)

The desktop app includes its own runtime. The first launch unpacks it locally, which may take a
minute. Later launches reuse it. Writing, search and rediscovery work offline.

## Install the desktop app

[Choose your download](../README.md#download-compound) for macOS, Windows or Linux.
You can download directly without signing in to GitHub. On the
[beta](https://github.com/Kazu-Labs/compound/releases/tag/v1.0.0-beta.2) or
[stable](https://github.com/Kazu-Labs/compound/releases/tag/v0.5.0) release page, choose
the DMG, EXE, DEB or AppImage. The Mac ZIPs, YAML files and block maps are for the updater.

Both releases are unsigned and the Mac builds lack Apple notarization. Keep system
protections enabled. If your device blocks the app, try the
[browser ZIP](../README.md#start-in-three-steps) or [manual setup](setup.md#manual-setup)
if permitted by your device policy.

For Linux AppImage, open a terminal in the download folder if your file manager doesn't
offer an option to allow execution. For the beta, use the following commands. For stable,
replace `1.0.0-beta.2` with `0.5.0`.

```sh
chmod +x Compound-1.0.0-beta.2-linux-x86_64.AppImage
./Compound-1.0.0-beta.2-linux-x86_64.AppImage
```

## Your notebook

A fresh desktop install starts empty. Existing users should back up the notes folder before
installing the beta. To migrate from the browser launcher, download a backup there and
choose **Import & backup → Restore notes** in the app. The two notebooks are independent.
For a migration including attachments on v0.5.0, close both copies and use a full folder backup.
If both copies use the beta, you can also [move notes and linked attachments
by ZIP](development.md#take-your-files-with-you).

**Compound → Show notes folder** opens the desktop notebook. The default locations are

- macOS `~/Library/Application Support/Compound/Notebook/content`
- Windows `%APPDATA%\Compound\Notebook\content`
- Linux `~/.config/Compound/Notebook/content` or the equivalent under `XDG_CONFIG_HOME`

Back up this folder before uninstalling or removing app data. The app keeps its replaceable
runtime in a separate `engines/` directory. The desktop app runs a local server on loopback
and stores drafts and visit dates in its own browser profile.

## Quick capture

Leave Compound running, even when minimized. From another app press **Ctrl+Shift+Space**
(**⌘+Shift+Space** on Mac). Press **Ctrl+Enter** or **⌘+Enter** to save and close the window.
The beta saves a separate file in **Inbox**. In v0.5.0 it appends to today’s daily log.
Choose **Today** in the beta to keep adding entries to a daily log. **Esc** closes it and keeps the draft on this device.
If another app or your desktop environment reserves the shortcut, use **Compound → Quick capture**.

The beta asks for microphone access when you record a [voice note](development.md#voice-notes).
Use **Tasks → Enable reminders** for desktop notifications. Timed alerts can show task text
on your lock screen. Keep the app open for reminders, or export your calendar for use elsewhere.

## Updates

Install prereleases manually. The desktop updater checks for stable releases.

The packaged Windows, Mac and AppImage builds check Kazu-Labs/compound on GitHub at startup
and every six hours. Use **Compound → Check for updates** to check manually. When a newer
compatible release is available, it downloads in the background and installs at quit. Offline
checks can fail without interrupting the notebook. The updater sends no notes. GitHub receives
ordinary network request information. Replace DEB installations using your package manager.

In the beta, the download prompt offers **When I quit** and **Restart now**. Save open work
before restarting. **Check for updates** reopens the choice after the download finishes.

Automatic delivery requires a newer published desktop release with matching update metadata
and binaries. Mac updates require signed builds. On Mac, install the next version manually.
If you fork Compound, configure your own update provider in `desktop/package.json` before distribution.

## Build on your target system

Use the pinned Node version and npm. From the repository root run

```sh
cd desktop
npm ci
npm run prepare:engine
npm run package
npm run smoke
```

Packaging uses the host architecture. It creates an isolated installation of the notebook
dependencies, packages only the runtime source, and writes the app and installer to
`desktop/dist/`. The smoke test opens the built application in a temporary profile and verifies
that Quick capture writes Markdown. Run `npm start` after preparing the engine to launch a
development build. Rebuild the engine after changing notebook source.

Distribution requires separate release approval. Sign and notarize production builds, verify
updates against an earlier signed installation, and include the installer, update metadata
and block maps. When combining Mac builds, include both architecture-specific ZIP entries in
the same `latest-mac.yml`.

## Signed development builds

The development build supports [opening your own folder](development.md#move-in-with-existing-notes).
The published v0.5.0 installers remain unsigned.

For a signed build, prepare the engine as above and use `npm run package:signed` from
`desktop/` on the target OS. Supply credentials through a secure build environment.
Never commit certificates, API keys or passwords.

- On macOS, set `CSC_LINK` and `CSC_KEY_PASSWORD` for a Developer ID Application certificate,
  plus `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` and `APPLE_TEAM_ID`. The build requests app
  notarization, verifies the app signature and stapled ticket, and checks the signed disk image.
- On Windows, set `WIN_CSC_LINK` and `WIN_CSC_KEY_PASSWORD` for a code-signing certificate.
  The build checks the installed executable and NSIS installer with Authenticode.

The command fails when credentials are missing or verification fails. It never publishes.
Run `npm run smoke` and check installation and updates on a clean machine before distributing.

### Build signed packages in GitHub Actions

The manual **Sign desktop installers** workflow runs from `main`. Create protected environments
named `macos-signing` and `windows-signing`, restrict deployments to `main`, and configure the
matching credentials listed above as environment secrets. Use a base64 certificate bundle for
each certificate link when the runner has no local certificate file.

The workflow builds on separate Apple silicon, Intel Mac and Windows runners. Only the signing
step receives the credentials. Each job verifies signatures, launches the packaged capture test
and stores the packages and update files for seven days. Publishing remains a separate step.
