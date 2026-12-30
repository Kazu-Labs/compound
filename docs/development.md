# Try Compound 1.0 beta 2

[Download the beta](../README.md#download-compound) for macOS, Windows, Linux or a local browser.
This guide covers **v1.0.0-beta.2**. The stable v0.5.0 installers have an earlier interface.

To run from source, use the [pinned Node version](../.node-version) and run `npm ci`, then
`npm run dev` from a clean checkout. Open the local address printed in the terminal.
For a desktop build, follow the [desktop instructions](desktop.md#build-on-your-target-system).

[Watch the beta walkthrough](preview/compound-beta.mp4?raw=true) · [Light](preview/home.png) · [Dark](preview/dark.png)

On first launch, select **Start writing**, **Import notes** or **Explore examples**.
The three example notes let you follow links without adding files to your notebook.
Home, Inbox, Tasks, Notes and Search are in the sidebar. Open **Settings & tools**
for backups, the optional assistant and more.

Moving from an older version? Back up the original folder. Choose **Restore a backup**
on the welcome screen to preview a Compound JSON or ZIP backup before importing it.
On a desktop upgrade with the same notebook, check the notes folder under **Storage & backup**
before restoring anything.

Choose **Settings & tools → Personalize Compound** to show or hide the agenda, recent work,
older ideas and a seven-day note count. The same panel controls writing suggestions.

## Get a thought out of your head

Type directly on Home or press **C** from anywhere outside an editor. Paste a paragraph, URL, screenshot or PDF. Press
**Ctrl+Enter** or **⌘+Enter** to save a new Markdown file in **Inbox**. The first line supplies
a title. You can file it later with **Move to…**. Each capture has a stable filename so you can
change the title without breaking wiki links.

- Choose **Task** and press Enter to make a task due today. You can also paste a Markdown
  checkbox such as `- [ ] Send the outline`. Switch Task off to attach files.
- In the desktop app press **Ctrl+Shift+Space** or **⌘+Shift+Space** from another application.
  This shortcut now saves to Inbox. **Today** still appends to the daily log.
- Try the [optional browser clipper](../clipper/README.md) for a selection, article text or page link.
- On Home, **Continue writing** reopens the last note or project. An unfinished edit opens in the editor.
  Open [Drafts](#resume-a-draft) for other unfinished notes.

The capture box offers actions as you type. For example, try `Meeting with Sam` to insert an
agenda or `What helped my writing?` to search the notebook from Home. Pasting a URL saves the
link. Use the web clipper on the page to include readable article text.

## Voice notes

Choose the microphone on Home or in Quick capture. Allow microphone access, record for up
to two minutes and choose **Stop recording**. Review the audio. **Save audio** downloads
a WAV file. Keep that file before closing or saving the capture if you want the recording.

**Transcribe locally** requires a separate whisper.cpp installation and a local speech model.
For example, start `whisper-server --host 127.0.0.1 --port 8178 -m /path/to/ggml-base.en.bin`.
Only the transcription button sends the recording to that local service. Review the returned
text, edit the first line to change the title, or choose **Make task** for a spoken reminder.

## Clear the Inbox

Choose **Inbox → Review inbox**. Each card shows one capture. Choose its new collection
or **Skip for now** to keep it in the Inbox. Use **Undo move** to put the last filed note
back. The queue covers notes directly in `inbox/`. New captures wait until your next review.

Moved notes keep their filenames, stars, reading activity and drafts in this browser.
Use **Open full note** when you need to read or edit the original. If the file changes in
another app during review, choose **Reload capture** to check it again before moving.

## Start with one note

1. Choose **Settings & tools → Help & shortcuts → Take a tour**. Practice searching for a
   note and making a link. The practice notes stay separate from your notebook.
2. Choose **New note** and start with Meeting, Journal, Research or Project. Or just type.
   The editor shows formatting as you go. Move the cursor to a line to edit its markup.
   Use the code button to switch to raw Markdown. Choose **Focus writing** to expand the editor
   and hide the toolbar. Press Esc once to return to the regular editor.
3. Type `[[` and select a note, or click a suggested title below the editor. Hover over a
   link in the saved note or focus it with the keyboard to preview its destination.
4. Save your new note with **Ctrl+Enter** or **⌘+Enter**. Until you do, the draft stays
   in this browser profile. Edits to existing notes save after a short pause.
   Wait for **Saved automatically** or use **Save changes** before closing.

Drop, paste or attach PNG, JPEG, GIF, WebP and PDF files up to 12 MB each. Compound copies
them into `attachments/` immediately. Discarding a draft leaves its attachments there.

## Resume a draft

**New note** always starts with a blank page. Write a title or a few lines, close the editor
and start another note. Open **Drafts** on Home or in **Settings & tools** to return to
either one. You can also press **Ctrl+K** or **⌘+K** and type `>drafts`.

- The [draft list](preview/drafts.png) shows new notes and unfinished edits for this notebook.
  With five or more drafts, search by title or text. Select a draft to resume it.
- If a saved note changed in another window or editor, choose **View saved version** to
  [compare both versions](preview/recovery.png). Choose **Save as a new note**, check the
  title and select **Save copy**. The original stays unchanged. When the original is
  unavailable, open the draft as a copy.
- **Download draft** saves the title, tags and text as Markdown, even before you finish
  the title. Linked files stay in the notebook. **Discard draft** removes only the local
  draft after confirmation.

Drafts use plain text in this browser profile on this device. Save important work as notes
before changing profiles or clearing browser data. If storage is full, leave the editor open
until you have saved the note or downloaded the draft. Home and the desktop **Quick capture**
window share a separate input. Return to that box for an unfinished capture.

## Find a thought again

Search locally in English with phrases such as `ideas I had last week about marketing`,
`notes from yesterday` or `show me notes from last month about writing`. You can also use
`past 14 days #research`. Dates use your local calendar and weeks start on Monday. The filter
shows the dates it understood. Quoting a search keeps date words literal. This search uses
keywords and date rules and never sends a query to a model.

Search shows literal matches first. It also catches simple typos in longer words and recognizes
a few related terms such as `diary` and `journal`. Wrap the entire query in double quotes for
an exact phrase. Tags and folder filters stay exact.

As you write, expand an older note to preview its text, choose its title under **Link to**
or dismiss the suggestion. Compound can suggest a collection for a new note or tags based on
hashtags and related notes. Select a suggestion to apply it. These suggestions run locally.

- Press **Ctrl+K** or **⌘+K** to search notes and actions. Type `>` to see just actions.
  Use the arrow keys and Enter to choose one.
- In **Smart collections**, choose **+ Save a search**. Name it “Writing projects” and
  try `in:projects #writing`. The list updates as notes change. Saved searches stay on this device.
- Open a note and choose **Settings & tools → Related notes** to review unlinked mentions of its title.
  Confirm **Link mention** to turn the first matching plain text in another note into a link.
- Open **Weekly digest** on Home to see the last seven days of dated notes, frequently used
  tags, excerpts and up to 20 unfinished tasks. Save your takeaway to today's note.

### Optional local meaning search

Run Ollama with the `nomic-embed-text` model installed. For example, use `ollama pull nomic-embed-text`
before going offline. Enable **Search and suggest by meaning** in **Personalize Compound**.
After you pause in the command palette or editor, Compound sends excerpts from up to 2,000
visible notes and your query or draft excerpt to the local embedding service. Keyword search
continues to work without it. Expand a resurfaced idea to see the reason and choose **Helpful**
or **Stop suggesting this note**. Reset feedback in the same preferences panel.

## Plan your day

Home shows the first three overdue or due tasks and undated items from today's note, with
the oldest deadlines first. Choose a task title to open the source or its checkbox to complete it.
Select **Today** to add a journal entry.

Press **T** or open **Tasks** in the sidebar. Type one task and press Enter or select the up arrow.
Compound adds a Markdown checkbox to today’s note. To save a task directly in a project, open
the project note and choose **Project workspace**.

- Choose the calendar next to a task for **Today**, **Tomorrow** or a specific date. Select
  the date again to change it or choose **Clear**. Dates are optional.
- Overdue tasks come first, followed by today, upcoming dates and tasks without a date.
  When the list has more than five tasks, filter by task text, note title or an ISO date.
- Check a task to complete it in the original note. Select the note title for context.
  **Undo task** reverses the last addition, date change or completion. If the note changed
  elsewhere, choose **Reload tasks** and review it before trying again.

You can also type `- [ ] Send the draft 📅 2027-01-15` in any visible note. Compound reads
the date at the end of the line. Type `Call Sam tomorrow at 3pm` or `Review progress every week at 9am`
and check the proposed schedule. On Home, choose **Make task** before saving.

- Open the calendar to set a time or choose daily, weekly or monthly repetition. A task such as
  `- [ ] Review 🔁 weekly ⏰ 09:00 📅 2027-01-15` creates the next occurrence when completed
  in Compound. The next date follows the previous deadline. A short month clamps to its last day.
- Choose **Enable reminders** in Tasks to allow system notifications for timed tasks. Keep the
  notebook open. Sleeping devices and background tabs can delay alerts. A date without a time
  only appears in the agenda. **Snooze 15 min** reschedules the task from now.
- **Export calendar** downloads dated tasks matching the current filter as an ICS file with
  local times. Import it into your calendar. This is a snapshot. Changes in the calendar stay there.

## Work across notes

- **Project workspace** appears on a note in Projects. Link notes with `[[` or give them a
  common tag to group them. Write “Decision” before an agreement to include it in the decisions list.
- **Settings & tools → Combine notes** turns 2–10 notes into a summary, article, plan, project brief,
  meeting agenda, study guide, flashcards, research outline, action list or email with source links. It extracts sentences and groups themes locally. Review the
  wording and check the sources, then save a new note. The originals stay unchanged.
- **Settings & tools → Knowledge review** shows highlights from the past 30 days, notes
  opened on multiple days and older notes with no recent visits. Visit counts stay in
  this browser profile.

## Share a copy

Choose **Settings & tools → Share a copy**. Select individual notes or start from a project
and select its related notes. Review the selection and the exported text.

- **Preview HTML / PDF** creates a self-contained reading copy with titles and text. Markdown
  is shown literally. File references may appear, but local attachments are excluded.
  Use **Save HTML** or **Print / PDF** and select a PDF printer.
- **Preview ZIP with files** includes the original Markdown metadata and linked Compound
  attachments. Inspect the file list before saving. The exported copy can be edited by its
  recipient. No public link is created.

## Ask a question

Choose **Settings & tools → Ask notebook**, enter a question and select **Find answers**. Compound searches the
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
  Third-party ZIPs are limited to 32 MB compressed, 24 MB of Markdown, 2,500 files and 4 MB per note.
  For these imports, copy attachments separately and check their links.

Keep filenames unique across folders. Only open trusted notebooks. Markdown can contain HTML
and references to remote media. Try a copy of a large or complex notebook first.

## Check your backups

Choose **Settings & tools → Storage & backup** for the active folder, last local copy and
**Back up now**. Compound keeps the latest 14 snapshots of visible Markdown. A manual backup
counts toward that limit. For attachments, export a ZIP or copy the whole folder to another drive.
If you chose a folder managed by a sync service, check that service for upload progress or conflicts.
The backup date only describes copies on this device.

## Capture on your phone

[See Compound Pocket](preview/pocket.png). Pocket saves thoughts, links and tasks in your phone
browser. Your computer can be off. Search, edit, complete checkboxes or attach a compressed photo.
**Dictate** uses on-device recognition where supported. **Record voice** provides a separate
audio download. In the source build, **Save voice note** also syncs short recordings. Export by file below, or [set up encrypted sync](relay.md) on a trusted host.
See [phone widgets and app shortcuts](../widgets/README.md) for quick access.

1. Open **Settings & tools → Storage & backup → Download phone companion**. Move the HTML
   file to your phone. Open it in a browser that runs local HTML and permits storage. If your
   phone only previews files, use the hosted option below.
2. Type an idea or paste a link. Check **Task** if it is due today. Choose **Save here**.
   Reopen the same file in the same browser. Export before clearing browser data or moving the file.
3. **Export** downloads all saved captures in a JSON file. **Share** can send the same file
   privately on supported devices. Keep it safe because it contains plain text.
4. On the computer, choose **Settings & tools → Import & backup → Restore notes → Choose backup**.
   Review the list and restore. Open **Inbox** to find the new files. Previously imported filenames
   are skipped. Remove entries on the phone only after confirming the transfer.

Pocket keeps unfinished captures, including the Task choice and selected photo, in local
browser storage when available. Reopen Pocket to resume the latest draft. A shared link
opens separately. Select **Resume** below the capture box to switch back. Use **Save here**
to include a capture in export or sync. In the current source build you can also opt in to
sharing unfinished text under **Sync settings**. Finish edits and save recordings before leaving.

**Hosted option for iPhone or Android**. Serve the static app files in
[`quartz/static/pocket/`](../quartz/static/pocket/) together on a trusted HTTPS origin.
Keep the notebook and its local server private. Open the address once online, choose
**Add to Home Screen** and check that Pocket reopens offline before relying on it.
Browser storage belongs to the site and device. Private browsing can discard it.

## Take your files with you

Choose **Settings & tools → Import & backup → Export Markdown ZIP**. Unzip it and open
the folder in your Markdown editor. Collection paths stay intact. Links to images and
PDFs added by Compound are made relative to the exported note. Each referenced file is
included once. Your original files stay unchanged.

This export includes visible Markdown notes and the Compound attachments they reference.
It excludes private or hidden notes, unused media, remote content, templates, Trash and
history. The limits are 32 MB for the Markdown backup and 128 MB total before compression.
Copy your whole notes folder if you need other media or a complete backup.

### Open the ZIP in another copy of Compound

1. On the new device, open **Settings & tools → Import & backup → Restore notes → Choose backup**.
   Select the ZIP without extracting it. **Import Markdown → Import ZIP** also recognizes
   new Compound exports. For older renamed ZIPs use **Restore notes**.
2. Review the note paths, attachments and skipped files. Choose **Restore** to add the notes
   in their original folders. **Choose again** cancels the preview without writing files.
3. Open a restored note to check its links. Keep the original notebook until you have checked the copy.

ZIP restore adds missing notes and the linked Compound attachments those notes need.
It skips existing note names, reuses identical media at the same path and stops if an
attachment conflicts. If you need both versions, restore into an empty notebook.
To replace changed notes, use a JSON backup from **Download backup** instead.

## Recover a change

Use **Undo** after an edit, move, task completion, capture or deletion. The last supported
change is also available in **Settings & tools** in the same browser profile. If a file has
changed since then, Compound blocks the overwrite. Use version history for older edits.
Browser drafts, reading history, saved searches and undo state stay on this device.

- Open a note and choose **Version history and trash**. Preview and restore a version, or
  move the note to Trash. Compound keeps up to 50 previous versions per path for edits
  made in the app. If a file changed elsewhere, [compare and keep both versions](#resume-a-draft).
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
