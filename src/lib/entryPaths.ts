export function isWithin(path: string, root: string): boolean {
  return path === root || path.startsWith(`${root}/`) || path.startsWith(`${root}\\`)
}

export function isWithinAny(path: string, roots: readonly string[]): boolean {
  return roots.some((root) => isWithin(path, root))
}

export function relocatedPath(path: string, from: string, to: string): string {
  if (path === from) return to
  return isWithin(path, from) ? `${to}${path.slice(from.length)}` : path
}
