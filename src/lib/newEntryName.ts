export function uniqueName(base: string, siblings: string[], extension = ''): string {
  const taken = new Set(siblings)
  const candidate = (index: number) => (index === 1 ? `${base}${extension}` : `${base} ${index}${extension}`)
  let index = 1
  while (taken.has(candidate(index))) index++
  return candidate(index)
}
