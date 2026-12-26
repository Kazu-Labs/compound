import { useLayoutEffect, useRef } from "preact/hooks"
import { EditorView, keymap, Decoration, ViewPlugin, type ViewUpdate } from "@codemirror/view"
import { type Range, Compartment } from "@codemirror/state"
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands"
import { syntaxTree } from "@codemirror/language"
import { markdown } from "@codemirror/lang-markdown"

// Decorations only change presentation. The document, clipboard and undo
// history always contain the original Markdown, including unknown syntax.
function decorate(view: EditorView) {
  const { state } = view
  const active = state.doc.lineAt(state.selection.main.head)
  const styles: Range<Decoration>[] = []
  for (const { from, to } of view.visibleRanges)
    syntaxTree(state).iterate({
      from,
      to,
      enter(node) {
        const { from: start, to: end, name } = node
        if (start === end) return
        const cls = name.startsWith("ATXHeading")
          ? "heading"
          : (
              {
                StrongEmphasis: "strong",
                Emphasis: "em",
                Blockquote: "quote",
                InlineCode: "code",
                Link: "link",
                Strikethrough: "strike",
              } as Record<string, string>
            )[name]
        if (cls) styles.push(Decoration.mark({ class: "md-" + cls }).range(start, end))
        if (
          ["HeaderMark", "EmphasisMark", "QuoteMark", "CodeMark", "StrikethroughMark"].includes(
            name,
          )
        ) {
          const typing = start >= active.from && start <= active.to
          styles.push(
            (typing ? Decoration.mark({ class: "md-syntax" }) : Decoration.replace({})).range(
              start,
              end,
            ),
          )
        }
      },
    })
  // Show just the label on inactive lines. Keep the full target editable at the caret.
  for (const { from, to } of view.visibleRanges) {
    for (const match of state
      .sliceDoc(from, to)
      .matchAll(/\[\[([^\]\n|]+)(?:\|([^\]\n]+))?\]\]/g)) {
      const start = from + match.index
      const end = start + match[0].length
      if (start >= active.from && start <= active.to) continue
      if (/Code/.test(syntaxTree(state).resolveInner(start, 1).name)) continue
      const labelStart = start + 2 + (match[2] ? match[1].length + 1 : 0)
      styles.push(
        Decoration.replace({}).range(start, labelStart),
        Decoration.mark({ class: "md-link" }).range(labelStart, end - 2),
        Decoration.replace({}).range(end - 2, end),
      )
    }
  }
  return Decoration.set(styles, true)
}
const live = ViewPlugin.fromClass(
  class {
    decorations
    constructor(view: EditorView) {
      this.decorations = decorate(view)
    }
    update(u: ViewUpdate) {
      if (
        u.docChanged ||
        u.selectionSet ||
        u.viewportChanged ||
        syntaxTree(u.startState) !== syntaxTree(u.state)
      )
        this.decorations = decorate(u.view)
    }
  },
  { decorations: (v) => v.decorations },
)

type Props = {
  editor: { current: EditorView | null }
  text: string
  raw: boolean
  change: (text: string, caret: number) => void
  keydown: (e: KeyboardEvent) => boolean
  blur: () => void
  attach: (files: File[]) => void
}
export function Editor(props: Props) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  latest.current = props
  const mode = useRef(new Compartment()).current
  useLayoutEffect(() => {
    const view = new EditorView({
      parent: host.current!,
      doc: props.text,
      extensions: [
        markdown(),
        history(),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({
          "aria-label": "Note",
          spellcheck: "true",
          "aria-multiline": "true",
        }),
        EditorView.domEventHandlers({
          keydown: (e) => latest.current.keydown(e),
          blur: () => latest.current.blur(),
          drop: (e) => {
            if (e.dataTransfer?.files.length) {
              e.preventDefault()
              latest.current.attach(Array.from(e.dataTransfer.files))
              return true
            }
            return false
          },
          paste: (e) => {
            if (e.clipboardData?.files.length) {
              e.preventDefault()
              latest.current.attach(Array.from(e.clipboardData.files))
              return true
            }
            return false
          },
        }),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        mode.of(props.raw ? [] : live),
        EditorView.updateListener.of((u) => {
          if (u.docChanged || u.selectionSet)
            latest.current.change(u.state.doc.toString(), u.state.selection.main.head)
        }),
      ],
    })
    props.editor.current = view
    return () => {
      view.destroy()
      props.editor.current = null
    }
  }, [])
  useLayoutEffect(() => {
    props.editor.current?.dispatch({ effects: mode.reconfigure(props.raw ? [] : live) })
  }, [props.raw])
  useLayoutEffect(() => {
    const view = props.editor.current
    if (view && props.text !== view.state.doc.toString())
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: props.text } })
  }, [props.text])
  return <div class={props.raw ? "editor raw" : "editor"} ref={host} />
}
