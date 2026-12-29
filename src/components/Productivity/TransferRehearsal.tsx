import { formatSize } from '../../lib/format'
import type { Language } from '../../lib/preferences'
import type { TransferScan } from '../../types/explorer'
import { Button } from '../base/Button'
import { toolMessages } from '../FileTools/messages'
import { ToolDialog } from '../FileTools/ToolDialog'
import { productivityMessages } from './messages'

type Props = {
  plan: { sources: string[]; dest: string; cut: boolean; scan: TransferScan }
  language: Language
  onConfirm: () => void
  onClose: () => void
}

export function TransferRehearsal({ plan, language, onConfirm, onClose }: Props) {
  const messages = productivityMessages(language)
  return (
    <ToolDialog title={messages.preview} labels={toolMessages(language)} onClose={onClose}>
      <p>{messages.safe}</p>
      <p>
        <strong>{plan.cut ? messages.move : messages.copy}</strong> · {messages.files}: {plan.scan.files} · {messages.bytes}:{' '}
        {formatSize(plan.scan.bytes, language)} · {messages.conflicts}: {plan.scan.conflicts.length}
      </p>
      <p>
        {messages.destination}: {plan.dest}
      </p>
      <ul>
        {plan.sources.map((source) => (
          <li key={source}>
            {source} → {plan.dest}
          </li>
        ))}
      </ul>
      <small>{messages.caveat}</small>
      <div className="tool-actions">
        <Button onClick={onClose}>{messages.cancel}</Button>
        <Button variant="primary" onClick={onConfirm}>
          {plan.scan.conflicts.length ? messages.review : messages.execute}
        </Button>
      </div>
    </ToolDialog>
  )
}
