import { createTranslator } from '../../lib/i18n'
import { usePreferences } from '../../lib/preferences'
import { useNoticeStore } from '../../stores/noticeStore'
import { Icon } from '../base/Icon'
import { IconButton } from '../base/IconButton'
import { Portal } from '../base/Portal'
import './styles.css'

export function NoticeToast() {
  const notice = useNoticeStore((state) => state.notice)
  const dismiss = useNoticeStore((state) => state.dismiss)
  const { language } = usePreferences()
  const translateText = createTranslator(language)
  if (!notice) return null
  return (
    <Portal>
      <div className={`notification-surface notice-toast notice-toast--${notice.tone}`} role="alert" aria-live="assertive">
        <Icon name="info" size={13} />
        <span title={notice.text}>{notice.text}</span>
        <IconButton icon="close" label={translateText('close')} onClick={dismiss} />
      </div>
    </Portal>
  )
}
