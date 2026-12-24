# Compound setup and troubleshooting

[Quick start](../README.md#start-in-three-steps) · [Manual setup](#manual-setup) ·
[Backups and updates](#keep-your-notes) · [Privacy](#privacy) · [Development](#development-and-testing)

## How the launcher works

Extract all files first. Keep the launcher beside `package.json`, `scripts/` and `content/`.
Use the same copy each time. Downloading a new ZIP gives you a separate notebook.

The launcher downloads [Node.js](https://nodejs.org/) for your system, verifies its SHA-256 checksum
against [the pinned list](../scripts/node-checksums.txt), and installs it under `.compound/`.
It installs the locked packages in `node_modules/`. You can reopen the installed version offline.
An update that changes dependencies needs internet access again.

Use a 64-bit x64 or ARM64 system supported by the [pinned Node version](../.node-version).
Windows uses curl, tar and PowerShell. macOS uses curl, tar and shasum. On glibc-based desktop
Linux, install curl, tar, sha256sum and xdg-open if your distribution does not include them.
The launchers are scripts and do not require a system-wide installation.

## Troubleshooting

| What you see                                      | What to try                                                                                                                                                                            |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Windows shows two files called Start Compound     | In File Explorer, show file name extensions. Choose the Windows command script ending in `.cmd`.                                                                                       |
| macOS or Windows blocks the launcher              | The scripts are unsigned. Keep system protections enabled. Use [manual setup](#manual-setup) if allowed by your device policy.                                                         |
| Linux opens the file as text                      | Open a terminal in the extracted folder and run `sh "Start Compound.command"`.                                                                                                         |
| The first download fails                          | Check that the folder is writable and the network can reach `nodejs.org` and `registry.npmjs.org`. Retry from the same folder. If verification fails again, stop and report the error. |
| The browser stays closed                          | Wait for **Compound is ready** and open the exact `http://127.0.0.1:…` address shown. The port can change when another app uses it.                                                    |
| Quartz warns that it cannot find a Git repository | This is expected for a ZIP copy. Continue if the launcher prints **Compound is ready**.                                                                                                |
| New note offers a download                        | Use the address from the local launcher for direct saving. Static sites and remote previews can only offer a file download.                                                            |
| A note title is rejected                          | Choose a unique title. Folder names and `index` are reserved. For a second entry on the same day, edit `content/daily/YYYY-MM-DD.md`.                                                  |
| Stars or the theme look different                 | Use the same browser and address. Switching between `localhost` and `127.0.0.1`, changing ports or clearing browser data changes the available preferences.                            |
| The notebook needs a clean install                | Back up `content/`, stop Compound, then remove only `.compound/` and `node_modules/`. Run the launcher again.                                                                          |

[Report a problem](https://github.com/Kazu-Labs/compound/issues/new) with your OS, processor,
how you started Compound and the last error. Remove private notes, personal paths and credentials first.

## Manual setup

Install Node.js 22 or later and npm 10.9.2 or later. Open a terminal in the folder containing
`package.json` and run these commands.

```sh
npm ci
npm run dev
```

Open **http://localhost:8080**. Stop with **Ctrl+C**. Run only `npm run dev` next time.
If either default port is busy, try `npm run dev -- --port 8081 --wsPort 3002` and open
**http://localhost:8081**. Keep the development server on a trusted network.
The desktop launcher binds both listeners to the loopback interface.

## Keep your notes

**Back up.** Stop Compound and copy the whole `content/` folder, including attachments and
subfolders, to a safe location. Save any changes to `quartz.config.yaml` separately.
The GitHub template does not automatically sync or back up changes.

**Start fresh.** Keep `content/index.md` and [the note template](../content/templates/note-template.md).
Move just these six example files outside `content/` if you no longer need them. Check for your
own edits and links to those files first.

```text
content/areas/reading.md
content/daily/2026-08-31.md
content/notes/asymmetric-positioning.md
content/notes/deception-in-conflict.md
content/projects/compound-vault-mvp.md
content/resources/the-art-of-war.md
```

**Update a ZIP copy.** Extract the [new ZIP](https://github.com/Kazu-Labs/compound/archive/refs/heads/main.zip)
into a separate folder. Move its sample `content/` folder aside and copy your backed-up `content/`
into its place. Reapply settings such as `pageTitle` in [quartz.config.yaml](../quartz.config.yaml).
Start the new copy and check a few notes and links before retiring the old folder.

## Privacy

- A private GitHub repository limits who can see pushed files. Check visibility before committing.
  The normal note folders, including `archive/`, are tracked by Git.
- `content/private/` is ignored by Git, the site and Compound’s local indexes. Git ignores do
  not untrack previously committed files or erase history. Include this folder in your own backup.
- The generated `public/` folder includes full-text search data. Review the entire output before
  publishing. Keep development servers off the public internet.
- Files are plain text. Editors, backup tools and AI assistants with access can read them.

## Claude Code and semantic search

Open Claude Code in the repository root. Some commands use `node` on your shell path, so install
Node.js separately if the launcher is your only runtime. See [CLAUDE.md](../CLAUDE.md) and
[the command definitions](../.claude/commands).

| Command             | Purpose                                                            |
| ------------------- | ------------------------------------------------------------------ |
| `/capture <idea>`   | Find related notes and create or update a file                     |
| `/ask <question>`   | Answer using the vault and cite sources                            |
| `/vault-review`     | Report broken links and orphan notes. Add `apply` to request fixes |
| `/triage [date]`    | Promote useful daily entries into linked notes                     |
| `/converge [topic]` | Find ideas shared by independent sources                           |

Browser search works without AI. For optional local semantic search, use the manual installation,
run `npm install --no-save @huggingface/transformers`, then `npm run search -- "your question"`.
The first search downloads an embedding model. A fresh `npm ci` removes optional packages.

## Development and testing

| Command                    | Purpose                                                                                        |
| -------------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run index`            | Refresh `.compound/index.json` for vault tools. The web interface uses Quartz’s live index     |
| `npm test`                 | Run the automated tests                                                                        |
| `npm run check`            | Check TypeScript and formatting                                                                |
| `npm run build`            | Generate the site in `public/`. Use a host with clean URLs and set `baseUrl` before publishing |
| `npx quartz build --serve` | Preview without direct note saving                                                             |

[GitHub Actions](https://github.com/Kazu-Labs/compound/actions/workflows/build.yml) checks the build
and runs the launchers without opening a browser. The installer checks start from an archive, load
the homepage and search index, and launch again with the installed dependencies.

The [interface](../quartz/compound) uses [custom.scss](../quartz/styles/custom.scss).
[Note formatting](../scripts/note.mjs) is shared by downloads and [local saves](../scripts/capture.mjs).
