export const portableMarker: string
export const collections: string[]
export function prepareNote(input: {
  title: string
  collection: string
  date: string
  body: string
  tags: string
}): { slug: string; markdown: string }
export function wikiLinks(body: string): string[]
