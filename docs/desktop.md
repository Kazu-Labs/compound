# Compound desktop

[Back to the README](../README.md) · [Backups](setup.md#keep-your-notes)

The desktop app includes its own runtime. The first launch unpacks it locally, which may take a
minute. Later launches reuse it. Writing, search and rediscovery work offline.

## Get a preview build

Sign in to GitHub. Open the latest successful [main build](https://github.com/Kazu-Labs/compound/actions/workflows/build.yml?query=branch%3Amain),
scroll to **Artifacts**, download the appropriate archive and extract it. GitHub keeps these builds
for seven days. If the artifact expired, use the [browser ZIP](../README.md#start-in-three-steps)
or build locally.

| System            | Artifact                | Open                                                                             |
| ----------------- | ----------------------- | -------------------------------------------------------------------------------- |
| Apple silicon Mac | Compound-macos-26       | The DMG, then drag Compound into Applications                                    |
| Intel Mac         | Compound-macos-15-intel | The DMG, then drag Compound into Applications                                    |
| Windows x64       | Compound-windows-latest | The one-click EXE installer                                                      |
| Linux x64         | Compound-ubuntu-latest  | Install the DEB on Debian or Ubuntu, or make the AppImage executable and open it |

Preview builds have no publisher certificate or Apple notarization. Keep system protections
enabled. Use the browser version if a security policy blocks the app. The extra ZIP on macOS,
YAML files and block maps are for the update process.

## Your notebook

The app starts empty. To migrate from the browser launcher, download a backup there and
choose **Import & backup → Restore notes** in the app. The two notebooks are independent.
For a migration including attachments, close both copies and use a full folder backup.

**Compound → Show notes folder** opens the desktop notebook. The default locations are

- macOS `~/Library/Application Support/Compound/Notebook/content`
- Windows `%APPDATA%\\Compound\\Notebook\\content`
- Linux `~/.config/Compound/Notebook/content` or the equivalent under `XDG_CONFIG_HOME`

Back up this folder before uninstalling or removing app data. The app keeps its replaceable
runtime in a separate `engines/` directory. The desktop app runs a local server on loopback
and stores drafts and visit dates in its own browser profile.

## Quick capture

Leave Compound running, even when minimized. From another app press **Ctrl+Shift+Space**
(**⌘+Shift+Space** on Mac). Press **Ctrl+Enter** or **⌘+Enter** to save to today's daily
note and close the capture window. **Esc** closes it and keeps the draft on this device.
If another app or your desktop environment reserves the shortcut, use **Compound → Quick capture**.

## Updates

The packaged Windows, Mac and AppImage builds check Kazu-Labs/compound on GitHub at startup
and every six hours. Use **Compound → Check for updates** to check manually. When a newer
compatible release is available, it downloads in the background and installs at quit. Offline
checks can fail without interrupting the notebook. The updater sends no notes. GitHub receives
ordinary network request information. Replace DEB installations using your package manager.

Automatic delivery requires a newer published desktop release with matching update metadata
and binaries. Mac updates require signed builds. CI previews alone do not create a release.
Use a matching signed installer to move from an unsigned preview to a signed release.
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
