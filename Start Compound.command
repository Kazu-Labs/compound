#!/bin/sh
# Double-click on macOS, or use "Run as a Program" on Linux.
set -eu
cd "$(dirname "$0")"

fail() {
  echo "Compound couldn't start. $1" >&2
  if [ -t 0 ]; then printf 'Press Return to close. '; read -r _ || true; fi
  exit 1
}

case "$(uname -s)-$(uname -m)" in
  Darwin-arm64) platform=darwin-arm64 ;;
  Darwin-x86_64) platform=darwin-x64 ;;
  Linux-x86_64) platform=linux-x64 ;;
  Linux-aarch64|Linux-arm64) platform=linux-arm64 ;;
  *) fail "Use the manual installation instructions in README.md on this platform." ;;
esac

version=$(cat .node-version)
name="node-$version-$platform"
runtime=".compound/$name"
if [ ! -x "$runtime/bin/node" ]; then
  echo "Welcome to Compound. Installing Node.js $version in this folder…"
  mkdir -p .compound || fail "Move the unzipped folder to a writable location."
  tmp=$(mktemp -d .compound/install.XXXXXXXX)
  trap 'rm -rf "$tmp"' EXIT
  file="$name.tar.gz"
  expected=$(awk -v f="$file" '$2==f {print $1}' scripts/node-checksums.txt)
  [ -n "$expected" ] || fail "No checksum for $file."
  curl -fSL --proto '=https' --proto-redir '=https' --retry 2 "https://nodejs.org/dist/$version/$file" -o "$tmp/$file" || fail "Check your network and try again."
  if command -v sha256sum >/dev/null; then
    actual=$(sha256sum "$tmp/$file")
  else
    actual=$(shasum -a 256 "$tmp/$file")
  fi
  [ "${actual%% *}" = "$expected" ] || fail "The Node.js download failed verification."
  tar -xzf "$tmp/$file" -C "$tmp" && mv "$tmp/$name" "$runtime" || fail "Could not unpack Node.js."
  rm -rf "$tmp"
  trap - EXIT
fi

"$runtime/bin/node" scripts/start.mjs || fail "Check the messages above and try again."
