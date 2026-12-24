# Compound

A personal notebook that lives in a folder of Markdown files. Write an idea, connect it to a book
or project, and find it later by a phrase, tag, or link. Everything you need to browse and add notes
runs locally. Claude Code is optional.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dark.png">
  <img src="docs/home.png" alt="Compound home with a search field, recent notes and a sidebar of collections and tags">
</picture>

## Start here

Install [Node.js](https://nodejs.org/) 22 or newer with npm 10.9.2 or newer. The tested Node version
is in `.node-version`. Download and unzip this repository, or use **Use this template** to make a
private copy and clone it. Open a terminal inside the project folder.

```sh
npm ci
npm run dev
```

Open **http://localhost:8080**. Leave the terminal running while you work. Press **Ctrl+C** to stop
the server. Next time, just run `npm run dev`.

### Try a first note

1. Search for `#strategy` and open **The Art of War**. Follow a link, then open **Graph view**
   to see how the notes connect.
2. Choose **New note**. Give it a title like **Choosing a meeting time**, then write
   `How could [[asymmetric-positioning]] apply to scheduling a difficult conversation?`
3. Add a tag such as `work` and save. Compound creates `content/notes/choosing-a-meeting-time.md`
   and refreshes the site. Search for `#work` and star the note to keep it close.

Edit, move, or delete notes in any text editor. The browser only creates new files. On a static site
or a remote preview, **New note** downloads Markdown. Move the file into the selected folder in
`content/` to include it in your vault.

| Action                         | Shortcut          |
| ------------------------------ | ----------------- |
| Search all notes               | `/` or `Ctrl/⌘ K` |
| Open the first search result   | `Enter`           |
| Start a note                   | `N`               |
| Explore links                  | `Ctrl/⌘ G`        |
| Open help                      | `?`               |
| Close a dialog or clear search | `Esc`             |

Use the moon or sun button to switch themes. Compound starts with your system preference.
Stars and theme choices stay in the current browser for that site.

## Make it yours

Start in **Notes** if you're unsure where something belongs. The six example files are there to
explore. Remove them when you're ready, keeping `content/index.md` and the
[frontmatter template](content/templates/note-template.md). Rename the notebook with `pageTitle` in
[quartz.config.yaml](quartz.config.yaml).

| Folder under `content/` | What goes here                         |
| ----------------------- | -------------------------------------- |
| `notes/`                | One idea you want to reuse             |
| `projects/`             | Work with a finish line                |
| `areas/`                | Ongoing responsibilities or interests  |
| `resources/`            | Books, articles, tools and references  |
| `daily/`                | One log per day, named `YYYY-MM-DD.md` |
| `archive/`              | Inactive projects and areas            |

Choose unique filenames across folders. Use `[[file-name]]` or `[[file-name|display text]]` to link
notes. Backlinks appear on the destination page. When renaming a file, update its references too.

**Privacy.** Keep the vault and development server private. A build includes searchable note text
in `public/`, including archived notes. Review the output before sharing it. The template excludes
`content/private/` from Git, the site, and local indexes. This does not encrypt files or prevent
an editor or AI tool with filesystem access from reading them.

## Optional Claude Code workflows

Open [Claude Code](https://claude.com/product/claude-code) in this folder. Review its data settings
before using it with private notes. The commands follow [CLAUDE.md](CLAUDE.md).

| Command             | What it does                                                                          |
| ------------------- | ------------------------------------------------------------------------------------- |
| `/capture <idea>`   | Finds related notes and files or updates the idea                                     |
| `/ask <question>`   | Answers from the vault with citations                                                 |
| `/vault-review`     | Reports broken links, missing metadata and orphan notes. Add `apply` to request fixes |
| `/triage [date]`    | Turns daily entries into linked notes                                                 |
| `/converge [topic]` | Looks for ideas shared by independent sources                                         |

For optional local semantic search, install `@huggingface/transformers` with
`npm install --no-save @huggingface/transformers`, then run `npm run search -- "your question"`.
The first run downloads an embedding model. Browser search works without it.

## Development

- `npm run index` refreshes `.compound/index.json` for the vault tools. Run it after edits before
  inspecting the link graph on disk. The web app uses Quartz’s live index.
- `npm run build` generates the static site in `public/`. Use a host with clean URLs. Set `baseUrl`
  in the Quartz config before publishing.
- `npm test` runs the test suite. `npm run check` checks TypeScript and formatting.
- `npx quartz build --serve` runs a preview without file creation. If port 8080 is busy, use
  `npm run dev -- --port 8081` and open the address printed in your terminal.

The interface lives in [quartz/compound](quartz/compound) and [custom.scss](quartz/styles/custom.scss).
[scripts/note.mjs](scripts/note.mjs) formats both downloaded and locally saved files.
[scripts/capture.mjs](scripts/capture.mjs) handles local creation.

Built on [Quartz](https://github.com/jackyzha0/quartz) under the [MIT license](LICENSE.txt),
with [Inter](https://rsms.me/inter/) and [Lucide](https://lucide.dev/).
