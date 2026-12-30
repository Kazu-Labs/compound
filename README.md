# Compound

[![Build and installer checks](https://github.com/Kazu-Labs/compound/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/Kazu-Labs/compound/actions/workflows/build.yml)
[Stable v0.5.0](https://github.com/Kazu-Labs/compound/releases/latest) · [Prerelease v1.0.0-beta.2](https://github.com/Kazu-Labs/compound/releases/tag/v1.0.0-beta.2) · [MIT license](LICENSE.txt)

**A local Markdown notebook for macOS, Windows and Linux.** Capture a thought, link it to an old note and find it again with a phrase you remember. Your notes live in ordinary files on your computer. No account or AI setup required.

[Download Compound](#download-compound) · [Try the beta](#try-the-beta-in-a-minute) · [Watch the 24-second walkthrough](docs/preview/compound-beta.mp4?raw=true) · [Get help](#get-help)

<a name="download-compound-v050"></a>

## Download Compound

Choose **v1.0.0-beta.2** to try the new Home screen, draft recovery and scheduled tasks.
Choose **v0.5.0** for the current stable release. Install the beta manually.

| Your computer          | Beta 2                                                                                                                             | Stable v0.5.0                                                                                                          | How to install                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Mac with Apple silicon | [Beta DMG](https://github.com/Kazu-Labs/compound/releases/download/v1.0.0-beta.2/Compound-1.0.0-beta.2-mac-arm64.dmg)              | [Stable DMG](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound-0.5.0-mac-arm64.dmg)              | Drag Compound to Applications.                                    |
| Mac with Intel         | [Beta DMG](https://github.com/Kazu-Labs/compound/releases/download/v1.0.0-beta.2/Compound-1.0.0-beta.2-mac-x64.dmg)                | [Stable DMG](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound-0.5.0-mac-x64.dmg)                | Drag Compound to Applications.                                    |
| Windows 10 or 11 (x64) | [Beta EXE](https://github.com/Kazu-Labs/compound/releases/download/v1.0.0-beta.2/Compound-1.0.0-beta.2-win-x64.exe)                | [Stable EXE](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound-0.5.0-win-x64.exe)                | Run the installer.                                                |
| Ubuntu or Debian (x64) | [Beta DEB](https://github.com/Kazu-Labs/compound/releases/download/v1.0.0-beta.2/Compound-1.0.0-beta.2-linux-amd64.deb)            | [Stable DEB](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound-0.5.0-linux-amd64.deb)            | Open in your software installer.                                  |
| Other Linux (x64)      | [Beta AppImage](https://github.com/Kazu-Labs/compound/releases/download/v1.0.0-beta.2/Compound-1.0.0-beta.2-linux-x86_64.AppImage) | [Stable AppImage](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound-0.5.0-linux-x86_64.AppImage) | Allow execution in file properties, then open.                    |
| Local browser version  | [Beta ZIP](https://github.com/Kazu-Labs/compound/releases/download/v1.0.0-beta.2/Compound.zip)                                     | [Stable ZIP](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound.zip)                              | Extract the folder and [run the launcher](#start-in-three-steps). |

**Which Mac?** Check **Apple menu → About This Mac**. An Apple M-series chip means Apple silicon.

**Already using Compound?** [Back up your notebook](docs/desktop.md#your-notebook) before upgrading.
The desktop beta can open your existing notes. To try it separately, unzip the
[beta browser version](https://github.com/Kazu-Labs/compound/releases/download/v1.0.0-beta.2/Compound.zip) into a new folder.

The desktop installers are unsigned and the Mac builds are not notarized. If your system blocks
installation, keep its protections on and try the [browser setup](#start-in-three-steps).

## Try the beta in a minute

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/preview/dark.png">
  <img alt="Compound beta Home with a quick capture box, today's tasks and recent notes." src="docs/preview/home.png">
</picture>

1. Choose **Explore examples** to follow links between three sample notes. Your notebook stays unchanged.
2. Return to Home. Type `Call Sam tomorrow at 3pm`, choose **Make task** and check the date before saving. Open **Tasks** to [set a repeat schedule](docs/development.md#plan-your-day).
3. Choose **New note**, write a line and close the editor. Open **Drafts** on Home to [pick up where you left off](docs/development.md#resume-a-draft). Save it to include it in notebook backups.

For the [seven notes from the walkthrough](https://github.com/Kazu-Labs/compound/releases/download/v1.0.0-beta.2/writing-notebook.json), open **Settings & tools → Import & backup → Restore notes** and select the downloaded JSON file. Review the list before restoring.

**On your phone**, [download Compound Pocket](https://github.com/Kazu-Labs/compound/releases/download/v1.0.0-beta.2/Compound-Pocket.html) and open it in a browser that supports local HTML.
Capture ideas offline and transfer them by file. [Phone setup](docs/development.md#capture-on-your-phone)
covers the hosted option and [encrypted sync with a private relay](docs/relay.md#private-relay).

**Building from source?** [Pair your phone for automatic sync](docs/relay.md). Choose notes or
entire collections, scan a one-time code and save offline. The new sync options need a trusted
HTTPS host and matching Pocket files. They are not included in the beta.2 downloads.

[Beta guide](docs/development.md) · [Release notes](https://github.com/Kazu-Labs/compound/releases/tag/v1.0.0-beta.2) · [SHA-256 checksums](https://github.com/Kazu-Labs/compound/releases/download/v1.0.0-beta.2/SHA256SUMS.txt) · [Web clipper](clipper/README.md) · [Build from source](docs/desktop.md#build-on-your-target-system)

## Desktop app

The following walkthrough shows **stable v0.5.0**. For the beta, see the [new interface and workflows](docs/development.md).

<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/dark.png">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/reading.png">
  <img alt="Search for The creative habit, follow Morning pages to The quiet mile, then read the essay in dark focus mode and open the Markdown editor." src="docs/compound-demo.gif">
</picture>

[Watch the 25-second demo (MP4)](docs/compound-demo.mp4?raw=true) · [Home](docs/home.png) · [Light](docs/reading.png) · [Dark](docs/dark.png) · [Mobile](docs/mobile.png)

Open Compound and allow a minute for the first launch. Everything you need is included.
New desktop notebooks start empty. [Try the sample notebook](#try-the-demo-notebook) or write your first note.

1. Choose **New note**, give it a title, write a few lines and select **Save note**.
2. Leave Compound running and press **⌘+Shift+Space** on Mac or **Ctrl+Shift+Space** on
   Windows or Linux. Type a thought and press **⌘+Enter** or **Ctrl+Enter**.
3. Open **Today** to find that thought in your daily note. Choose **Compound → Show notes folder**
   to see the Markdown files on your computer.

**Moving from the browser version?** The two notebooks are separate. In the old copy, choose
**Import & backup → Download backup**. In the desktop app, choose **Import & backup → Restore notes**
and select the backup. For attachments, use a [full folder backup](docs/desktop.md#your-notebook).

[Desktop guide and updates](docs/desktop.md) · [Release notes and checksums](https://github.com/Kazu-Labs/compound/releases/tag/v0.5.0)

## Try the demo notebook

[Download the seven writing notes](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/writing-notebook.json)
to follow the video. You can also find the file in [docs](docs/writing-notebook.json) in the browser ZIP.

1. Open **Import & backup → Restore notes → Choose backup**. Select `writing-notebook.json`,
   review the files and choose **Restore 7 notes** in a fresh notebook. Existing notes are skipped by default.
2. Press **⌘+K** on Mac or **Ctrl+K** on Windows or Linux. Search for `creative` and press
   **Enter**. A matching title comes before notes that just mention the phrase.
3. Follow **Morning pages**. In **Connections**, choose **The quiet mile** to see how a journal
   entry became the opening line of an essay. **Backlinks** lists notes that link to the one you're reading.
4. Try the moon or sun button to switch themes. On a wide screen, choose **Focus mode** to
   hide both sidebars. Press **Esc** to bring them back.

[Connections graph](docs/reading-graph.png) · [Focus mode](docs/focus.png) · [Markdown editor](docs/editor.png)

## Start in three steps

Both versions run on your computer. The beta starts empty. Stable includes a starter notebook about reading.

1. Download the [beta ZIP](https://github.com/Kazu-Labs/compound/releases/download/v1.0.0-beta.2/Compound.zip) or [stable ZIP](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound.zip).
   Extract the whole archive into a new folder in Documents. Keep this folder with your notes.
2. Open the launcher for your computer.

   | System           | Launcher                                                |
   | ---------------- | ------------------------------------------------------- |
   | macOS            | Double-click `Start Compound.command`                   |
   | Windows 10 or 11 | Double-click `Start Compound.cmd`                       |
   | Desktop Linux    | Select **Run as a Program** on `Start Compound.command` |

3. Wait for your browser to open. The first launch needs internet access for a few minutes to
   install Node.js and dependencies in the folder. Leave the terminal open while you work.
   Press **Ctrl+C** to stop. Next time, open the same launcher, even offline.

On first launch, choose **Explore examples**. For the beta, follow the [one-minute tour](#try-the-beta-in-a-minute).
The linked-note exercise below uses the stable version’s reading notebook.

For Git history, [use the GitHub template](https://github.com/Kazu-Labs/compound/generate),
choose **Private**, clone your copy and start at step 2.

## Try a linked note

With the examples open, add a reminder that links back to your reading list.

1. Choose **New note**. Enter **Friday reading review** as the title, keep **Notes** as the
   collection and add the tag `habit`. Type `[[` and select **Reading** as you write the sentence
   below, or paste it in full. Choose **Save note**.

   > Every Friday, pick one idea from my [[reading]] list and try it at work.

2. From **Home**, search for `#habit`. Open **Friday reading review** and follow the **reading**
   link. Under **Backlinks** on the Reading page, you’ll see the reminder you just wrote.
3. Choose **Graph view** to see what else links to Reading. Select a title to open it.

Open the reminder and choose **Edit**. Use the toolbar for headings, bold, italics, quotes,
checklists and links. Select text and press **Ctrl+B** or **Ctrl+I** (use **⌘** on Mac) to format it.
Press **Ctrl+Enter** or
**⌘+Enter** to save. The file stays at `content/notes/friday-reading-review.md`, so links still work.
Press **?** for shortcuts.

**Drafts** stay in this browser. In v0.5.0, choose **Continue your draft** on Home for a new note, or reopen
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

In the beta, open **Settings & tools → Import & backup**. In v0.5.0, open **Import & backup** in the sidebar.

- **Import Markdown** copies trusted `.md` files or a folder into `content/notes/`. Preview the list
  before importing. Existing notes and the original files stay unchanged.
- **Download backup** saves visible Markdown notes in one JSON file. **Restore notes** previews
  the changes and skips existing notes by default.
- **Start fresh** moves only unchanged examples to a recovery file. Your own notes stay in place.

For a full backup including attachments, templates and private notes, copy the entire `content/`
folder. Publishing the repository or generated site can expose your notes.
[Import limits, recovery and upgrades](docs/setup.md#keep-your-notes) · [Privacy](docs/setup.md#privacy)

## Use your preferred AI

Open **Settings & tools → Use with AI** in the beta or **Use with AI** in the v0.5.0 sidebar.
Select notes and ask a question. Choose
**Review prompt**, check the text, then **Copy prompt** and paste it into your chat.
Only the selected text goes into the prompt. Once you paste, the chat provider’s privacy settings apply.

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

Built with [Quartz](https://github.com/jackyzha0/quartz), [Inter](https://rsms.me/inter/), [Newsreader](quartz/static/newsreader-LICENSE.txt) and [Lucide](https://lucide.dev/).
