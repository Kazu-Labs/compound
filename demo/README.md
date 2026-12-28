# Compound interactive preview

Run `node demo/build.mjs` from the repository root after `npm ci`. Open
`demo/dist/index.html` in a browser. To serve the preview locally, run
`python3 -m http.server 3000 --bind 127.0.0.1 --directory demo/dist`.

The self-contained page uses seven fictional notes. It shares Compound's search and related-note
functions. Its simplified notebook, editor and connection map demonstrate the workflow. The
installed app has a different layout and a full Markdown renderer. The sample editor supports
plain paragraphs, second-level headings, quotes and links to note titles.

Try following **Morning pages** and opening **The quiet mile** in the graph. **Watch tour**
plays that path with a separate copy of the sample data. Changes in the interactive notebook
last until reset or reload. No notes are read from disk, stored in the browser or sent to a server.

The build includes local fonts and license notices. It produces no external
requests until someone opens GitHub or chooses a download. Download links use the published version and filenames in `notebook.tsx`. When the browser
reports a supported 64-bit CPU and platform, the download dialog marks the matching installer.
All options stay visible if the architecture is unknown.
