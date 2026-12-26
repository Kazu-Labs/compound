const test = require("node:test")
const assert = require("node:assert/strict")
const { mkdir, mkdtemp, rm, readdir, realpath } = require("node:fs/promises")
const { join } = require("node:path")
const { tmpdir } = require("node:os")
const { chooseFolder, selectedFolder } = require("./folders.cjs")
const { signingConfig, verify } = require("./sign.cjs")

test("switch folders without writing setup files into an existing notebook", async (t) => {
  const base = await mkdtemp(join(tmpdir(), "compound-"))
  t.after(() => rm(base, { recursive: true, force: true }))
  const profile = join(base, "profile"),
    external = join(base, "My Cloud Notes")
  await mkdir(profile)
  await mkdir(external)
  assert.equal(await selectedFolder(profile), null)
  await chooseFolder(profile, external)
  assert.equal(await selectedFolder(profile), await realpath(external))
  assert.deepEqual(await readdir(external), [])
  await assert.rejects(chooseFolder(profile, profile), /dedicated/)
  await assert.rejects(chooseFolder(profile, base), /dedicated/)
  await rm(external, { recursive: true })
  await assert.rejects(selectedFolder(profile), { code: "ENOENT" })
  await chooseFolder(profile, null)
  assert.equal(await selectedFolder(profile), null)
})
test("signed builds require signing identities, notarization and native verification", () => {
  const windows = { WIN_CSC_LINK: "test", WIN_CSC_KEY_PASSWORD: "test" }
  assert.throws(() => signingConfig("win32", {}), /CSC_LINK/)
  assert.throws(() => signingConfig("darwin", windows), /APPLE_TEAM_ID/)
  assert.throws(() => signingConfig("linux", windows), /host/)
  assert.equal(signingConfig("win32", windows).forceCodeSigning, true)
  assert.equal(
    signingConfig("darwin", {
      CSC_LINK: "x",
      CSC_KEY_PASSWORD: "x",
      APPLE_ID: "x",
      APPLE_APP_SPECIFIC_PASSWORD: "x",
      APPLE_TEAM_ID: "x",
    }).mac.notarize,
    true,
  )
  const calls = []
  verify("darwin", ["Compound.app", "installer.dmg"], (cmd) => calls.push(cmd))
  assert.deepEqual(calls, ["codesign", "xcrun", "codesign", "hdiutil"])
  assert.throws(
    () =>
      verify("win32", ["Compound.exe", "installer.exe"], () => {
        throw Error("Invalid signature")
      }),
    /Invalid signature/,
  )
})
