import type { TransferTask } from '@termdock/core'
import { runningTransfers } from '../../app/app-utils'
import { t } from '../../i18n'
import { AppIcon } from '../common/AppIcon'

export function TransferBar({
  activeCount,
  collapsed = false,
  fullWidth = false,
  isPending,
  onToggleCollapsed,
  onOpen,
  transfers
}: {
  activeCount: number
  collapsed?: boolean
  fullWidth?: boolean
  isPending: boolean
  onToggleCollapsed?(): void
  onOpen(): void
  transfers: TransferTask[]
}) {
  const runningCount = activeCount || runningTransfers(transfers)
  const statusText = runningCount > 0 ? `${runningCount} ${t.runningTasks}` : isPending ? t.updating : `0 ${t.runningTasks}`

  return (
    <footer className={`transfer-strip ${fullWidth ? 'full-width' : ''} ${collapsed ? 'is-collapsed' : ''}`}>
      {!collapsed ? <strong>{t.transferTasks}</strong> : null}
      <button className="transfer-summary-button" onClick={onOpen} type="button" title={t.transferDetails}>
        {collapsed ? (
          <>
            <AppIcon name="download" />
            <span>{statusText}</span>
          </>
        ) : statusText}
      </button>
      <button
        aria-pressed={collapsed}
        className="transfer-collapse-button"
        onClick={onToggleCollapsed}
        title={collapsed ? t.expandTransferBar : t.collapseTransferBar}
        type="button"
      >
        <AppIcon name={collapsed ? 'chevronUp' : 'chevronDown'} />
      </button>
    </footer>
  )
}
