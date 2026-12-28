export type DocumentCopy = { id: string; title: string; text: string }
export type Pair = { token: string; origin: string; secret: string }
export function randomId(length?: number): string
export function exchange(
  config: Pair,
  local: DocumentCopy[],
  base: Record<string, string>,
  keepBoth?: boolean,
): Promise<{ apply: DocumentCopy[]; next: Record<string, string>; conflicts: string[] }>
