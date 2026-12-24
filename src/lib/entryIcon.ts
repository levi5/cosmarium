import { ARCHIVE_EXTENSIONS, AUDIO_EXTENSIONS, fileExtension, hasExtension, IMAGE_EXTENSIONS, VIDEO_EXTENSIONS } from '../constants/files'
import type { IconName } from '../components/base/Icon'

const CODE_EXTENSIONS = [
  'html',
  'htm',
  'css',
  'scss',
  'less',
  'js',
  'mjs',
  'cjs',
  'jsx',
  'ts',
  'tsx',
  'json',
  'xml',
  'yaml',
  'yml',
  'toml',
  'py',
  'rb',
  'rs',
  'go',
  'java',
  'c',
  'h',
  'cpp',
  'cs',
  'php',
  'sh'
]

export function entryIconName(name: string, kind: 'directory' | 'file' = 'directory'): IconName {
  if (kind === 'directory') return 'folder'
  if (hasExtension(name, IMAGE_EXTENSIONS)) return 'image'
  if (hasExtension(name, VIDEO_EXTENSIONS)) return 'video'
  if (hasExtension(name, AUDIO_EXTENSIONS)) return 'music'
  if (hasExtension(name, ARCHIVE_EXTENSIONS)) return 'archive'
  if (CODE_EXTENSIONS.includes(fileExtension(name))) return 'code'
  return 'file'
}
