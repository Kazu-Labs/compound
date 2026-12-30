export type DocumentCopy = {
  id: string
  title: string
  text: string
  tags?: string
  collection?: string
  starred?: boolean
}
export type Pair = {
  token: string
  origin: string
  secret: string
  owner?: boolean
  etag?: string
  fingerprint?: string
}
export type Share = { drafts: string[]; theme?: "light" | "dark" }
export type Media = Record<string, string>
export type Devices = { devices: { id: string; added: number }[]; expires: number }
export function manage(
  origin: string,
  action: "create" | "create-cloud" | "invite" | "join",
  token?: string,
): Promise<{ token: string; expires?: number }>
export function manage(
  origin: string,
  action: "devices" | "revoke",
  token: string,
  device?: string,
): Promise<Devices>
export function recovery(config: Pair): string
export function recover(code: string): Pair
export function randomId(length?: number): string
export function exchange(
  config: Pair,
  local: DocumentCopy[],
  base: Record<string, string>,
  keepBoth?: boolean,
  extras?: { restoring?: boolean; device?: string; share?: Share; media?: Media },
): Promise<{
  apply: DocumentCopy[]
  next: Record<string, string>
  conflicts: string[]
  media?: Media
  shared?: Share[]
  etag?: string
  fingerprint?: string
  unchanged?: boolean
}>
export function autoSync(run: () => void): () => void
