export const ARCHIVE_FORMATS = ['zip', 'tar.gz', 'tar'] as const
export type ArchiveFormat = (typeof ARCHIVE_FORMATS)[number]

const EXTRACTABLE_SUFFIXES = ['.tar.gz', '.tgz', '.tar', '.zip']

export function isExtractable(name: string): boolean {
  const lower = name.toLowerCase()
  return EXTRACTABLE_SUFFIXES.some((suffix) => lower.endsWith(suffix))
}

export function stripArchiveExtension(name: string): string {
  const lower = name.toLowerCase()
  const suffix = EXTRACTABLE_SUFFIXES.find((candidate) => lower.endsWith(candidate))
  return suffix ? name.slice(0, name.length - suffix.length) : name
}
