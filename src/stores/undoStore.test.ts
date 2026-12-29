import { describe, expect, it, vi } from 'vitest'
import type { UndoStep } from '../types/explorer'
import { applyMetadataForStep, type UndoMetadata } from './undoStore'

function handlers(): UndoMetadata {
  return { relocateEntry: vi.fn(), archiveEntries: vi.fn(), restoreLastArchive: vi.fn() }
}

describe('metadata follows an undone operation', () => {
  it('moves metadata back when a rename is undone', () => {
    const metadata = handlers()
    applyMetadataForStep({ kind: 'rename', from: '/docs/old.txt', to: '/docs/new.txt' }, metadata)
    expect(metadata.relocateEntry).toHaveBeenCalledWith('/docs/new.txt', '/docs/old.txt')
  })

  it('moves metadata back for every entry of an undone move', () => {
    const metadata = handlers()
    const step: UndoStep = { kind: 'move_back', from: ['/a/one.txt', '/a/two.txt'], to: ['/b/one.txt', '/b/two.txt'], count: 2 }
    applyMetadataForStep(step, metadata)
    expect(metadata.relocateEntry).toHaveBeenNthCalledWith(1, '/b/one.txt', '/a/one.txt')
    expect(metadata.relocateEntry).toHaveBeenNthCalledWith(2, '/b/two.txt', '/a/two.txt')
  })

  it('drops metadata of entries an undo removes', () => {
    const copies = handlers()
    applyMetadataForStep({ kind: 'remove_copies', paths: ['/b/one.txt'], count: 1 }, copies)
    expect(copies.archiveEntries).toHaveBeenCalledWith(['/b/one.txt'])

    const created = handlers()
    applyMetadataForStep({ kind: 'remove_created', paths: ['/new.zip'], count: 1 }, created)
    expect(created.archiveEntries).toHaveBeenCalledWith(['/new.zip'])
  })

  it('brings metadata back when a deletion is undone', () => {
    const metadata = handlers()
    applyMetadataForStep({ kind: 'restore_trash', ids: ['1'], count: 1 }, metadata)
    expect(metadata.restoreLastArchive).toHaveBeenCalledOnce()
  })

  it('leaves metadata alone for an undo that changes nothing', () => {
    const metadata = handlers()
    applyMetadataForStep({ kind: 'clear' }, metadata)
    expect(metadata.relocateEntry).not.toHaveBeenCalled()
    expect(metadata.archiveEntries).not.toHaveBeenCalled()
    expect(metadata.restoreLastArchive).not.toHaveBeenCalled()
  })
})
