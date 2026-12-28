# Sync with Compound Pocket

The 1.0 beta can sync selected notes through a server you control. For a simpler first try,
[use Pocket offline and transfer a file](development.md#capture-on-your-phone). Pairing is optional.

## What moves

Choose desktop notes to share. Pocket receives their titles and Markdown bodies. The phone
sends all its saved notes, including older captures and new photos. New notes arrive in
**Inbox**. Editing a paired note updates the original on the other device. Everything works
offline between connections.

- Sync runs when an app opens, on reconnection and about every 45 seconds while the app
  is running. Mobile systems can suspend background tabs. Use **Sync now** before switching
  devices. The desktop may defer checks while you type.
- Local deletion leaves the other copies intact. External renames can break the association.
  Use Compound’s **Move** command to move a paired file.
- Desktop attachments, tags, reminder preferences and history stay local. Markdown contains
  file references and may include sensitive text or URLs. Pocket photos are compressed and
  embedded in the note. Voice recordings are separate downloads.
- Use a separate relay for each notebook. Allow up to 2,500 notes and 3 MB for the complete
  encrypted snapshot including photos. Start with a few small notes. Keep independent backups.

## Run a relay

Use a trusted host with Node 22 or newer. The relay uses only built-in Node modules. Copy
`scripts/relay.mjs` and `quartz/static/pocket/` to the host, preserving both paths. Keep all
notebook files, backups and the desktop server off the public internet.

From the project root, generate a secret once. Save it in a password manager.

```sh
node -e 'console.log(require("node:crypto").randomBytes(32).toString("base64url"))'
```

Supply the token to your service manager as `COMPOUND_RELAY_TOKEN`. For a local test in Bash,
the following prompts for the token without saving it in shell history.

```bash
umask 077
mkdir -p "$HOME/.compound-relay"
read -rs -p "Relay token " COMPOUND_RELAY_TOKEN
export COMPOUND_RELAY_TOKEN
export COMPOUND_RELAY_FILE="$HOME/.compound-relay/notes.json"
node scripts/relay.mjs
```

The service listens on `127.0.0.1:8787` by default. Choose another port with `PORT`.
For a phone, use a dedicated HTTPS origin you own. Proxy that origin to the loopback
service and allow requests up to 3 MB. For example, a Caddy site can use this configuration.

```caddyfile
pocket.example.org {
    reverse_proxy 127.0.0.1:8787
}
```

Keep the snapshot outside the web root. Run one process per snapshot. Forward the
Authorization, ETag and If-Match headers. Avoid logging authorization headers or request
bodies. The HTTP loopback address only works on the machine running the server.

## Pair a device

1. In the desktop or local browser beta, choose **Settings & tools → Pair devices**.
2. Enter your HTTPS origin and token. Use **Already have a pairing key?** only for an
   existing relay. Select a few notes and choose **Connect relay**.
3. Save the pairing key securely. Scan the QR code with the phone camera and check the
   address. Only accept a pairing code you created. The phone must be able to reach that
   same HTTPS origin.
4. Confirm **Pair this device**. Check that you can find a selected note. Make a small
   change, sync both devices and verify the change. Use the same browser profile each time.
   Some platforms isolate installed web apps from their browser. Verify the installed copy
   separately before relying on it.
5. If both devices edit the same note offline, sync pauses. **Keep both versions** saves
   both bodies with one labeled **Other version**. Review and combine them manually.

## Privacy and recovery

The clients use Web Crypto AES-GCM with a generated 256-bit key and fresh random nonce
for each snapshot. The relay stores ciphertext and a revision. The token controls access.
The QR link includes the token and key in its fragment. Treat screenshots, the URL and
browser history like passwords. Browser storage contains the pairing secrets and local notes
in plain text. Use trusted devices and protect them with a screen lock.

The relay also serves Pocket's code. Anyone who controls that host could change the app
to read notes or keys. The relay can see timing, network information and snapshot sizes.
This beta has not had an independent security review. It cannot prevent a server operator
from deleting data or returning an older snapshot.

**Disconnect** forgets the pairing on that device. To revoke access, rotate the server token,
start a fresh snapshot, pair only the devices you trust and review their local copies before
sharing again. If the key is lost, export your local copies before creating a new relay.
