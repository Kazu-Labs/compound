import { type Note } from "../quartz/compound/library"

export const samples = [
  [
    "The creative habit",
    "writing, habits",
    "I kept waiting for a quiet morning to write. Then I tried giving the first ten minutes of every day to [[Morning pages]].\n\n> The trick is to make starting easier than skipping.\n\n## A small experiment\nLeave a notebook open on the kitchen table. Write one page while the coffee brews. On Friday, look back at [[Small wins]] and circle one idea to keep.",
  ],
  [
    "Morning pages",
    "writing, ritual",
    "One page before I look at a screen. No editing.\n\n## A line worth keeping\nAt the end of the block I heard the river for the first time in months.\n\nSave this line for [[The quiet mile]].",
  ],
  [
    "Small wins",
    "habits, journal",
    "I wrote on four mornings this week. By Thursday the notebook was already open before I thought about it.\n\n## What helped\nLeaving a pen on the page made it easy to pick up the thread. I borrowed that idea from [[Friction by design]].",
  ],
  [
    "Friday review",
    "journal, writing",
    "Which routine actually helped me write this week? [[The creative habit]] gave me ten quiet minutes, and [[Morning pages]] gave me an opening paragraph.\n\n## Next week\nKeep the notebook on the kitchen table. Finish the essay before starting a new one.",
  ],
  [
    "Friction by design",
    "design, habits",
    "A book on my pillow gets read. The same book on the shelf stays there for weeks.\n\n## Try this\nGive the next action a physical cue. [[The creative habit]] is my first test of that idea.",
  ],
  [
    "The quiet mile",
    "writing, essay",
    "At the end of the block I heard the river for the first time in months.\n\nThe river had always been there. What changed was a pair of headphones, forgotten on the kitchen table.\n\n## Draft notes\nThe opening came from [[Morning pages]]. Tomorrow, take the long route and listen for what else I’ve missed.",
  ],
  [
    "A blank page",
    "writing, habits",
    "Stop in the middle of a sentence. Tomorrow, instead of facing an empty page, I can finish yesterday’s thought.\n\nTry this tomorrow and see if it helps.",
  ],
]
export const slugify = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "")
export const linkPattern = /\[\[([^\[\]\n]+)\]\]/g
export function makeNote(
  title: string,
  tags: string,
  content: string,
  index: number,
  slug = slugify(title),
): Note {
  return {
    slug,
    title: title.trim(),
    content,
    links: [...new Set(Array.from(content.matchAll(linkPattern), (m) => slugify(m[1])))],
    date: new Date(Date.UTC(2026, 5, [12, 5, 10, 12, 3, 9, 11][index])).toISOString(),
    tags: [
      ...new Set(
        tags
          .split(/[,\s]+/)
          .map(slugify)
          .filter(Boolean),
      ),
    ],
  }
}
export const initial = samples.map(([title, tags, body], i) => makeNote(title, tags, body, i))
export const connected = (a: Note, b: Note) =>
  a.slug !== b.slug && (a.links.includes(b.slug) || b.links.includes(a.slug))
