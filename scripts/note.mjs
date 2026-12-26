// One Markdown format for local saves and static downloads. JSON strings and
// arrays are valid YAML values, including titles with colons and quotes.
export const portableMarker = "Compound Markdown v1"
export const collections = ["notes", "projects", "areas", "resources", "daily", "archive", "inbox"]

export function wikiLinks(body) {
  const matches = body.matchAll(/\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g)
  return [...new Set([...matches].map((match) => match[1].trim()))]
}

export function prepareNote(input) {
  const { title, body, collection, tags, date } = input ?? {}
  if (
    !collections.includes(collection) ||
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 160 ||
    typeof body !== "string" ||
    !body.trim() ||
    typeof tags !== "string" ||
    tags.length > 500 ||
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    throw new Error("Check the note title, date and text.")

  const slug =
    collection === "daily"
      ? date
      : title
          .normalize("NFKC")
          .toLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, "-")
          .replace(/^-|-$/g, "")
  if (
    !slug ||
    slug === "index" ||
    collections.includes(slug) ||
    new TextEncoder().encode(slug).length > 240 ||
    /^(con|prn|aux|nul|com\d|lpt\d)$/.test(slug)
  )
    throw new Error("Choose a more specific title for this note.")

  const list = [
    ...new Set(
      tags
        .toLowerCase()
        .split(",")
        .map((tag) => tag.trim().replace(/^#/, ""))
        .filter(Boolean),
    ),
  ]
  const markdown = [
    "---",
    "title: " + JSON.stringify(title.trim()),
    "date: " + date,
    "tags: " + JSON.stringify(list),
    "source:",
    "links: " + JSON.stringify(wikiLinks(body)),
    "area:",
    "---",
    "",
    body.trim(),
    "",
  ].join("\n")
  return { slug, markdown }
}
