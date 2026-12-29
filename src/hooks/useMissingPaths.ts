import { _try } from 'funcio'
import { useCallback, useEffect, useState } from 'react'
import { filesystem } from '../services/tauri/filesystem'
import { useTauriEvent } from './useTauriEvent'

const NO_PATHS: ReadonlySet<string> = new Set()

export function useMissingPaths(paths: readonly string[]): ReadonlySet<string> {
  const [missing, setMissing] = useState<ReadonlySet<string>>(NO_PATHS)
  const key = paths.join('\u0000')
  const check = useCallback(async () => {
    const wanted = key ? key.split('\u0000') : []
    if (wanted.length === 0) {
      setMissing(NO_PATHS)
      return
    }
    const result = await _try.async(() => filesystem.missingPaths(wanted))
    result.match({
      right: (gone) => setMissing(gone.length === 0 ? NO_PATHS : new Set(gone)),
      left: () => setMissing(NO_PATHS)
    })
  }, [key])

  useEffect(() => {
    void check()
  }, [check])
  useTauriEvent<string>('cosmarium://fs-changed', () => void check())

  return missing
}
