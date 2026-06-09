import { useEffect, useMemo, useRef, useState } from 'react'
import type { ConnectionProfile, NetworkSamplePoint, SessionSnapshot, SystemMetrics, TmuxStatus, ZellijStatus } from '@termdock/core'
import { copyText } from '../../app/app-utils'
import { getLocale, t } from '../../i18n'

function parseMemory(memStr: string): number {
  if (!memStr) return 0
  const val = parseFloat(memStr)
  if (memStr.toUpperCase().includes('G')) return val * 1024 * 1024
  if (memStr.toUpperCase().includes('M')) return val * 1024
  if (memStr.toUpperCase().includes('K')) return val
  return val / 1024
}

function shellQuote(value: string) {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

function buildTmuxAttachCommand(sessionName: string) {
  const target = shellQuote(sessionName)
  return `if [ -n "$TMUX" ]; then tmux switch-client -t ${target}; else tmux attach -t ${target}; fi`
}

function buildTmuxNewCommand(sessionName: string) {
  const target = shellQuote(sessionName)
  return `if [ -n "$TMUX" ]; then tmux new-session -d -s ${target} 2>/dev/null; tmux switch-client -t ${target}; else tmux new -s ${target}; fi`
}

type MultiplexerSession = {
  name: string
  attached?: boolean
}

type MultiplexerStatus = {
  available: boolean
  sessions: MultiplexerSession[]
  error?: string
}

export function SystemSidebar({
  activeProfile,
  activeSession,
  activeTabId,
  collapsed,
  onGetTmuxStatus,
  onGetZellijStatus,
  onOpenSystemInfo,
  onSendTerminalInput,
  onToggleCollapsed
}: {
  activeProfile: ConnectionProfile | null
  activeSession: SessionSnapshot | null
  activeTabId: string | null
  collapsed: boolean
  onGetTmuxStatus(tabId: string): Promise<TmuxStatus>
  onGetZellijStatus(tabId: string): Promise<ZellijStatus>
  onOpenSystemInfo(): void
  onSendTerminalInput(tabId: string, input: string): Promise<void>
  onToggleCollapsed(): void
}) {
  const [sortMode, setSortMode] = useState<'memory' | 'cpu' | 'command'>('cpu')
  const [diskExpanded, setDiskExpanded] = useState(false)
  const [tmuxStatus, setTmuxStatus] = useState<TmuxStatus | null>(null)
  const [zellijStatus, setZellijStatus] = useState<ZellijStatus | null>(null)
  const [tmuxLoading, setTmuxLoading] = useState(false)
  const [zellijLoading, setZellijLoading] = useState(false)
  const [copiedMultiplexerCommand, setCopiedMultiplexerCommand] = useState<string | null>(null)
  const [multiplexerDetailsOpen, setMultiplexerDetailsOpen] = useState<'tmux' | 'zellij' | null>(null)
  const metrics = activeSession?.systemMetrics
  const internalIp = metrics?.ip || '-'
  const accessAddress = activeProfile?.host || activeSession?.accessHost || '-'
  const rows = activeSession?.systemMetrics?.diskRows ?? []
  const canUseMultiplexer = Boolean(activeTabId && activeProfile?.type === 'ssh' && activeSession?.connected)

  const sortedProcesses = useMemo(() => {
    const procs = [...(metrics?.topProcesses ?? [])]
    if (sortMode === 'command') {
      return procs
        .sort((a, b) => a.elapsedSeconds - b.elapsedSeconds || parseFloat(b.cpu) - parseFloat(a.cpu))
        .slice(0, 20)
    }
    return procs.sort((a, b) => {
      if (sortMode === 'cpu') {
        return parseFloat(b.cpu) - parseFloat(a.cpu)
      }
      if (sortMode === 'memory') {
        return parseMemory(b.memory) - parseMemory(a.memory)
      }
      return 0
    }).slice(0, 4)
  }, [metrics?.topProcesses, sortMode])

  const refreshTmuxStatus = async () => {
    if (!activeTabId || !canUseMultiplexer) {
      setTmuxStatus(null)
      return
    }

    setTmuxLoading(true)
    try {
      setTmuxStatus(await onGetTmuxStatus(activeTabId))
    } catch (error) {
      setTmuxStatus({
        available: false,
        sessions: [],
        error: error instanceof Error ? error.message : String(error)
      })
    } finally {
      setTmuxLoading(false)
    }
  }

  const refreshZellijStatus = async () => {
    if (!activeTabId || !canUseMultiplexer) {
      setZellijStatus(null)
      return
    }

    setZellijLoading(true)
    try {
      setZellijStatus(await onGetZellijStatus(activeTabId))
    } catch (error) {
      setZellijStatus({
        available: false,
        sessions: [],
        error: error instanceof Error ? error.message : String(error)
      })
    } finally {
      setZellijLoading(false)
    }
  }

  const sendMultiplexerCommand = async (command: string) => {
    if (!activeTabId) {
      return
    }
    if (!window.confirm(t.multiplexerSendConfirm)) {
      return
    }
    await onSendTerminalInput(activeTabId, `${command}\r`)
  }

  const copyMultiplexerCommand = (command: string) => {
    copyText(command)
    setCopiedMultiplexerCommand(command)
    window.setTimeout(() => setCopiedMultiplexerCommand(null), 1500)
  }

  useEffect(() => {
    setTmuxStatus(null)
    setZellijStatus(null)
    setCopiedMultiplexerCommand(null)
    setMultiplexerDetailsOpen(null)
    if (canUseMultiplexer) {
      void refreshTmuxStatus()
      void refreshZellijStatus()
    }
  }, [activeTabId, canUseMultiplexer])

  return (
    <div className={`system-sidebar-layout ${collapsed ? 'is-collapsed' : ''}`}>
      <button
        aria-label={collapsed ? t.showSystemSidebar : t.hideSystemSidebar}
        className={`system-sidebar-toggle ${collapsed ? 'is-collapsed' : ''}`}
        onClick={onToggleCollapsed}
        title={collapsed ? t.showSystemSidebar : t.hideSystemSidebar}
        type="button"
      >
        <svg
          className="system-sidebar-toggle-icon"
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="1.5" y="1.5" width="13" height="13" rx="2.5" />
          <path d="M5.25 1.5V14.5" />
        </svg>
      </button>
      {!collapsed ? (
        <>
          <div className="system-sidebar-main scrollbar-scroll">
            <section className="sys-card">
              <div className="connection-summary">
                <AddressLine label={t.privateIp} value={internalIp} />
                <AddressLine label={t.accessAddress} value={accessAddress} />
              </div>
              <button className="system-title" onClick={onOpenSystemInfo} type="button">{t.systemInfo}</button>
              <div className="metric-line"><span>{t.running}</span><strong className="value">{formatUptime(metrics?.uptime)}</strong></div>
              <div className="metric-line"><span>{t.load}</span><strong className="value">{metrics?.load ?? '-'}</strong></div>
              <Meter
                label={t.cpu}
                value={metrics?.cpuPercent ?? 0}
                tone={getMetricTone(metrics?.cpuPercent ?? 0).replace('status-', '')}
                caption=""
                percent={metrics ? `${metrics.cpuPercent}%` : '-'}
              />
              <MemoryMeter metrics={metrics} />
              <Meter
                label={t.swap}
                value={metrics?.swapPercent ?? 0}
                tone={getMetricTone(metrics?.swapPercent ?? 0).replace('status-', '')}
                caption={metrics?.swapUsage ?? '-'}
                percent={metrics ? `${metrics.swapPercent}%` : '-'}
                dotTone={getMetricTone(metrics?.swapPercent ?? 0)}
              />
              <div className="mini-tabs">
                <span className={sortMode === 'memory' ? 'active' : ''} onClick={() => setSortMode('memory')}>{t.memory}</span>
                <span className={sortMode === 'cpu' ? 'active' : ''} onClick={() => setSortMode('cpu')}>{t.cpu}</span>
                <span className={sortMode === 'command' ? 'active' : ''} onClick={() => setSortMode('command')}>{t.command}</span>
              </div>
              <ProcessTable rows={sortedProcesses} />
              <NetworkPanel metrics={metrics} />
            </section>
            {canUseMultiplexer ? (
              <>
                <MultiplexerPanel
                  copiedCommand={copiedMultiplexerCommand}
                  detectHint={t.tmuxDetectHint}
                  loading={tmuxLoading}
                  newCommand={buildTmuxNewCommand('main')}
                  noSessions={t.tmuxNoSessions}
                  onCopyCommand={copyMultiplexerCommand}
                  onOpenDetails={() => setMultiplexerDetailsOpen('tmux')}
                  onRefresh={refreshTmuxStatus}
                  onSendCommand={sendMultiplexerCommand}
                  status={tmuxStatus}
                  title={t.tmuxPanelTitle}
                  unavailable={t.tmuxUnavailable}
                />
                <MultiplexerPanel
                  copiedCommand={copiedMultiplexerCommand}
                  detectHint={t.zellijDetectHint}
                  loading={zellijLoading}
                  newCommand="zellij attach --create main"
                  noSessions={t.zellijNoSessions}
                  onCopyCommand={copyMultiplexerCommand}
                  onOpenDetails={() => setMultiplexerDetailsOpen('zellij')}
                  onRefresh={refreshZellijStatus}
                  onSendCommand={sendMultiplexerCommand}
                  status={zellijStatus}
                  title={t.zellijPanelTitle}
                  unavailable={t.zellijUnavailable}
                />
              </>
            ) : null}
          </div>
          {multiplexerDetailsOpen === 'tmux' && tmuxStatus?.available ? (
            <MultiplexerDetailsPopover
              attachCommand={buildTmuxAttachCommand}
              copiedCommand={copiedMultiplexerCommand}
              noSessions={t.tmuxNoSessions}
              onClose={() => setMultiplexerDetailsOpen(null)}
              onCopyCommand={copyMultiplexerCommand}
              onRefresh={refreshTmuxStatus}
              onSendCommand={sendMultiplexerCommand}
              primaryActionLabel={t.enterOrSwitch}
              sessions={tmuxStatus.sessions}
              title={t.tmuxSessions}
            />
          ) : null}
          {multiplexerDetailsOpen === 'zellij' && zellijStatus?.available ? (
            <MultiplexerDetailsPopover
              attachCommand={(sessionName) => `zellij attach ${shellQuote(sessionName)}`}
              copiedCommand={copiedMultiplexerCommand}
              noSessions={t.zellijNoSessions}
              onClose={() => setMultiplexerDetailsOpen(null)}
              onCopyCommand={copyMultiplexerCommand}
              onRefresh={refreshZellijStatus}
              onSendCommand={sendMultiplexerCommand}
              primaryActionLabel={t.attach}
              sessions={zellijStatus.sessions}
              title={t.zellijSessions}
            />
          ) : null}
          <section className={`disk-table ${diskExpanded ? 'is-expanded' : 'is-collapsed'}`}>
            <div className="disk-toggle">
              <span>{t.fileSystems}</span>
              <strong>{rows.length ? `${rows.length}` : '-'}</strong>
              <button className="sidebar-tool-button" onClick={() => setDiskExpanded((prev) => !prev)} type="button">
                {diskExpanded ? t.collapseSection : t.expandSection}
              </button>
            </div>
            {diskExpanded ? (
              <>
                <div className="disk-head"><span>{t.path}</span><span>{t.availableSize}</span></div>
                {rows.length ? rows.map((row) => (
                  <div className="disk-row" key={row.path}><span>{row.path}</span><span>{row.usage}</span></div>
                )) : Array.from({ length: 4 }).map((_, i) => (
                  <div className="disk-row" key={`empty-${i}`}><span></span><span></span></div>
                ))}
              </>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  )
}

function AddressLine({ label, value }: { label: string; value: string }) {
  const canCopy = value && value !== '-'
  const [copied, setCopied] = useState(false)

  return (
    <div className="address-row">
      <span>{label}</span>
      <strong
        className={`${canCopy ? 'copyable' : ''} ${copied ? 'copied' : ''}`}
        title={canCopy ? (copied ? '已复制' : `${t.copy}: ${value}`) : value}
        onClick={() => {
          if (canCopy) {
            copyText(value)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }
        }}
      >
        {copied ? '已复制' : value}
      </strong>
    </div>
  )
}

function MultiplexerPanel({
  copiedCommand,
  detectHint,
  loading,
  newCommand,
  noSessions,
  onCopyCommand,
  onOpenDetails,
  onRefresh,
  onSendCommand,
  status,
  title,
  unavailable
}: {
  copiedCommand: string | null
  detectHint: string
  loading: boolean
  newCommand: string
  noSessions: string
  onCopyCommand(command: string): void
  onOpenDetails(): void
  onRefresh(): void
  onSendCommand(command: string): void
  status: MultiplexerStatus | null
  title: string
  unavailable: string
}) {
  const sessionCount = status?.sessions.length ?? 0
  const attachedCount = status?.sessions.filter((session) => session.attached).length ?? 0

  return (
    <section className="multiplexer-panel">
      <div className="sidebar-panel-head">
        <strong>{title}</strong>
        <button className="sidebar-tool-button" onClick={onRefresh} type="button">
          {loading ? t.updating : t.refresh}
        </button>
      </div>
      {!status ? (
        <p className="sidebar-panel-note">{loading ? t.updating : detectHint}</p>
      ) : status.available ? (
        <>
          {sessionCount ? (
            <div className="multiplexer-summary">
              <span>{t.multiplexerSessionCount.replace('{count}', String(sessionCount))}</span>
              <span>{t.multiplexerAttachedCount.replace('{count}', String(attachedCount))}</span>
            </div>
          ) : (
            <p className="sidebar-panel-note">{noSessions}</p>
          )}
          <div className="multiplexer-actions">
            <button className="sidebar-tool-button" disabled={!sessionCount} onClick={onOpenDetails} type="button">
              {t.view}
            </button>
            <button className="sidebar-tool-button" onClick={() => onSendCommand(newCommand)} type="button">
              {t.new}
            </button>
            <button className="sidebar-tool-button" onClick={() => onCopyCommand(newCommand)} type="button">
              {copiedCommand === newCommand ? t.copied : t.copy}
            </button>
          </div>
        </>
      ) : (
        <p className="sidebar-panel-note">{status.error || unavailable}</p>
      )}
    </section>
  )
}

function MultiplexerDetailsPopover({
  attachCommand,
  copiedCommand,
  noSessions,
  onClose,
  onCopyCommand,
  onRefresh,
  onSendCommand,
  primaryActionLabel,
  sessions,
  title
}: {
  attachCommand(sessionName: string): string
  copiedCommand: string | null
  noSessions: string
  onClose(): void
  onCopyCommand(command: string): void
  onRefresh(): void
  onSendCommand(command: string): void
  primaryActionLabel: string
  sessions: MultiplexerSession[]
  title: string
}) {
  return (
    <section className="multiplexer-details-popover">
      <div className="multiplexer-details-head">
        <strong>{title}</strong>
        <div>
          <button className="sidebar-tool-button" onClick={onRefresh} type="button">{t.refresh}</button>
          <button className="icon-button" onClick={onClose} type="button">×</button>
        </div>
      </div>
      <div className="multiplexer-details-list scrollbar-scroll">
        {sessions.length ? sessions.map((session) => {
          const command = attachCommand(session.name)
          return (
            <div className="multiplexer-details-row" key={session.name}>
              <div>
                <strong title={session.name}>{session.name}</strong>
                {session.attached ? <span>{t.multiplexerAttached}</span> : null}
              </div>
              <button className="sidebar-tool-button" onClick={() => onSendCommand(command)} type="button">
                {primaryActionLabel}
              </button>
              <button className="sidebar-tool-button" onClick={() => onCopyCommand(command)} type="button">
                {copiedCommand === command ? t.copied : t.copy}
              </button>
            </div>
          )
        }) : (
          <div className="multiplexer-details-empty">{noSessions}</div>
        )}
      </div>
    </section>
  )
}

function Meter({ label, value, tone, caption, percent, dotTone }: { label: string; value: number; tone: string; caption: string; percent?: string; dotTone?: string }) {
  return (
    <div className="meter-group">
      <div className="meter-header">
        <span>{label}</span>
        <strong className="metric-chip-summary">
          {dotTone && <i className={`metric-dot ${dotTone}`} />}
          <span>{caption}</span>
          {percent && <span className="metric-percent">{percent}</span>}
        </strong>
      </div>
      <div className="meter-track"><i className={`meter-fill ${tone}`} style={{ width: `${value}%` }} /></div>
    </div>
  )
}

function MemoryMeter({ metrics }: { metrics?: SystemMetrics }) {
  const total = parseUsageTotal(metrics?.memoryUsage)
  const app = parseMemory(metrics?.memoryAppUsage ?? '')
  const cache = parseMemory(metrics?.memoryCacheUsage ?? '')
  const kernel = parseMemory(metrics?.memoryKernelUsage ?? '')
  const memoryTone = getMetricTone(metrics?.memoryPercent ?? 0)
  const segments = total > 0
    ? [
        { key: 'app', label: t.app, value: metrics?.memoryAppUsage ?? '-', width: Math.max(0, Math.min(100, (app / total) * 100)) },
        { key: 'cache', label: t.cacheLabel, value: metrics?.memoryCacheUsage ?? '-', width: Math.max(0, Math.min(100, (cache / total) * 100)) },
        { key: 'kernel', label: t.kernelLabel, value: metrics?.memoryKernelUsage ?? '-', width: Math.max(0, Math.min(100, (kernel / total) * 100)) }
      ].filter((segment) => parseMemory(segment.value) > 0)
    : []

  return (
    <div className="meter-group memory-meter-group">
      <div className="meter-header">
        <span>{t.memory}</span>
        <strong className="metric-chip-summary">
          <i className={`metric-dot ${memoryTone}`} />
          <span>{metrics?.memoryUsage ?? '-'}</span>
          <span className="metric-percent">{metrics ? `${metrics.memoryPercent}%` : '-'}</span>
        </strong>
      </div>
      <div className="meter-track meter-track-stacked">
        {segments.length ? segments.map((segment) => (
          <i
            className={`meter-fill stacked ${segment.key}`}
            key={segment.key}
            style={{ width: `${segment.width}%` }}
          />
        )) : <i className="meter-fill orange" style={{ width: `${metrics?.memoryPercent ?? 0}%` }} />}

        {segments.length ? (
          <div className="memory-hover-popover">
            {segments.map((segment) => (
              <div className="memory-hover-row" key={segment.key}>
                <i className={`metric-dot ${segment.key}`} />
                <span className="label">{segment.label}</span>
                <span className="value">{segment.value}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function parseUsageTotal(usage?: string) {
  if (!usage || !usage.includes('/')) return 0
  return parseMemory(usage.split('/')[1] ?? '')
}

function formatUptime(value?: string) {
  if (!value) return '-'
  if (getLocale() !== 'enUS') return value

  return value
    .replace(/(\d+)\s*天/g, '$1d')
    .replace(/(\d+)\s*小时/g, '$1h')
    .replace(/(\d+)\s*分钟/g, '$1m')
    .replace(/(\d+)\s*秒/g, '$1s')
}

function getMetricTone(percent: number) {
  if (percent >= 85) return 'status-red'
  if (percent >= 60) return 'status-yellow'
  return 'status-green'
}

function ProcessTable({ rows }: { rows: SystemMetrics['topProcesses'] }) {
  const displayRows = rows.length ? rows : Array.from({ length: 4 }).map(() => ({ memory: '', cpu: '', command: '', elapsedSeconds: 0 }))
  return (
    <div className="process-table scrollbar-scroll">
      {displayRows.map((row, i) => (
        <div className="process-row" key={rows.length ? `${row.command}-${row.memory}-${row.cpu}-${row.elapsedSeconds}` : `empty-${i}`}>
          <span>{row.memory}</span>
          <span>{row.cpu}</span>
          <span>{row.command}</span>
        </div>
      ))}
    </div>
  )
}

function buildLinePath(samples: NetworkSamplePoint[], key: 'rx' | 'tx', maxValue: number) {
  const width = 100
  const height = 100

  if (!samples.length) {
    return ''
  }

  if (samples.length === 1) {
    const y = height - (samples[0][key] / maxValue) * height
    return `M 0 ${y.toFixed(2)} L ${width} ${y.toFixed(2)}`
  }

  const points = samples.map((sample, index) => {
    const x = (index / (samples.length - 1)) * width
    const y = height - (sample[key] / maxValue) * height
    return { x, y }
  })

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`

  for (let index = 0; index < points.length - 1; index += 1) {
    const current = points[index]
    const next = points[index + 1]
    const controlX = (next.x - current.x) / 2

    path += ` C ${(current.x + controlX).toFixed(2)} ${current.y.toFixed(2)}, ${(next.x - controlX).toFixed(2)} ${next.y.toFixed(2)}, ${next.x.toFixed(2)} ${next.y.toFixed(2)}`
  }

  return path
}

function buildScrollingWindow(samples: NetworkSamplePoint[], visibleCount: number) {
  const windowSize = visibleCount + 1
  const padded = Array.from({ length: Math.max(0, windowSize - samples.length) }, () => ({ rx: 0, tx: 0 }))
  return [...padded, ...samples].slice(-windowSize)
}

function areSampleWindowsEqual(left: NetworkSamplePoint[], right: NetworkSamplePoint[]) {
  if (left === right) {
    return true
  }
  if (left.length !== right.length) {
    return false
  }

  for (let index = 0; index < left.length; index += 1) {
    if (left[index]?.rx !== right[index]?.rx || left[index]?.tx !== right[index]?.tx) {
      return false
    }
  }

  return true
}

function formatTrafficLabel(value: number) {
  if (value >= 1024 * 1024) {
    return `${(value / 1024 / 1024).toFixed(value >= 10 * 1024 * 1024 ? 0 : 1)}M`
  }
  if (value >= 1024) {
    return `${Math.round(value / 1024)}K`
  }
  return `${Math.round(value)}B`
}

function NetworkPanel({ metrics }: { metrics?: SystemMetrics }) {
  const visibleSampleCount = 64
  const chartStep = 100 / Math.max(1, visibleSampleCount - 1)
  const [selectedInterface, setSelectedInterface] = useState(metrics?.activeNetworkInterface ?? '')
  const interfaceOptions = metrics?.networkInterfaces.length ? metrics.networkInterfaces : ['-']
  const currentRates = metrics?.networkRatesByInterface?.[selectedInterface] ?? metrics?.networkRates
  const rawSamples = metrics?.networkSamplesByInterface?.[selectedInterface]?.length
    ? metrics.networkSamplesByInterface[selectedInterface]
    : metrics?.networkSamples.length
      ? metrics.networkSamples
      : []
  const samples = useMemo(() => buildScrollingWindow(rawSamples, visibleSampleCount), [rawSamples])
  const [displaySamples, setDisplaySamples] = useState(samples)
  const [chartOffset, setChartOffset] = useState(-chartStep)
  const animationFrameRef = useRef<number | null>(null)
  const previousInterfaceRef = useRef(selectedInterface)
  const previousLastSampleRef = useRef(rawSamples.at(-1))
  const previousSampleCountRef = useRef(rawSamples.length)

  const activityValues = displaySamples.map((sample) => Math.max(sample.rx, sample.tx))
  const maxValue = Math.max(...activityValues, 1)
  const txPath = buildLinePath(displaySamples, 'tx', maxValue)
  const rxPath = buildLinePath(displaySamples, 'rx', maxValue)
  const chartScale = [maxValue, maxValue * 0.66, maxValue * 0.33]

  useEffect(() => {
    if (!interfaceOptions.includes(selectedInterface)) {
      setSelectedInterface(metrics?.activeNetworkInterface ?? interfaceOptions[0] ?? '')
    }
  }, [interfaceOptions, metrics?.activeNetworkInterface, selectedInterface])

  useEffect(() => {
    const interfaceChanged = previousInterfaceRef.current !== selectedInterface
    previousInterfaceRef.current = selectedInterface
    const latestSample = rawSamples.at(-1)
    const previousLastSample = previousLastSampleRef.current
    const sampleAdvanced = previousSampleCountRef.current !== rawSamples.length
      || previousLastSample?.rx !== latestSample?.rx
      || previousLastSample?.tx !== latestSample?.tx

    previousLastSampleRef.current = latestSample
    previousSampleCountRef.current = rawSamples.length

    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }

    if (interfaceChanged) {
      setDisplaySamples((current) => areSampleWindowsEqual(current, samples) ? current : samples)
      setChartOffset(-chartStep)
      return
    }

    if (!sampleAdvanced) {
      setDisplaySamples((current) => areSampleWindowsEqual(current, samples) ? current : samples)
      setChartOffset((current) => current === -chartStep ? current : -chartStep)
      return
    }

    const startTime = performance.now()
    const duration = 420

    setDisplaySamples((current) => areSampleWindowsEqual(current, samples) ? current : samples)
    setChartOffset((current) => current === 0 ? current : 0)

    const animate = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setChartOffset(-chartStep * eased)

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(animate)
      } else {
        animationFrameRef.current = null
      }
    }

    animationFrameRef.current = requestAnimationFrame(animate)

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current)
        animationFrameRef.current = null
      }
    }
  }, [samples, selectedInterface])

  return (
    <>
      <div className="network-panel">
        <div className="network-rates">
          <span className="network-rate up">
            <i>↑</i>
            <strong>{currentRates?.tx ?? '0B'}</strong>
          </span>
          <span className="network-rate down">
            <i>↓</i>
            <strong>{currentRates?.rx ?? '0B'}</strong>
          </span>
        </div>
        <select
          className="network-select"
          value={selectedInterface}
          onChange={(event) => setSelectedInterface(event.target.value)}
        >
          {interfaceOptions.map((name) => (
            <option key={name} value={name}>{name === 'all' ? t.total : name}</option>
          ))}
        </select>
      </div>
      <div className="network-history">
        <div className="network-scale">
          {chartScale.map((value) => (
            <span key={value}>{formatTrafficLabel(value)}</span>
          ))}
        </div>
        <div className="grid-chart">
          <svg aria-label="Network history chart" className="network-chart-svg" preserveAspectRatio="none" viewBox="0 0 100 100">
            <path className="network-guide major" d="M 0 12 H 100" />
            <path className="network-guide minor" d="M 0 44 H 100" />
            <path className="network-guide minor" d="M 0 76 H 100" />
            <g transform={`translate(${chartOffset} 0)`}>
              <path className="network-path tx-path" d={txPath} />
              <path className="network-path rx-path" d={rxPath} />
            </g>
          </svg>
        </div>
      </div>
    </>
  )
}
