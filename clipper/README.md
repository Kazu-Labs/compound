# Compound Web Clipper

Save selected text, a page link or up to 60,000 characters of article text to a local
Compound development build. The clipper works in Chrome and Edge on desktop.

1. Start Compound. In the browser version, note the port from the terminal. For example,
   the port in `http://127.0.0.1:8080` is `8080`. The desktop app normally uses `18764`.
2. Open `chrome://extensions` or `edge://extensions`. Turn on **Developer mode**, choose
   **Load unpacked** and select the `clipper` folder containing `manifest.json`. If you
   downloaded the clipper ZIP, extract it first.
3. Visit a web page. Optionally select text, then choose **Compound Web Clipper** in
   Extensions. Confirm the port belongs to your running Compound app before continuing.
4. Choose what to keep and select **Review in Compound**. Check the draft in the new tab
   and select **Save to Inbox**. The note includes a link back to the original page.

This preview uses the browser’s active tab and scripting permissions when you invoke it.
It reads visible text from the selection, article, main section or page body. Images,
layout and embedded media are skipped. Check for unrelated or sensitive text before saving.

The clipper passes the text, page title and URL in a local URL fragment. Compound removes
the fragment when the page loads. Avoid sensitive pages and URLs containing private tokens.
If Compound is closed, an old version is running or the port is wrong, the address may
remain in browser history. Close that tab, start the development version and try again.
