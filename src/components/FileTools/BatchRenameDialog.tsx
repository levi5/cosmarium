import { useId, useMemo, useState } from 'react'
import type { FileEntry } from '../../types/explorer'
import { Button } from '../base/Button'
import { Icon } from '../base/Icon'
import { Switch } from '../base/Switch'
import { toolsApi } from './api'
import type { ToolMessages } from './messages'
import { planRename, validRenamePlan } from './rename'
import { ToolDialog } from './ToolDialog'
import { useTask } from './useTask'

type Props = { entries: FileEntry[]; labels: ToolMessages; onClose: () => void; onRenamed: (entries: FileEntry[]) => void }

export function BatchRenameDialog({ entries, labels, onClose, onRenamed }: Props) {
  const numberLabelId = useId()
  const [options, setOptions] = useState({ find: '', replace: '', prefix: '', number: false })
  const { busy, error, run } = useTask()
  const plan = useMemo(() => planRename(entries, options), [entries, options])
  const valid = validRenamePlan(plan)
  const changed = plan.some((item, index) => item.newName !== entries[index].name)
  return (
    <ToolDialog title={labels.batchRename} labels={labels} busy={busy} error={error} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (valid && changed)
            void run(async () => {
              onRenamed(await toolsApi.rename(plan))
              onClose()
            })
        }}
      >
        <fieldset disabled={busy}>
          {(['find', 'replace', 'prefix'] as const).map((key) => (
            <label key={key}>
              {labels[key]}
              <input value={options[key]} onChange={(event) => setOptions({ ...options, [key]: event.target.value })} />
            </label>
          ))}
          <div className={`dialog-toggle${options.number ? ' is-on' : ''}`}>
            <span className="dialog-toggle__icon" aria-hidden="true">
              <Icon name="list" size={16} />
            </span>
            <span className="dialog-toggle__text">
              <strong id={numberLabelId}>{labels.number}</strong>
            </span>
            <Switch
              checked={options.number}
              disabled={busy}
              aria-labelledby={numberLabelId}
              onChange={(checked) => setOptions({ ...options, number: checked })}
            />
          </div>
          <table>
            <caption>{labels.preview}</caption>
            <thead>
              <tr>
                <th>{labels.original}</th>
                <th>{labels.result}</th>
              </tr>
            </thead>
            <tbody>
              {plan.map((item, index) => (
                <tr key={item.path}>
                  <td>{entries[index].name}</td>
                  <td>{item.newName}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!valid && <p role="alert">{labels.invalid}</p>}
          <Button type="submit" variant="primary" disabled={!valid || !changed}>
            {labels.apply}
          </Button>
        </fieldset>
      </form>
    </ToolDialog>
  )
}
