# Compound

A local Markdown notebook for ideas you want to find again. Connect a book to a project,
search for a phrase you remember, or follow backlinks to see where an idea turned up before.

[**Download Compound (ZIP)**](https://github.com/Kazu-Labs/compound/releases/latest/download/Compound.zip) ·
[Use the GitHub template](https://github.com/Kazu-Labs/compound/generate) ·
[Setup and troubleshooting](docs/setup.md)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dark.png">
  <img src="docs/home.png" alt="Compound home with a search field, recent notes and a sidebar of collections and tags">
</picture>

## Start in three steps

1. **Download and extract the ZIP** into a folder you plan to keep, such as Documents.
   Open the extracted folder. Your notes will live here.
2. **Run the launcher** for your computer.

   | System                        | File to open                                              |
   | ----------------------------- | --------------------------------------------------------- |
   | Windows 10 or 11              | Double-click **Start Compound.cmd**                       |
   | macOS, Apple silicon or Intel | Double-click **Start Compound.command**                   |
   | Desktop Linux                 | Select **Run as a Program** on **Start Compound.command** |

3. **Wait for your browser to open.** The first launch downloads Node.js and dependencies into
   this folder. It takes a few minutes and needs internet access. Leave the launcher window open
   while you work. Press **Ctrl+C** to stop and use the same launcher next time.

You can start without a GitHub account, a separate Node.js installation, or an AI subscription.
If the launcher is blocked or the browser stays closed, see the [setup guide](docs/setup.md).
For version history, [create a repository from the template](https://github.com/Kazu-Labs/compound/generate),
choose **Private**, and clone your copy before step 2.

## Try it with one idea

1. Search for `#strategy`. Open **The Art of War** and follow a link. Choose **Graph view** to
   explore connected notes.
2. Choose **New note**. Set the title to **Choosing a meeting time**, the collection to **Notes**
   and the tag to `work`. Try this as the note text.

   > How could [[asymmetric-positioning]] apply to scheduling a difficult conversation?

3. Select **Save note**, then **Home**. Search for `#work` and click the star beside the result.
   Open the linked note to see your new backlink.

The new file is `content/notes/choosing-a-meeting-time.md`. Edit it with any text editor.
Compound refreshes as you save. **Download Markdown** appears on remote or read-only previews.
Move the download into the matching folder under `content/` in your local copy.

## Make it yours

Start with **Notes** for individual ideas. Use **Projects** for goals, **Areas** for ongoing
interests, **Resources** for sources, **Daily** for one log per day and **Archive** for inactive work.

- Link by filename with `[[file-name]]` or `[[file-name|display text]]`. Use a unique filename
  across all collections. Update references if you rename a file.
- Press `/` to search, `Enter` to open the first result, `N` for a new note, `?` for help and
  `Esc` to close a dialog. Use `Ctrl+K` or `⌘K` for global search and `Ctrl+G` or `⌘G` for the graph.
- Use the moon or sun to switch themes. Stars and theme preferences stay in this browser for
  this site address.
- [Start with an empty notebook, back up your notes or upgrade](docs/setup.md#keep-your-notes).

**Keep your notebook private.** Notes are ordinary files. Back up the entire `content/` folder.
Publishing your repository or generated site can expose notes, including archived entries and
searchable text. [Read the privacy notes](docs/setup.md#privacy) before sharing.

## Use your preferred AI

**Chat apps** such as ChatGPT, Claude, Gemini or a local model with a chat interface work by
copy and paste. Open **Use with AI** in the sidebar, select notes and type a question. Choose
**Review prompt** and **Copy prompt**, then paste into your chat. Compound sends nothing to an AI
service and needs no API key.

**Assistants with file access** can work directly with your Markdown. Open the project folder in
Codex, Cursor, Claude Code, Gemini CLI or a similar tool. Try this with the sample notes.

> Read AGENTS.md. What have I written about strategy? Cite the notes and leave the files unchanged.

[See examples, privacy guidance and Claude shortcuts](docs/setup.md#use-your-preferred-ai).

## Development

**Developers** can run `npm ci` followed by `npm run dev` with the [pinned Node version](.node-version).
See [development and testing](docs/setup.md#development-and-testing) for build and verification commands.

Built on [Quartz](https://github.com/jackyzha0/quartz) under the [MIT license](LICENSE.txt),
with [Inter](https://rsms.me/inter/) and [Lucide](https://lucide.dev/).
