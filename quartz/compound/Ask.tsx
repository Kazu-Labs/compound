import { useState } from "preact/hooks"
import type { Note } from "./library"
import { passages } from "./insights"
import { request } from "./vault"

const models = {
  Ollama: "llama3.2",
  "LM Studio": "local-model",
  OpenAI: "gpt-4.1-mini",
  Anthropic: "claude-sonnet-4-5",
  Gemini: "gemini-2.5-flash",
}
export function Ask({
  notes,
  url,
  writable,
  initial = "",
}: {
  initial?: string
  notes: Note[]
  url: string
  writable: boolean
}) {
  const [question, type] = useState(initial)
  const [term, find] = useState(initial)
  const [provider, choose] = useState<keyof typeof models>("Ollama")
  const [model, setModel] = useState(models.Ollama)
  const [key, token] = useState("")
  const [answer, show] = useState("")
  const [busy, wait] = useState(false)
  const [message, warn] = useState("")
  const sources = passages(notes, term)
  const cloud = !["Ollama", "LM Studio"].includes(provider)
  async function send() {
    wait(true)
    warn("")
    show("")
    try {
      const result = await request<{ text: string }>("ask", {
        provider,
        model,
        key,
        question: term,
        quotes: sources.map((s) => s.quote),
      })
      show(result.text)
    } catch (e) {
      warn((e as Error).message)
    } finally {
      wait(false)
      token("")
    }
  }
  return (
    <section class="ask">
      <h2 id="dialog-title">Ask your notebook</h2>
      <p>Find answers in your notes first. Search stays on this device.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          find(question.trim())
          show("")
          warn("")
        }}
      >
        <label>
          Your question
          <input
            required
            maxLength={1000}
            value={question}
            placeholder="What helped me start writing?"
            disabled={busy}
            onInput={(e) => {
              type(e.currentTarget.value)
              find("")
              show("")
            }}
          />
        </label>
        <button class="primary" disabled={!question.trim() || busy}>
          Find answers
        </button>
      </form>
      {answer && (
        <div class="answer">
          <h3>Answer</h3>
          {answer.split(/(\[\d+\])/).map((part) => {
            const source = sources[Number(part.slice(1, -1)) - 1]
            return /^\[\d+\]$/.test(part) && source ? (
              <a href={url + source.note.slug} title={source.note.title}>
                {part}
              </a>
            ) : (
              part
            )
          })}
          <p>Check the cited notes for accuracy.</p>
        </div>
      )}
      {term && !sources.length && <p>No matching passages. Try a specific name or topic.</p>}
      {!!sources.length && (
        <>
          <h3>From your notes</h3>
          {sources.map(({ note, quote }, i) => (
            <div class="quote">
              <a href={url + note.slug}>
                [{i + 1}] {note.title}
              </a>
              <p>{quote}</p>
            </div>
          ))}
          {writable && (
            <details>
              <summary>Ask a model about these passages</summary>
              <fieldset disabled={busy}>
                <label>
                  Provider
                  <select
                    value={provider}
                    onChange={(e) => {
                      const name = e.currentTarget.value as keyof typeof models
                      choose(name)
                      setModel(models[name])
                      token("")
                      warn("")
                    }}
                  >
                    {Object.keys(models).map((name) => (
                      <option>{name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Model ID
                  <input
                    value={model}
                    maxLength={120}
                    onInput={(e) => setModel(e.currentTarget.value)}
                  />
                </label>
                {cloud && (
                  <label>
                    API key · used once
                    <input
                      type="password"
                      autoComplete="off"
                      value={key}
                      onInput={(e) => token(e.currentTarget.value)}
                    />
                  </label>
                )}
                <p>
                  Send your question and the {sources.length} excerpts above to{" "}
                  {cloud
                    ? provider + "’s cloud API. Provider fees and privacy terms apply."
                    : "your local " + provider + " server. Start it with a model loaded first."}
                </p>
                <button class="primary" disabled={!model.trim() || (cloud && !key)} onClick={send}>
                  {busy ? "Waiting…" : "Send to " + provider}
                </button>
              </fieldset>
              <p role="status">{message}</p>
            </details>
          )}
        </>
      )}
    </section>
  )
}
