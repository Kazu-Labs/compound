# Compound setup and troubleshooting

[Desktop app](desktop.md) · [Browser setup](../README.md#start-in-three-steps) · [Manual setup](#manual-setup) ·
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
| A note title is rejected                          | Choose a unique title. Folder names and `index` are reserved. For a second entry on the same day, open the daily note and choose **Edit**.                                             |
| Stars or the theme look different                 | Use the same browser and address. Switching between `localhost` and `127.0.0.1`, changing ports or clearing browser data changes the available preferences.                            |
| The notebook needs a clean install                | Back up `content/` and `.compound/recovery/`, stop Compound, then remove only `.compound/` and `node_modules/`. Run the launcher again.                                                |

[Report a problem](https://github.com/Kazu-Labs/compound/issues/new) with your OS, processor,
how you started Compound and the last error. Remove private notes, personal paths and credentials first.

## Manual setup

Install Node.js 22 or later and npm 10.9.2 or later. Open a terminal in the folder containing
`package.json` and run these commands.

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:8080**. Stop with **Ctrl+C**. Run only `npm run dev` next time.
If either default port is busy, try `npm run dev -- --port 8081 --wsPort 3002` and open
**http://127.0.0.1:8081**. Both the desktop launcher and the default development server
listen only on this computer. In development, `--remoteDevHost` opens both listeners to the
network. Use that option only with sample data on a trusted network.

## Keep your notes

**Back up.** Stop Compound and copy the whole `content/` folder, including attachments and
subfolders, to a safe location. Save any changes to `quartz.config.yaml` separately.
The GitHub template does not automatically sync or back up changes.

**Edit and recover drafts.** Open a note and choose **Edit**. Changing its title keeps the filename.
If the file changes in another editor, Compound blocks a stale save. In the beta, [compare both versions](development.md#resume-a-draft)
and save a separate copy. In v0.5.0, copy your text before discarding a draft. Drafts are stored in plain text in this
browser for this notebook and address. Clearing site data, changing ports or moving the folder can
make them unavailable. Browser storage may be limited or disabled. Save important edits to disk.

**Import Markdown.** From **Import & backup**, choose individual UTF-8 Markdown files or a folder.
Compound keeps subfolders below `content/notes/`. It leaves attachments and app settings behind.
Choose your vault folder to skip hidden folders, `private/` and `templates/`. Individually chosen
files have no folder information, so check the preview. Use only trusted notes and backups.
Markdown can include HTML and remote images.

Filenames must be unique across collections. Duplicate names, reserved index pages and hidden
notes are skipped. Review the skipped list and rename conflicting files before retrying.
Check links after importing, especially paths to attachments. Markdown imports and JSON restores
are limited to 32 MiB including JSON formatting. Split large imports into batches.
In the development build, [Compound ZIPs](development.md#take-your-files-with-you) also
carry linked images and PDFs and have a separate 128 MiB limit before compression.

**Back up and restore.** Choose **Download backup** for a portable JSON copy of your visible
Markdown notes, including their paths and YAML metadata. Store it somewhere safe. This file
excludes browser drafts, attachments, the homepage, templates, private folders and hidden notes.
Use the full folder backup above for larger notebooks and complete migrations.

Choose **Restore notes**, select your JSON file and review the list. By default only missing
notes are added. To roll back edits, select **Replace changed notes at matching paths**.
Compound saves the previous versions in `.compound/recovery/` before replacing them.
Other notes stay in place. You can restore these safety copies with the same **Restore notes** action.

**Start fresh.** Use **Import & backup → Start fresh** and confirm **Move examples**.
Only untouched examples are moved into a JSON backup in `.compound/recovery/`. Edited examples
and your own notes stay in place. Links to removed examples may stop working.
The recovery folder is hidden on some systems and ignored by Git. Copy it before reinstalling.

**Update a ZIP copy.** Extract the [latest browser ZIP](https://github.com/Kazu-Labs/compound/releases/latest/download/Compound.zip)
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
- The beta stores Pocket data, sync credentials and local preferences in the browser profile.
  Review [device pairing and recovery](relay.md#privacy-and-recovery) before enabling sync.
  Local transcription and semantic suggestions require separate, optional services.
- Files are plain text. Editors, backup tools and AI assistants with access can read them.

## Use your preferred AI

In the source build, open **Settings & tools** for **Use with AI**, **Import & backup** and the graph. This build also includes [Ask notebook](development.md#ask-a-question).
You can search passages offline or explicitly send selected excerpts to a supported model.

Compound works without an AI account. Choose a workflow based on what your assistant can read.

### Chat apps and local models

1. Choose **Use with AI** in the sidebar. On a phone, open the menu first. When you start from a
   note, it is already selected. On larger screens you can also use the sparkles button on the note.
2. Search by text or `#tag` and select notes. Changing the filter preserves your selections.
   Try `#strategy` with the examples and select both notes.
3. Choose **Summarize**, **Connect** or **Draft a note**, or replace the request with a question.
   For example, “How might these ideas change when I schedule a meeting?”
4. Choose **Review prompt**. Check the full text and use **Back** to adjust your selection.
   Select **Copy prompt** and paste into ChatGPT, Gemini, Claude, Copilot, a local chat app or
   another text assistant. The download button saves the same prompt as a plain text file.
5. Check the citations against your notes. For a draft, review the suggested links, then use
   **New note** to save the title, tags and body. Pasting into chat gives it no access to edit files.

The prompt contains your request, brief instructions and the titles, references and searchable
text of selected notes. Formatting can differ from the original Markdown. Links inside notes
may name other notes, but Compound doesn't follow them to add more files. For long prompts,
select fewer notes to fit the model's input limit.

Prompts are assembled in the browser. Clipboard history and downloaded files can retain copies.
Once you share a prompt, your chat provider's privacy settings apply.

### Assistants that can open the folder

Open the folder containing [AGENTS.md](../AGENTS.md). Codex and other tools that support this
file can read the shared workflows directly. [Claude Code](../CLAUDE.md) and
[Gemini CLI](../GEMINI.md) import it. [GitHub Copilot](../.github/copilot-instructions.md)
points to it. If your assistant doesn't load project instructions, explicitly ask it to read
`AGENTS.md` or attach the guide alongside the files you choose.

Start with “Read AGENTS.md” and any of the requests below. Claude Code also offers the
[optional slash commands](../.claude/commands). Other tools can use plain language.

| Ask in plain language                                                       | Claude Code shortcut                         |
| --------------------------------------------------------------------------- | -------------------------------------------- |
| What do my notes say about strategy? Cite the files.                        | `/ask What do my notes say about strategy?`  |
| Capture this idea and link related notes. Review one quote after each book. | `/capture Review one quote after each book.` |
| Review broken links, orphans and duplicates without editing anything.       | `/vault-review`                              |
| Triage the log for 2026-08-31 and keep the original entries.                | `/triage 2026-08-31`                         |
| Find ideas that independent sources share about reading.                    | `/converge reading`                          |

File access can expose the whole folder. Instructions to skip `content/private/` are a convention,
not access controls. Keep sensitive files outside the assistant's reach, check how your tool
handles data, and back up notes before allowing changes. Ask for a proposed edit first if unsure.
Capture and triage may write files. Vault review only applies fixes when asked to do so.

If Node.js is available on your shell path and dependencies are installed, assistants can run
`npm run index` to refresh the local link graph. If you use only the launcher, an assistant
can still read the Markdown directly. The launcher's private Node.js stays in its own folder.

### Local semantic search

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
