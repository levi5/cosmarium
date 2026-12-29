const HEX_COLOR = /^#[0-9a-f]{6}$/i

function channels(hex: string): number[] {
  return [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16))
}

function luminance(hex: string): number {
  const linear = channels(hex).map((channel) => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722
}

export function contrastRatio(first: string, second: string): number {
  const firstLuminance = luminance(first)
  const secondLuminance = luminance(second)
  return (Math.max(firstLuminance, secondLuminance) + 0.05) / (Math.min(firstLuminance, secondLuminance) + 0.05)
}

function mix(first: string, second: string, amount: number): string {
  const base = channels(first)
  const target = channels(second)
  return `#${base
    .map((channel, index) =>
      Math.round(channel * (1 - amount) + target[index] * amount)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`
}

export type Hsl = { hue: number; saturation: number; lightness: number }

export function normalizeHex(input: string): string | null {
  const trimmed = input.trim()
  const value = trimmed.startsWith('#') ? trimmed : `#${trimmed}`
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    const [red, green, blue] = value.slice(1)
    return `#${red}${red}${green}${green}${blue}${blue}`.toLowerCase()
  }
  return HEX_COLOR.test(value) ? value.toLowerCase() : null
}

export function hexToHsl(hex: string): Hsl {
  const normalized = normalizeHex(hex) ?? '#000000'
  const [red, green, blue] = channels(normalized).map((channel) => channel / 255)
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const span = max - min
  const lightness = (max + min) / 2
  if (span === 0) return { hue: 0, saturation: 0, lightness: lightness * 100 }
  const saturation = span / (1 - Math.abs(2 * lightness - 1))
  const sector = max === red ? ((green - blue) / span) % 6 : max === green ? (blue - red) / span + 2 : (red - green) / span + 4
  return { hue: (((sector * 60) % 360) + 360) % 360, saturation: saturation * 100, lightness: lightness * 100 }
}

export function hslToHex({ hue, saturation, lightness }: Hsl): string {
  const saturated = Math.min(Math.max(saturation, 0), 100) / 100
  const light = Math.min(Math.max(lightness, 0), 100) / 100
  const chroma = (1 - Math.abs(2 * light - 1)) * saturated
  const sector = (((hue % 360) + 360) % 360) / 60
  const second = chroma * (1 - Math.abs((sector % 2) - 1))
  const [red, green, blue] =
    sector < 1
      ? [chroma, second, 0]
      : sector < 2
        ? [second, chroma, 0]
        : sector < 3
          ? [0, chroma, second]
          : sector < 4
            ? [0, second, chroma]
            : sector < 5
              ? [second, 0, chroma]
              : [chroma, 0, second]
  const offset = light - chroma / 2
  return `#${[red, green, blue]
    .map((channel) =>
      Math.round((channel + offset) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`
}

export function accentTextColor(color: string): '#20242d' | '#ffffff' | '#000000' {
  if (!HEX_COLOR.test(color)) return '#20242d'
  const darkContrast = contrastRatio(color, '#20242d')
  const lightContrast = contrastRatio(color, '#ffffff')
  if (Math.max(darkContrast, lightContrast) < 4.5) return '#000000'
  return darkContrast >= lightContrast ? '#20242d' : '#ffffff'
}

export function accentForegroundColor(color: string, theme: 'dark' | 'light'): string {
  const fallback = theme === 'dark' ? '#ffffff' : '#20242d'
  if (!HEX_COLOR.test(color)) return fallback
  const surfaces = theme === 'dark' ? ['#202020', '#323232', '#1f2026', '#1c1d24'] : ['#ffffff', '#f1f2f5', '#eef0f7']
  const selected = surfaces.map((surface) => mix(surface, color, 0.46))
  for (let step = 0; step <= 100; step++) {
    const candidate = mix(color, fallback, step / 100)
    if (surfaces.every((surface) => contrastRatio(candidate, surface) >= 4.5) && selected.every((surface) => contrastRatio(candidate, surface) >= 3)) {
      return candidate
    }
  }
  return fallback
}
