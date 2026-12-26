import type { PageFrame } from "../components/frames/types"
import { pathToRoot } from "../util/path"

export const CompoundFrame: PageFrame = {
  name: "compound",
  render({ componentData, beforeBody, pageBody: Content, afterBody, right }) {
    const { cfg, fileData, ctx } = componentData
    const home = fileData.slug === "index"
    return (
      <>
        <div
          id="workspace"
          data-root={pathToRoot(fileData.slug!)}
          data-title={cfg.pageTitle}
          data-capture={ctx.argv.serve && ctx.argv.capture ? "true" : "false"}
        ></div>
        <main class="center reader" data-fallback={home ? "true" : undefined}>
          {beforeBody.map((Component) => (
            <Component {...componentData} />
          ))}
          {!home && <div id="note-meta" />}
          <Content {...componentData} />
          {afterBody.map((Component) => (
            <Component {...componentData} />
          ))}
        </main>
        {!home && <div id="note-panel" />}
        {right.map((Component) => (
          <Component {...componentData} />
        ))}
      </>
    )
  },
}
