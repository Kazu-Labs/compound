// Scriptable medium widget. The parameter is the origin of the user's Pocket site.
const origin = (args.widgetParameter || "").trim().replace(/\/$/, "")
const configured = /^https:\/\/[a-z0-9.-]+(?::[0-9]+)?$/i.test(origin)
const widget = new ListWidget()
const theme = (light, dark) => Color.dynamic(new Color(light), new Color(dark))
widget.backgroundColor = theme("#f8f7f3", "#201f1d")
widget.setPadding(16, 18, 16, 18)
const heading = widget.addText("Compound")
heading.font = Font.boldSystemFont(17)
heading.textColor = theme("#282521", "#faf9f6")
widget.addSpacer()
if (configured) {
  const row = widget.addStack()
  for (const [title, fragment] of [
    ["Write", "write"],
    ["Task", "task"],
    ["Search", "search"],
  ]) {
    if (fragment !== "write") row.addSpacer(8)
    const action = row.addStack()
    action.url = origin + "/#" + fragment
    action.cornerRadius = 12
    action.setPadding(12, 14, 12, 14)
    action.backgroundColor = theme("#f4e5db", "#432f25")
    const label = action.addText(title)
    label.textColor = theme("#843716", "#ffb992")
    label.font = Font.semiboldSystemFont(15)
  }
} else {
  widget.addText(
    "Edit this widget and enter your Pocket HTTPS address without a pairing code.",
  ).font = Font.systemFont(13)
}
Script.setWidget(widget)
if (!config.runsInWidget) await widget.presentMedium()
Script.complete()
