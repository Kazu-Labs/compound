# Try the development build

These features are in the source build, ahead of the v0.5.0 downloads. Use the
[pinned Node version](../.node-version) and run `npm ci`, then `npm run dev` from a clean
checkout. Open the local address printed in the terminal. For a desktop build, follow the
[desktop instructions](desktop.md#build-on-your-target-system).

## Get a thought out of your head

Press **C** or choose **Quick capture**. Paste a paragraph, URL, screenshot or PDF. Press
**Ctrl+Enter** or **⌘+Enter** to save a new Markdown file in **Inbox**. The first line supplies
a title. You can file it later with **Move to…**. Each capture has a stable filename so you can
change the title without breaking wiki links.

- In the desktop app press **Ctrl+Shift+Space** or **⌘+Shift+Space** from another application.
  This shortcut now saves to Inbox. **Today** still appends to the daily log.
- Try the [optional browser clipper](../clipper/README.md) for a selection, article text or page link.
- On Home, **Continue** reopens the last note or project. An unfinished edit opens in the editor.
  Use **Continue your draft** for a new, unsaved note.

## Clear the Inbox

Choose **Inbox → Review inbox**. Each card shows one capture. Choose its new collection
or **Skip for now** to keep it in the Inbox. Use **Undo move** to put the last filed note
back. The queue covers notes directly in `inbox/`. New captures wait until your next review.

Moved notes keep their filenames, stars, reading activity and drafts in this browser.
Use **Open full note** when you need to read or edit the original. If the file changes in
another app during review, choose **Reload capture** to check it again before moving.

## Start with one note

1. Choose **Take a tour** on Home or under **Settings & tools → Help & shortcuts**. Practice searching for a
   note and making a link. The practice notes stay separate from your notebook.
2. Choose **New note** and start with Meeting, Journal, Research or Project. Or just type.
   The editor shows formatting as you go. Move the cursor to a line to edit its markup.
   Use the code button to switch to raw Markdown.
3. Type `[[` and select a note, or click a suggested title below the editor. Hover over a
   link in the saved note or focus it with the keyboard to preview its destination.
4. Save your new note with **Ctrl+Enter** or **⌘+Enter**. Until you do, the draft stays
   in this browser profile. Edits to existing notes save after a short pause.
   Wait for **Saved automatically** or use **Save changes** before closing.

Drop, paste or attach PNG, JPEG, GIF, WebP and PDF files up to 12 MB each. Compound copies
them into `attachments/` immediately. Discarding a draft leaves its attachments there.

## Find a thought again

Search locally in English with phrases such as `ideas I had last week about marketing`,
`notes from yesterday` or `show me notes from last month about writing`. You can also use
`past 14 days #research`. Dates use your local calendar and weeks start on Monday. The filter
shows the dates it understood. Quoting a search keeps date words literal. This search uses
keywords and date rules and never sends a query to a model.

Older related notes can surface in the editor as you type. Select a suggested title to link
it. Suggestions use titles, matching words and tags. No links are added automatically.

- Press **Ctrl+K** or **⌘+K** to search notes and actions. Type `>` to see just actions.
  Use the arrow keys and Enter to choose one.
- In **Smart collections**, choose **+ Save a search**. Name it “Writing projects” and
  try `in:projects #writing`. The list updates as notes change. Saved searches stay on this device.
- Open a note and choose **Settings & tools → Related notes** to review unlinked mentions of its title.
  Confirm **Link mention** to turn the first matching plain text in another note into a link.
- Open **Weekly digest** on Home to see the last seven days of dated notes, frequently used
  tags, excerpts and up to 20 unfinished tasks. Save your takeaway to today's note.

## Work across notes

- **Tasks** gathers unfinished Markdown checklist items across visible notes. A check updates
  the line in the original file. Follow its title to see the full context. Use **Undo task**
  if you checked it by mistake.
- **Project workspace** appears on a note in Projects. Link notes with `[[` or give them a
  common tag to group them. Write “Decision” before an agreement to include it in the decisions list.
- **Settings & tools → Combine notes** turns 2–10 notes into an editable summary, article
  draft or plan with links. It extracts sentences and groups themes locally. Review the
  wording and check the sources, then save a new note. The originals stay unchanged.
- **Settings & tools → Knowledge review** shows highlights from the past 30 days, notes
  opened on multiple days and older notes with no recent visits. Visit counts stay in
  this browser profile.

## Ask a question

Choose **Ask notebook**, enter a question and select **Find answers**. Compound searches the
local index by keyword and shows up to five matching passages. Follow a title to check the
original. No model is required.

For a generated answer, expand **Ask a model about these passages** and review every excerpt.
Choose Ollama (port 11434) or LM Studio (port 1234) with a local server running, or use OpenAI,
Anthropic or Gemini with your own API key. Enter the exact model ID available to you.
Only **Send to …** submits the question and displayed excerpts with answering instructions.
Cloud providers receive that text and may charge you. Compound does not save your key to disk.
Check numbered citations yourself. A valid link does not guarantee the answer is correct.

## Move in with existing notes

Find **Import & backup** under **Settings & tools**. On a small screen, open the sidebar first.

- **Open in place** in the desktop app with **Ctrl+O** or **⌘+O**. Choose a dedicated, trusted
  folder of Markdown files. Compound restarts and edits these files directly. Keep iCloud Drive,
  OneDrive or Dropbox files available offline and let sync finish before editing on another device.
  Your sync app handles transfers. Compound does not merge simultaneous edits.
  Choose **Compound → Use built-in notebook** to switch back.
- **Import a copy** with **Import & backup → Import Markdown**. Choose files, an Obsidian
  folder or a ZIP containing Markdown. For Notion, export as **Markdown & CSV**. Compound
  removes Notion page IDs and converts matching page links. Extract nested ZIPs first.
  Review the proposed paths before confirming. Duplicate, reserved and hidden notes are skipped.
  ZIPs are limited to 32 MB compressed, 24 MB of Markdown, 2,500 files and 4 MB per note.
  Only Markdown is imported. Copy attachments separately and check their links.

Keep filenames unique across folders. Only open trusted notebooks. Markdown can contain HTML
and references to remote media. Try a copy of a large or complex notebook first.

## Take your files with you

Choose **Settings & tools → Import & backup → Export Markdown ZIP**. Unzip it and open
the folder in your Markdown editor. Collection paths stay intact. Links to images and
PDFs added by Compound are made relative to the exported note. Each referenced file is
included once. Your original files stay unchanged.

This export includes visible Markdown notes and the Compound attachments they reference.
It excludes private or hidden notes, unused media, remote content, templates, Trash and
history. The limits are 32 MB for the Markdown backup and 128 MB total before compression.
Copy your whole notes folder if you need other media or a complete backup. For the
**Restore notes** dialog, use **Download backup** to get a JSON file instead.

## Recover a change

Use **Undo** after an edit, move, task completion, capture or deletion. The last supported
change is also available in **Settings & tools** in the same browser profile. If a file has
changed since then, Compound blocks the overwrite. Use version history for older edits.
Browser drafts, reading history, saved searches and undo state stay on this device.

- Open a note and choose **Version history and trash**. Preview and restore a version, or
  move the note to Trash. Compound keeps up to 50 previous versions per path for edits
  made in the app. If a file changed elsewhere, copy your draft before reopening the note.
- Choose **Import & backup → Trash** to restore a deleted note. Rename conflicting files first.
  Trash stays on disk until restored or removed from the recovery folder.
- **Import & backup → Automatic backups** shows up to 14 daily copies. Compound takes one
  when you open a nonempty notebook for the day. Review the changes before restoring.
  Existing notes are skipped unless you explicitly allow replacement.

These local copies contain plain text. History and Trash can retain text you later remove
from a note. The browser project uses `.compound/`, the built-in desktop notebook uses
`Notebook/.compound/` and external folders use `Recovery/` under Compound's app data.
Daily backups cover visible Markdown within the 32 MB backup limit. Keep a separate full
folder backup for attachments, private notes, templates and device loss.
