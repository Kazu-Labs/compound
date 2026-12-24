# Compound

[![Build and installer checks](https://github.com/Kazu-Labs/compound/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/Kazu-Labs/compound/actions/workflows/build.yml)
[Latest release](https://github.com/Kazu-Labs/compound/releases/latest) · [MIT license](LICENSE.txt)

**Find the idea you remember, even when you forget where you wrote it.** Compound keeps your notes
in Markdown files on your computer. Search for a phrase, follow a backlink or explore the graph.
It runs in your browser on macOS, Windows and Linux without an account or API key.

[![Download Compound (ZIP)](docs/download.svg)](https://github.com/Kazu-Labs/compound/releases/latest/download/Compound.zip)

[Open Compound](#start-in-three-steps) · [Try a linked note](#try-a-linked-note) · [Use your preferred AI](#use-your-preferred-ai) · [Get help](#get-help)

<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/dark.png">
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/home.png">
  <img alt="A Friday reminder links to Reading. Searching for #habit finds the reminder, and both notes appear together in Graph view." src="docs/compound-demo.gif">
</picture>

[Download the 22-second demo (MP4)](docs/compound-demo.mp4?raw=true) · [Light mode](docs/home.png) · [Dark mode](docs/dark.png)

## Start in three steps

1. [Download Compound.zip](https://github.com/Kazu-Labs/compound/releases/latest/download/Compound.zip)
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

For Git history, [use the GitHub template](https://github.com/Kazu-Labs/compound/generate),
choose **Private**, clone your copy and start at step 2.

## Try a linked note

The examples include a reading list. Add a reminder that links back to it.

1. Choose **New note**. Enter **Friday reading review** as the title, keep **Notes** as the
   collection and add the tag `habit`. Paste this into the note and choose **Save note**.

   > Every Friday, pick one idea from my [[reading]] list and try it at work.

2. From **Home**, search for `#habit`. Open **Friday reading review** and follow the **reading**
   link. Under **Backlinks** on the Reading page, you’ll see the reminder you just wrote.
3. Choose **Graph view** to see what else links to Reading. Select a title to open it.

[See the finished graph](docs/reading-graph.png)

### Where your notes live

Open `content/notes/friday-reading-review.md` in any text editor. Use `[[filename]]` to link
another note by its unique filename without the extension. Press **?** in Compound for shortcuts.

Back up the whole `content/` folder. Publishing the repository or generated site can expose your notes.
[Remove the examples, restore a backup or upgrade](docs/setup.md#keep-your-notes) · [Privacy](docs/setup.md#privacy)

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
