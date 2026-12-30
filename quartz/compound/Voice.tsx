import { Mic, Square } from "lucide-preact"
import { useEffect, useRef, useState } from "preact/hooks"
import { randomId } from "../static/pocket/channel.js"
import { request } from "./vault"

// Whisper's local inference endpoint accepts 16kHz mono PCM WAV.
export async function wav(blob: Blob) {
  const ctx = new AudioContext({ sampleRate: 16000 })
  try {
    const samples = (await ctx.decodeAudioData(await blob.arrayBuffer())).getChannelData(0)
    const data = new DataView(new ArrayBuffer(44 + samples.length * 2))
    const write = (at: number, text: string) =>
      [...text].forEach((c, i) => data.setUint8(at + i, c.charCodeAt(0)))
    write(0, "RIFF")
    write(8, "WAVEfmt ")
    write(36, "data")
    for (const [offset, value] of [
      [4, data.byteLength - 8],
      [16, 16],
      [24, 16000],
      [28, 32000],
      [40, samples.length * 2],
    ])
      data.setUint32(offset, value, true)
    for (const [offset, value] of [
      [20, 1],
      [22, 1],
      [32, 2],
      [34, 16],
    ])
      data.setUint16(offset, value, true)
    samples.forEach((value, i) =>
      data.setInt16(i * 2 + 44, Math.max(-1, Math.min(value, 1)) * 32767, true),
    )
    return new Blob([data], { type: "audio/wav" })
  } finally {
    await ctx.close()
  }
}
export function Voice({ append, busy }: { append: (text: string) => void; busy: boolean }) {
  const recorder = useRef<MediaRecorder>()
  const [recording, set] = useState(false),
    [file, save] = useState(""),
    [error, warn] = useState(""),
    [pending, wait] = useState(false)
  const latest = useRef(append)
  latest.current = append
  const alive = useRef(true)
  useEffect(
    () => () => {
      alive.current = false
      recorder.current?.stream.getTracks().forEach((t) => t.stop())
    },
    [],
  )
  useEffect(
    () => () => {
      if (file) URL.revokeObjectURL(file)
    },
    [file],
  )
  async function toggle() {
    if (recording) {
      recorder.current?.stop()
      return
    }
    wait(true)
    warn("")
    let stream: MediaStream | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const session = (recorder.current = new MediaRecorder(stream))
      const chunks: Blob[] = []
      session.ondataavailable = (e) => chunks.push(e.data)
      const timeout = setTimeout(() => {
        if (session.state === "recording") session.stop()
      }, 120000)
      session.onstop = async () => {
        clearTimeout(timeout)
        session.stream.getTracks().forEach((t) => t.stop())
        set(false)
        if (!alive.current) return
        try {
          save(URL.createObjectURL(await wav(new Blob(chunks, { type: session.mimeType }))))
        } catch {
          warn("Could not decode this recording. Try again.")
        }
      }
      session.start()
      set(true)
      save("")
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      warn("Microphone unavailable. Allow microphone access and try again.")
    } finally {
      wait(false)
    }
  }
  async function useAudio(attach = false) {
    wait(true)
    warn("")
    try {
      const wav = await (await fetch(file)).blob()
      const reader = new FileReader()
      const data = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result).split(",")[1])
        reader.onerror = reject
        reader.readAsDataURL(wav)
      })
      if (attach) {
        const name = "voice-" + randomId() + ".wav"
        await request("syncReceive", { media: { [name]: data } })
        if (alive.current) latest.current("[Voice recording](attachments/" + name + ")")
        return
      }
      const { text } = await request<{ text: string }>("transcribe", { data })
      if (alive.current) latest.current(text)
    } catch {
      warn(
        attach
          ? "Try a shorter clip (up to 2.2 MB) or download the recording."
          : "Start whisper-server on this computer at port 8178, then retry. You can still download the audio.",
      )
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <button
        class="icon"
        type="button"
        title={recording ? "Stop recording" : "Record voice"}
        aria-label={recording ? "Stop recording" : "Record voice"}
        disabled={busy || pending}
        onClick={toggle}
      >
        {recording ? <Square /> : <Mic />}
      </button>
      {(file || recording || error || pending) && (
        <div class="voice-line">
          {recording ? "Recording · 2 min limit" : pending ? "Working…" : ""}
          {file && (
            <>
              <audio controls src={file} />
              <button type="button" disabled={busy || pending} onClick={() => useAudio(true)}>
                Attach recording
              </button>
              <button type="button" disabled={busy || pending} onClick={() => useAudio()}>
                Transcribe locally
              </button>
              <a download="Voice note.wav" href={file}>
                Save audio
              </a>
              <button
                type="button"
                onClick={() => {
                  save("")
                  warn("")
                }}
              >
                Discard audio
              </button>
            </>
          )}
          {error && <span role="alert">{error}</span>}
        </div>
      )}
    </>
  )
}
