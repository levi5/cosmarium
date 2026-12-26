import { Add16Regular } from '@fluentui/react-icons/svg/add'
import { Archive16Regular } from '@fluentui/react-icons/svg/archive'
import { ArrowDownload16Regular } from '@fluentui/react-icons/svg/arrow-download'
import { ArrowEjectRegular } from '@fluentui/react-icons/svg/arrow-eject'
import { ArrowLeft16Regular } from '@fluentui/react-icons/svg/arrow-left'
import { ArrowRight16Regular } from '@fluentui/react-icons/svg/arrow-right'
import { ArrowSort16Regular } from '@fluentui/react-icons/svg/arrow-sort'
import { ArrowSync16Regular } from '@fluentui/react-icons/svg/arrow-sync'
import { ArrowUp16Regular } from '@fluentui/react-icons/svg/arrow-up'
import { ArrowUpload16Regular } from '@fluentui/react-icons/svg/arrow-upload'
import { Broom16Regular } from '@fluentui/react-icons/svg/broom'
import { Checkmark16Regular } from '@fluentui/react-icons/svg/checkmark'
import { ChevronDown16Regular } from '@fluentui/react-icons/svg/chevron-down'
import { ChevronRight16Regular } from '@fluentui/react-icons/svg/chevron-right'
import { ClipboardPaste16Regular } from '@fluentui/react-icons/svg/clipboard-paste'
import { Code16Regular } from '@fluentui/react-icons/svg/code'
import { Copy16Regular } from '@fluentui/react-icons/svg/copy'
import { Cut16Regular } from '@fluentui/react-icons/svg/cut'
import { Delete16Regular } from '@fluentui/react-icons/svg/delete'
import { Dismiss16Regular } from '@fluentui/react-icons/svg/dismiss'
import { DismissCircleRegular } from '@fluentui/react-icons/svg/dismiss-circle'
import { Document16Regular } from '@fluentui/react-icons/svg/document'
import { Eye16Regular } from '@fluentui/react-icons/svg/eye'
import { Folder16Regular } from '@fluentui/react-icons/svg/folder'
import { Grid16Regular } from '@fluentui/react-icons/svg/grid'
import { HardDrive16Regular } from '@fluentui/react-icons/svg/hard-drive'
import { History16Regular } from '@fluentui/react-icons/svg/history'
import { Home16Regular } from '@fluentui/react-icons/svg/home'
import { Image16Regular } from '@fluentui/react-icons/svg/image'
import { Info16Regular } from '@fluentui/react-icons/svg/info'
import { List16Regular } from '@fluentui/react-icons/svg/list'
import { MoreHorizontal16Regular } from '@fluentui/react-icons/svg/more-horizontal'
import { MusicNote216Regular } from '@fluentui/react-icons/svg/music-note'
import { PauseRegular } from '@fluentui/react-icons/svg/pause'
import { Pin16Regular } from '@fluentui/react-icons/svg/pin'
import { PlayRegular } from '@fluentui/react-icons/svg/play'
import { Rename16Regular } from '@fluentui/react-icons/svg/rename'
import { Search16Regular } from '@fluentui/react-icons/svg/search'
import { Settings16Regular } from '@fluentui/react-icons/svg/settings'
import { SplitVertical16Regular } from '@fluentui/react-icons/svg/split-vertical'
import { Square16Regular } from '@fluentui/react-icons/svg/square'
import { Star16Regular } from '@fluentui/react-icons/svg/star'
import { Subtract16Regular } from '@fluentui/react-icons/svg/subtract'
import { Table16Regular } from '@fluentui/react-icons/svg/table'
import { Tag16Regular } from '@fluentui/react-icons/svg/tag'
import { TextBulletListLtr16Regular } from '@fluentui/react-icons/svg/text-bullet-list-ltr'
import { Video16Regular } from '@fluentui/react-icons/svg/video'
import { WeatherMoon16Regular } from '@fluentui/react-icons/svg/weather-moon'
import { WeatherSunny16Regular } from '@fluentui/react-icons/svg/weather-sunny'
import type { ElementType } from 'react'

export type IconName =
  | 'search'
  | 'plus'
  | 'upload'
  | 'folder'
  | 'star'
  | 'clock'
  | 'download'
  | 'file'
  | 'image'
  | 'music'
  | 'trash'
  | 'broom'
  | 'settings'
  | 'chevron'
  | 'chevronDown'
  | 'grid'
  | 'list'
  | 'more'
  | 'minimize'
  | 'maximize'
  | 'close'
  | 'sun'
  | 'moon'
  | 'check'
  | 'arrow'
  | 'refresh'
  | 'eye'
  | 'pin'
  | 'tag'
  | 'video'
  | 'code'
  | 'archive'
  | 'back'
  | 'drive'
  | 'home'
  | 'info'
  | 'cut'
  | 'copy'
  | 'paste'
  | 'rename'
  | 'sort'
  | 'menu'
  | 'details'
  | 'split'
  | 'up'
  | 'eject'
  | 'pause'
  | 'play'
  | 'cancel'

const icons: Record<IconName, ElementType> = {
  search: Search16Regular,
  plus: Add16Regular,
  upload: ArrowUpload16Regular,
  folder: Folder16Regular,
  star: Star16Regular,
  clock: History16Regular,
  download: ArrowDownload16Regular,
  file: Document16Regular,
  image: Image16Regular,
  music: MusicNote216Regular,
  trash: Delete16Regular,
  broom: Broom16Regular,
  settings: Settings16Regular,
  chevron: ChevronRight16Regular,
  chevronDown: ChevronDown16Regular,
  grid: Grid16Regular,
  list: List16Regular,
  more: MoreHorizontal16Regular,
  minimize: Subtract16Regular,
  maximize: Square16Regular,
  close: Dismiss16Regular,
  sun: WeatherSunny16Regular,
  moon: WeatherMoon16Regular,
  check: Checkmark16Regular,
  arrow: ArrowRight16Regular,
  refresh: ArrowSync16Regular,
  eye: Eye16Regular,
  pin: Pin16Regular,
  tag: Tag16Regular,
  video: Video16Regular,
  code: Code16Regular,
  info: Info16Regular,
  archive: Archive16Regular,
  back: ArrowLeft16Regular,
  drive: HardDrive16Regular,
  home: Home16Regular,
  cut: Cut16Regular,
  copy: Copy16Regular,
  paste: ClipboardPaste16Regular,
  rename: Rename16Regular,
  sort: ArrowSort16Regular,
  menu: TextBulletListLtr16Regular,
  details: Table16Regular,
  split: SplitVertical16Regular,
  up: ArrowUp16Regular,
  eject: ArrowEjectRegular,
  pause: PauseRegular,
  play: PlayRegular,
  cancel: DismissCircleRegular
}

export function Icon({ name, size = 14 }: { name: IconName; size?: number }) {
  const Glyph = icons[name]
  return <Glyph width={size} height={size} aria-hidden="true" />
}
