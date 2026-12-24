import { expect, it } from 'vitest'
import { entryIconName } from './entryIcon'

it('uses the folder icon for directories regardless of the name', () => {
  expect(entryIconName('Livros 📚', 'directory')).toBe('folder')
  expect(entryIconName('report.pdf', 'directory')).toBe('folder')
  expect(entryIconName('Livros 📚')).toBe('folder')
})

it.each([
  ['photo.PNG', 'image'],
  ['clip.mkv', 'video'],
  ['song.flac', 'music'],
  ['backup.tar', 'archive'],
  ['main.rs', 'code'],
  ['notes.txt', 'file'],
  ['README', 'file']
])('maps %s to the %s outline icon', (name, icon) => {
  expect(entryIconName(name, 'file')).toBe(icon)
})
