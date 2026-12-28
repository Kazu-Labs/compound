export async function transcribe(data, send = fetch) {
  if (typeof data !== "string" || data.length > 6000000) throw Error("Invalid recording")
  const bytes = Buffer.from(data, "base64")
  if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WAVE")
    throw Error("Expected WAV")
  const body = new FormData()
  body.append("file", new Blob([bytes], { type: "audio/wav" }), "voice.wav")
  body.append("response_format", "json")
  const response = await send("http://127.0.0.1:8178/inference", {
    method: "POST",
    body,
    redirect: "error",
    signal: AbortSignal.timeout(120000),
  })
  if (!response.ok) throw Error("Local transcription unavailable")
  const { text } = await response.json()
  if (typeof text !== "string" || !text.trim()) throw Error("No speech detected")
  return { text: text.trim() }
}
