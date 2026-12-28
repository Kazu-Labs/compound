import { useEffect } from "preact/hooks"
import { read, remember, request } from "./vault"
import type { Task } from "./Tasks"
import type { Note } from "./library"
import { localDate } from "./planning"
export function Reminders({ id, notes, url }: { id: string; notes: Note[]; url: string }) {
  useEffect(() => {
    let dead = false,
      items: Task[] = []
    const timed = notes.filter((n) => n.content.includes("⏰"))
    const key = "compound.alerts." + id
    function check() {
      if (
        dead ||
        read(key) !== "yes" ||
        !("Notification" in window) ||
        Notification.permission !== "granted"
      )
        return
      const now = new Date(),
        today = localDate(now)
      const dayKey = key + ".sent"
      let sent = new Set<string>()
      try {
        const prior = JSON.parse(read(dayKey) || "null")
        if (prior?.day === today) sent = new Set(prior.ids)
      } catch {
        /* Invalid notification state is safe to replace. */
      }
      for (const row of items) {
        if (!row.time || row.due !== today || row.time > now.toTimeString().slice(0, 5)) continue
        const tag = row.file + "-" + row.time + "-" + row.task
        if (sent.has(tag)) continue
        try {
          const alert = new Notification("Compound reminder", { body: row.task, tag })
          alert.onclick = () => {
            window.focus()
            const note = notes.find((n) => n.filePath === row.file)
            if (note && !document.querySelector("dialog[open],textarea:focus"))
              location.assign(url + note.slug)
          }
          sent.add(tag)
          remember(dayKey, JSON.stringify({ day: today, ids: [...sent] }))
        } catch {
          return
        }
      }
    }
    async function reload() {
      if (timed.length && read(key) === "yes") {
        items = await request<Task[]>("taskList", { files: timed.map((n) => n.filePath) }).catch(
          () => [],
        )
        check()
      }
    }
    void reload()
    const timer = setInterval(check, 15000)
    window.addEventListener("compound-change", reload)
    return () => {
      dead = true
      clearInterval(timer)
      window.removeEventListener("compound-change", reload)
    }
  }, [id, notes, url])
  return null
}
