import { build } from "esbuild"
import { readFile } from "node:fs/promises"
import type { QuartzEmitterPluginInstance } from "../plugins/types"
import type { QuartzComponent } from "../components/types"
import { write } from "../plugins/emitters/helpers"
import type { FullSlug } from "../util/path"
// @ts-ignore Quartz bundles inline entries as browser scripts.
import client from "./client.inline"

const workspace: QuartzComponent = () => null
workspace.beforeDOMLoaded = `
let theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
try { theme = localStorage.getItem("compound.theme") || theme } catch {}
document.documentElement.setAttribute("saved-theme", theme)
`
workspace.afterDOMLoaded = client

export const compoundResources: QuartzEmitterPluginInstance = {
  name: "Compound",
  getQuartzComponents: () => [workspace],
  async *emit(ctx, content) {
    // Quartz strips dates from the search index. Mirror only listed Markdown pages.
    const dates = new Map()
    for (const [, { data }] of content) {
      if (!data.relativePath?.endsWith(".md") || data.unlisted || data.encrypted) continue
      dates.set(data.slug, data.frontmatter?.date ?? data.dates?.modified)
    }
    yield write({
      ctx,
      slug: "static/dates" as FullSlug,
      ext: ".json",
      content: JSON.stringify(Object.fromEntries(dates)),
    })
    if (!ctx.incremental) {
      // A single transferable file for browsers that support local HTML.
      const pocket = await readFile("quartz/static/pocket/index.html", "utf8")
      const mobile = (
        await build({
          entryPoints: ["quartz/static/pocket/mobile.js"],
          write: false,
          bundle: true,
          format: "iife",
          minify: true,
        })
      ).outputFiles[0].text
      const script = await readFile("quartz/static/pocket/pocket.js", "utf8")
      yield write({
        ctx,
        slug: "static/pocket/compound-pocket" as FullSlug,
        ext: ".html",
        content: pocket
          .replace(
            /<script type="module" src="mobile.js"><\/script>/,
            () => "<script>" + mobile.replaceAll("</script", "<\\/script") + "</script>",
          )
          .replace(/<link[^>]*>/g, "")
          .replace(/<script src="pocket.js"><\/script>/, () => "<script>" + script + "</script>"),
      })
      for (const [file, ext] of [
        ["files/inter-latin-wght-normal.woff2", ".woff2"],
        ["LICENSE", ".txt"],
      ] as const) {
        yield write({
          ctx,
          slug: "static/inter" as FullSlug,
          ext,
          content: await readFile("node_modules/@fontsource-variable/inter/" + file),
        })
      }
    }
  },
}
