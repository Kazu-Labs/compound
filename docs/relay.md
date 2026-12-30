# Sync desktop and phone

**Using v1.0.0-beta.2?** Follow [Private relay](#private-relay). The new Compound Sync
and cloud options require the current source build and matching Pocket files. No public
Compound Sync host is included. If you don't have a server, [transfer a file](development.md#capture-on-your-phone)
or ask a trusted host for a sync address.

## Pair your phone

1. Open **Settings & tools → Pair devices** on desktop. Choose **Compound Sync** or
   **Your cloud storage**. Check the server address. A preconfigured build fills it in.
   If your host requires a setup key, enter it under **Server requires a setup key?**.
2. Leave the selection empty to bring in phone captures only. To send desktop notes too,
   open **Choose notes and collections**. Selecting a collection includes **future notes**.
3. Choose **Turn on auto-sync**. Scan the QR code with your camera, check the address
   and tap **Pair this device**. All existing Pocket notes on that origin and new captures
   will sync. Only accept codes you created. An invitation lasts ten minutes and works once.
4. Open **Save recovery key** on desktop and store the full key in your password manager.
   Keep the same phone browser profile. On some phones an installed web app has separate
   storage. Check the installed copy before relying on it.
5. Try saving a thought in Pocket. Look for it in desktop **Inbox**. Mark a task complete
   on desktop and check it on the phone. No manual export is needed.

Use **Pair another device** for another phone. A new invitation cancels the previous one.
Under **Connected devices**, use the pairing time to identify a phone and choose **Revoke**.
Revocation blocks future reads and writes on the host. Existing copies and keys remain on
that device. **Disconnect** only forgets the connection here.

## What syncs

Changes sync after saves, when returning to the app, after reconnection and about every
15 seconds while visible. Finish an edit first. A phone browser may suspend timers when
backgrounded or locked. Devices can connect at different times. Check the last successful
sync before switching. **Pause** stops automatic checks on this device. **Sync now** still works.

| Item             | Behavior                                                                                                                                                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Notes and tasks  | Titles, Markdown, task completion, due dates, times and repeat schedules. OS notifications and permissions stay local.                                                                               |
| Organization     | New pairings include tags, stars and collection names. Search for a tag, collection or `starred` on Pocket. Use desktop **Move** to preserve pairing.                                                |
| Photos and voice | Pocket photos are inline. Choose **Save voice note** for a short recording, up to 1.5 MB. A separate download is local.                                                                              |
| Desktop files    | Opt in for linked Compound images, PDFs and voice clips when selecting notes, or use **Synced files → Share linked files**. Explicitly share later additions.                                        |
| Drafts           | Opt in separately on each device for unfinished text. Desktop shares new note drafts. Pocket shares capture text. Copy a draft to continue writing. Existing-note edits and draft photos stay local. |
| Appearance       | Opt in to use the desktop light or dark theme on Pocket. Other settings, credentials, history and AI configuration stay local.                                                                       |

The sync selection excludes private folders and hidden notes. Check text and links yourself
for sensitive information. Stop adding future notes under **Synced files**. Existing paired
files continue syncing. Removing notes locally leaves other copies intact. When two devices
edit the same note offline, choose **Keep both versions** and compare the copy marked
**Other version**. Sync is limited to 2,500 notes and 3 MB **total** including encoded files,
shared drafts and retained copies. Keep independent ZIP backups. Pocket's JSON export
includes Markdown and inline photos. Download separate attachments before clearing storage.

## Recovery

On a fresh desktop notebook, choose **Pair devices → Use a recovery key**, paste the
full key and verify the server address. The key restores access to the encrypted snapshot
and device controls. Use a fresh folder to avoid collisions with existing files. Recovered
notes have generated filenames. File paths, history and unsynced changes are local.
If the host loses the snapshot, the key alone cannot recover it. If you lose an owner
device, move to a new pairing with fresh keys. A recovery key grants the same access
as the original owner.

## Host Compound Sync

Use a dedicated trusted HTTPS origin and Node 22 or newer. Only the built-in Node
modules are required. Copy `scripts/relay.mjs`, `scripts/sync-service.mjs` and
`quartz/static/pocket/`, preserving their relative paths. Keep the desktop server,
notebook and backups off the public internet.

For a **local test** on the same computer, run this from the project root in Bash.

```bash
umask 077
export COMPOUND_SYNC_DIR="$HOME/.compound-sync"
node scripts/relay.mjs
```

Enter `http://127.0.0.1:8787` on desktop and use a separate browser profile for Pocket.
A phone cannot reach your computer's loopback address. For real devices, use HTTPS.

- Run a single process per storage directory. Keep the directory on private persistent
  disk and back it up. The host stores an access record per notebook, including hashed
  tokens, device IDs and pairing times. The default snapshot store is the same directory.
- The default allows anyone who can reach the host to register a new notebook up to
  `COMPOUND_BOOK_LIMIT` (default 100). Each notebook allows 16 phones. For a private
  deployment, set `COMPOUND_REGISTRATION_TOKEN` to a random 32–128 character URL-safe
  secret in your service manager **before** exposing the host. Give that setup key to
  authorized desktop users. Use network access controls and rate limits, especially on
  registration. No email address or account is required.
- Choose a loopback port with `PORT`. Proxy a dedicated HTTPS origin to the service.
  Allow 3 MB requests, OPTIONS, GET, POST and PUT and preserve Authorization, ETag,
  If-Match, If-None-Match and X-Compound-* headers. Disable caching and request logging
  of credentials and bodies. A minimal Caddy site looks like this.

```caddyfile
sync.example.org {
    reverse_proxy 127.0.0.1:8787
}
```

Set `COMPOUND_SYNC_URL=https://sync.example.org` when starting the desktop runtime or
building an installer to prefill that trusted origin. Only the public address belongs in
the build. Never bundle a token, password or encryption key.

### Use your cloud storage

Choose **one** backend on the host in addition to `COMPOUND_SYNC_DIR`. Set these values
in the host's service environment and restart. Start with a new pairing or migrate the
snapshot first. The phone and desktop still connect to the same HTTPS host.

- **Google Drive, Dropbox, OneDrive or iCloud Drive** where available. Create an empty
  folder in the provider's desktop sync app and make it available offline. Set
  `COMPOUND_CLOUD_FOLDER` to its absolute local path. Run the host on that machine.
  It writes encrypted snapshots there. The provider's client handles sign-in and upload.
  Keep access records outside that folder. Use a single writer. Never edit the snapshots
  or start another host against a mirrored copy.
- **WebDAV**. Set `COMPOUND_WEBDAV_URL` to an existing HTTPS folder ending in `/`,
  `COMPOUND_WEBDAV_USER` to the account and `COMPOUND_WEBDAV_PASSWORD` to an app password.
  Use a dedicated folder and a server supporting strong ETags and conditional PUT.
  Redirects are rejected. Never enter provider credentials on the pairing screen.

### Private relay

Existing single-notebook relays still work. Use a separate service with
`COMPOUND_SYNC_DIR` unset. Generate a secret once and store it in a password manager.

```sh
node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64url"))'
```

```bash
umask 077
mkdir -p "$HOME/.compound-relay"
read -rs -p "Relay token " COMPOUND_RELAY_TOKEN
export COMPOUND_RELAY_TOKEN
export COMPOUND_RELAY_FILE="$HOME/.compound-relay/notes.json"
node scripts/relay.mjs
```

Use the same HTTPS proxy setup. Choose **Private relay** on desktop (the default
in beta.2). Enter the origin and token, choose notes and select **Connect relay**.
For an existing snapshot, supply its original pairing key. Save that key and scan the
reusable QR code. All devices share one token. To revoke access, rotate the token
and start a fresh snapshot with a new key. Upgrade all clients before sharing attachments,
preferences or drafts. Earlier clients only support the original note format.

## Privacy and limits

Clients use Web Crypto AES-GCM with a generated 256-bit key and fresh random nonce
for each snapshot. The QR link includes secrets in its fragment. Protect screenshots,
browser history, local storage and recovery keys like passwords. The server receives
ciphertext and sees timing, addresses, sizes and access metadata. It also serves Pocket's
code. A malicious host could change that code, roll back snapshots or delete them.
This software has not had an independent security review.
