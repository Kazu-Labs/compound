// Produce a single portable page. Only bundled samples are visible to the demo.
import { build } from "esbuild"
import { readFile, writeFile, mkdir } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import { resolve } from "node:path"

const root = fileURLToPath(new URL(".", import.meta.url))
const output = resolve(process.argv[2] || "demo/dist/index.html")
const bundle = await build({
  absWorkingDir: root,
  entryPoints: ["notebook.tsx"],
  bundle: true,
  write: false,
  jsx: "automatic",
  jsxImportSource: "preact",
  minify: true,
  target: "es2020",
})
const read = (file) => readFile(resolve(root, file), "utf8")
const asset = async (name, type) =>
  "data:" +
  type +
  ";base64," +
  (
    await readFile(
      resolve(root, name.startsWith("newsreader-") ? "../quartz/static" : "assets", name),
    )
  ).toString("base64")
let css = await read("demo.css")
for (const [, name] of css.matchAll(/url\(([-.\w]+)\)/g)) {
  css = css.replaceAll("url(" + name + ")", "url(" + (await asset(name, "font/woff2")) + ")")
}
const logo = await asset("compound.svg", "image/svg+xml")
const licenses = await Promise.all(
  [
    "../quartz/static/newsreader-LICENSE.txt",
    "assets/inter-LICENSE.txt",
    "../node_modules/preact/LICENSE",
    "../node_modules/lucide-preact/LICENSE",
    "../LICENSE.txt",
  ].map(read),
)
await mkdir(resolve(output, ".."), { recursive: true })
await writeFile(
  output,
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Compound — Interactive notebook demo</title>
<link rel="icon" href="${logo}"><style>${css}</style></head>
<body><div id="demo"></div><noscript>Enable JavaScript to explore the sample notebook.</noscript>
<script>${bundle.outputFiles[0].text.replaceAll(/<\/script/gi, "<\\/script")}</script>
<!-- ${licenses.join("\n").replaceAll("--", "—")} -->
</body></html>`,
)
