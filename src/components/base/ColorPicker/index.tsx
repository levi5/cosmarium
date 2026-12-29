import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { type Hsl, hexToHsl, hslToHex, normalizeHex } from '../../../lib/colors'
import { clampToViewport } from '../../../lib/format'
import { createTranslator } from '../../../lib/i18n'
import { usePreferences } from '../../../lib/preferences'
import { Icon } from '../Icon'
import './styles.css'

type Props = {
  value: string
  selected: boolean
  onChange: (hex: string) => void
  className?: string
}

export function ColorPicker({ value, selected, onChange, className = '' }: Props) {
  const { language } = usePreferences()
  const translateText = createTranslator(language)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value)
  const [position, setPosition] = useState({ left: 0, top: 0 })
  const swatchRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLFieldSetElement>(null)
  const hexId = useId()
  const color = normalizeHex(value) ?? '#000000'
  const { hue, saturation, lightness } = hexToHsl(color)

  useLayoutEffect(() => {
    const anchor = swatchRef.current
    const panel = panelRef.current
    if (!open || !anchor || !panel) return
    const update = () => {
      const rect = anchor.getBoundingClientRect()
      const { width, height } = panel.getBoundingClientRect()
      const below = rect.bottom + 6
      const top = below + height > window.innerHeight - 8 && rect.top - height - 6 >= 8 ? rect.top - height - 6 : below
      setPosition({
        left: clampToViewport(rect.right - width, width, window.innerWidth),
        top: clampToViewport(top, height, window.innerHeight)
      })
    }
    update()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(panel)
    return () => observer?.disconnect()
  }, [open])

  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (!panelRef.current?.contains(target) && !swatchRef.current?.contains(target)) close()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopImmediatePropagation()
      close()
    }
    window.addEventListener('mousedown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('mousedown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  const apply = (next: Partial<Hsl>) => {
    const hex = hslToHex({ hue, saturation, lightness, ...next })
    setDraft(hex)
    onChange(hex)
  }

  const slider = (key: keyof Hsl, label: string, max: number) => (
    <label className="color-picker__slider">
      <span>{label}</span>
      <input
        type="range"
        min={0}
        max={max}
        value={Math.round({ hue, saturation, lightness }[key])}
        aria-label={label}
        onChange={(event) => apply({ [key]: Number(event.target.value) })}
      />
    </label>
  )

  return (
    <span className={`color-picker ${className}`}>
      <button
        type="button"
        ref={swatchRef}
        className={`color-picker__swatch ${selected ? 'selected' : ''}`}
        style={selected ? { background: color } : undefined}
        aria-label={translateText('customColor')}
        aria-expanded={open}
        title={translateText('customColor')}
        onClick={() => {
          setDraft(color)
          setOpen(!open)
        }}
      >
        {!selected && <Icon name="plus" size={12} />}
      </button>
      {open &&
        createPortal(
          <fieldset ref={panelRef} className="color-picker__panel" style={position} aria-label={translateText('customColor')}>
            <div className="color-picker__preview" style={{ background: color }} aria-hidden="true" />
            {slider('hue', translateText('colorHue'), 359)}
            {slider('saturation', translateText('colorSaturation'), 100)}
            {slider('lightness', translateText('colorLightness'), 100)}
            <label className="color-picker__hex" htmlFor={hexId}>
              <span>{translateText('colorHex')}</span>
              <input
                id={hexId}
                value={draft}
                maxLength={7}
                spellCheck={false}
                aria-label={translateText('colorHex')}
                onChange={(event) => {
                  setDraft(event.target.value)
                  const hex = normalizeHex(event.target.value)
                  if (hex) onChange(hex)
                }}
              />
            </label>
          </fieldset>,
          document.body
        )}
    </span>
  )
}
