# Compound

[![Build and installer checks](https://github.com/Kazu-Labs/compound/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/Kazu-Labs/compound/actions/workflows/build.yml)
[Latest release](https://github.com/Kazu-Labs/compound/releases/latest) · [MIT license](LICENSE.txt)

**Find the idea you remember, even when you forget where you wrote it.** Compound keeps your notes
in Markdown files on your computer. Import a folder, edit notes in your browser and type `[[` to link ideas.
It runs in your browser on macOS, Windows and Linux without an account or API key.

[![Download Compound from main (ZIP)](docs/download.svg)](https://github.com/Kazu-Labs/compound/archive/refs/heads/main.zip)

**v0.4.0 on main** · [Quick start](#start-in-three-steps) · [Desktop](#desktop-app) · [Try a linked note](#try-a-linked-note) · [Import & backup](#import-and-back-up-notes) · [Use AI](#use-your-preferred-ai) · [Get help](#get-help)

<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/dark.png">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/home.png">
  <img alt="A Friday reminder links to Reading. Searching for #habit finds the reminder, and both notes appear together in Graph view." src="docs/compound-demo.gif">
</picture>

[Download the 22-second demo (MP4)](docs/compound-demo.mp4?raw=true) · [Light mode](docs/home.png) · [Dark mode](docs/dark.png)

## Start in three steps

1. [Download the main ZIP](https://github.com/Kazu-Labs/compound/archive/refs/heads/main.zip)
   and extract the whole folder somewhere you want to keep it, such as Documents.
2. Open the launcher for your computer.

   | System           | Launcher                                                |
   | ---------------- | ------------------------------------------------------- |
   | macOS            | Double-click `Start Compound.command`                   |
   | Windows 10 or 11 | Double-click `Start Compound.cmd`                       |
   | Desktop Linux    | Select **Run as a Program** on `Start Compound.command` |

3. Wait for your browser to open. The first launch needs internet access for a few minutes to
   install Node.js and dependencies in the folder. Leave the terminal open while you work.
   Press **Ctrl+C** to stop. Next time, open the same launcher, even offline.

On first launch, choose **Explore examples** for the walkthrough, **Import Markdown** to bring
your own notes or **Start fresh** to move the untouched examples aside.

For Git history, [use the GitHub template](https://github.com/Kazu-Labs/compound/generate),
choose **Private**, clone your copy and start at step 2.

## Desktop app

Prefer a standalone window? Open the latest successful **main** run in
[GitHub Actions](https://github.com/Kazu-Labs/compound/actions/workflows/build.yml?query=branch%3Amain)
and download the desktop artifact for your system. Sign in to GitHub to download artifacts.
These are unsigned preview builds. The Download button above gives you the browser version.

- **Quick capture** works while the app is running. Press **⌘+Shift+Space** on macOS or
  **Ctrl+Shift+Space** on Windows and Linux. Write a thought, then press **⌘+Enter** or
  **Ctrl+Enter** to append it to today’s note.
- The app starts with an empty notebook. Open **Import & backup** to bring in your Markdown or
  restore a Compound backup. Choose **Compound → Show notes folder** to see the files.

[Installer choices, update behavior and build instructions](docs/desktop.md)

## Try a linked note

With the examples open, add a reminder that links back to your reading list.

1. Choose **New note**. Enter **Friday reading review** as the title, keep **Notes** as the
   collection and add the tag `habit`. Type `[[` and select **Reading** as you write the sentence
   below, or paste it in full. Choose **Save note**.

   > Every Friday, pick one idea from my [[reading]] list and try it at work.

2. From **Home**, search for `#habit`. Open **Friday reading review** and follow the **reading**
   link. Under **Backlinks** on the Reading page, you’ll see the reminder you just wrote.
3. Choose **Graph view** to see what else links to Reading. Select a title to open it.

[See the finished graph](docs/reading-graph.png)

Open the reminder and choose **Edit**. Change the title or text and press **Ctrl+Enter** or
**⌘+Enter** to save. The file stays at `content/notes/friday-reading-review.md`, so links still work.
Press **?** for shortcuts.

**Drafts** stay in this browser. Choose **Continue your draft** on Home for a new note, or reopen
a note and choose **Edit** to recover an unfinished change. Save before switching browsers or computers.

## Build a daily habit

- **Today** creates a daily Markdown note with your first entry. Each new entry goes at the end
  of the same file in `content/daily/`.
- **Rediscover** brings back notes from this date in past years and ideas you haven't opened in
  two weeks. Open a note and choose **Related notes** to see why two ideas might belong together.
  Choose **Link notes** and confirm to add a link to the first note.
- **Weekly reflection** on Home shows notes dated in the last seven days and their most common
  tags. Write a takeaway and save it to today's note.

These suggestions run locally without a model or an account. Visit dates stay in this browser.

## Import and back up notes

Open **Import & backup** in the sidebar.

- **Import Markdown** copies trusted `.md` files or a folder into `content/notes/`. Preview the list
  before importing. Existing notes and the original files stay unchanged.
- **Download backup** saves visible Markdown notes in one JSON file. **Restore notes** previews
  the changes and skips existing notes by default.
- **Start fresh** moves only unchanged examples to a recovery file. Your own notes stay in place.

For a full backup including attachments, templates and private notes, copy the entire `content/`
folder. Publishing the repository or generated site can expose your notes.
[Import limits, recovery and upgrades](docs/setup.md#keep-your-notes) · [Privacy](docs/setup.md#privacy)

## Use your preferred AI

**In any chat**, choose **Use with AI** in Compound, select notes and ask a question. Choose
**Review prompt**, check the text, then **Copy prompt** and paste it into your chat.
Compound sends nothing automatically. Once you paste, the chat provider’s privacy settings apply.

**For assistants with file access**, open the project folder in Codex, Cursor, Claude Code,
Gemini CLI or a similar tool. Try this with the sample notes.

> Read AGENTS.md. What have I written about strategy? Cite the notes and leave the files unchanged.

[Assistant setup, privacy and Claude shortcuts →](docs/setup.md#use-your-preferred-ai)

## Get help

- **Browser didn’t open?** Copy the local address from the terminal into your browser.
  If the launcher is blocked, see [troubleshooting](docs/setup.md#troubleshooting).
- **Found a bug?** [Open an issue](https://github.com/Kazu-Labs/compound/issues/new) with your
  operating system and steps to reproduce it. Leave out personal notes and file paths.
- **Developing locally?** Use the [pinned Node version](.node-version), then run `npm ci` and
  `npm run dev`. See [development and testing](docs/setup.md#development-and-testing).

Built with [Quartz](https://github.com/jackyzha0/quartz), [Inter](https://rsms.me/inter/) and [Lucide](https://lucide.dev/).
