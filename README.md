# Compound

[![Build and installer checks](https://github.com/Kazu-Labs/compound/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/Kazu-Labs/compound/actions/workflows/build.yml)
[Latest release](https://github.com/Kazu-Labs/compound/releases/latest) · [MIT license](LICENSE.txt)

**A local Markdown notebook for macOS, Windows and Linux.** Search a phrase you remember,
follow a link to an old journal entry and see which drafts grew out of it. Your notes stay
in ordinary files on your computer. No account or API key required.

[Download v0.5.0](#download-compound-v050) · [Try the demo notebook](#try-the-demo-notebook) · [Browser setup](#start-in-three-steps) · [Use AI](#use-your-preferred-ai) · [Get help](#get-help)

<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/dark.png">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/reading.png">
  <img alt="Search for The creative habit, follow Morning pages to The quiet mile, then read the essay in dark focus mode and open the Markdown editor." src="docs/compound-demo.gif">
</picture>

[Watch the 25-second demo (MP4)](docs/compound-demo.mp4?raw=true) · [Home](docs/home.png) · [Light](docs/reading.png) · [Dark](docs/dark.png) · [Mobile](docs/mobile.png)

## Download Compound v0.5.0

| Your computer          | Download                                                                                                               | How to install                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Mac with Apple silicon | [Mac DMG (Apple silicon)](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound-0.5.0-mac-arm64.dmg) | Open the DMG and drag Compound to Applications.        |
| Mac with Intel         | [Mac DMG (Intel)](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound-0.5.0-mac-x64.dmg)           | Open the DMG and drag Compound to Applications.        |
| Windows 10 or 11 (x64) | [Windows EXE](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound-0.5.0-win-x64.exe)               | Open the installer. Compound starts when it finishes.  |
| Ubuntu or Debian (x64) | [Linux DEB](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound-0.5.0-linux-amd64.deb)             | Open the package in your software installer.           |
| Other Linux (x64)      | [Linux AppImage](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound-0.5.0-linux-x86_64.AppImage)  | Allow execution in file properties, then double-click. |

**Which Mac?** Open the **Apple menu → About This Mac**. Choose Apple silicon if you see an Apple chip
such as M1 or M4, or Intel if you see an Intel processor.

These installers are unsigned. macOS and Windows may block them. Keep your security settings
enabled and try the [browser version](#start-in-three-steps) if needed.

[![Download Compound for the browser (ZIP)](docs/download.svg)](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound.zip)

## Try the development version

The installers above contain v0.5.0. The [source build](docs/development.md) is **1.0.0 beta 2**.

[Watch the beta walkthrough](docs/preview/compound-beta.mp4?raw=true) · [Home in light mode](docs/preview/home.png) · [Dark mode](docs/preview/dark.png) · [Recurring tasks](docs/preview/schedule.png) · [Phone capture](docs/preview/pocket.png)

Start with **Explore examples** or type a thought directly on Home. Save it to **Inbox**,
or choose **Task** to add it to today’s agenda. **Ctrl+K** or **⌘+K** searches your notebook
and previews matches. Try `ideas I had last week about writing`.

- [Resume a draft](docs/development.md#resume-a-draft) or keep both versions when a note changes elsewhere.
- [Plan your day](docs/development.md#plan-your-day). Try `Call Sam tomorrow at 3pm` and choose **Make task**.
- [Record a thought](docs/development.md#voice-notes), create a study guide or [share selected notes](docs/development.md#share-a-copy).
- [Capture on your phone](docs/development.md#capture-on-your-phone) while your computer is off. Transfer a file or [pair devices](docs/relay.md).
- [Move your notebook](docs/development.md#take-your-files-with-you) with a Markdown ZIP, including linked images and PDFs.

[Development guide](docs/development.md) · [Web clipper](clipper/README.md) · [Build the desktop app](docs/desktop.md#build-on-your-target-system)

The walkthrough below describes v0.5.0.

## Desktop app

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

The **browser version** runs locally with a starter notebook about reading. The writing notes from the video are optional.

1. [Download Compound.zip](https://github.com/Kazu-Labs/compound/releases/download/v0.5.0/Compound.zip)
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

Choose **Use with AI** in the sidebar, select notes and ask a question. Choose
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

Built with [Quartz](https://github.com/jackyzha0/quartz), [Inter](https://rsms.me/inter/), [Newsreader](quartz/static/newsreader-LICENSE.txt) and [Lucide](https://lucide.dev/).
