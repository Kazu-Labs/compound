# Quick access to Compound Pocket

Pocket offers **Write**, **Task** and **Search** shortcuts from its installed web app on
supported launchers. Install from a trusted HTTPS address. You can also bookmark `/#write`,
`/#task` or `/#search` at the root of your Pocket site.

The optional widgets below open those same addresses. They never need your notebook files,
relay token or encryption key. Use only the HTTPS origin, for example `https://pocket.example.org`.
Never paste a QR pairing link. Use the browser profile that holds your Pocket notes.

## Android

Open `android/` in Android Studio with SDK 35, JDK 17 and Gradle 8.9. Run the app module
with the launch option set to **Nothing** or use `gradle :app:installDebug` from the Android
project directory with a test phone connected. Add **Compound Pocket** from the launcher’s
widget picker and enter the address. This is a widget-only package for Android 8 and later.

## iOS

Install Scriptable, create a script from [Compound.js](ios/Compound.js) and add a medium
Scriptable widget. Select that script in **Edit Widget** and set the parameter to your Pocket
address. Tap the action you want to open in your browser.

These are development integrations. Test them on the intended phone and verify that
the correct browser storage opens before using real notes.
