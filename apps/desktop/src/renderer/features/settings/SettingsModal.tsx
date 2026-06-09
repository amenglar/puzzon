import { useEffect, useState } from 'react'
import type { TerminalColorScheme, UiPreferences } from '@termdock/core'
import type { AppLocale } from '../../i18n'
import { t } from '../../i18n'
import type { ThemeMode } from '../../hooks/useThemeMode'

const TERMINAL_FONT_SIZE_MIN = 9
const TERMINAL_FONT_SIZE_MAX = 28
const DEFAULT_TERMINAL_FONT_FAMILY = '"SF Mono", Menlo, Consolas, monospace'
const DEFAULT_TERMINAL_FONT_SIZE = 13
const DEFAULT_TERMINAL_COLOR_SCHEME: TerminalColorScheme = 'termdock'
const FONT_DETECTION_TEXT = 'TermDock_MWmw_0123456789'
const TERMINAL_COLOR_SCHEME_OPTIONS: Array<{ label: string; value: TerminalColorScheme }> = [
  { label: 'TermDock', value: 'termdock' },
  { label: 'Solarized Dark', value: 'solarized-dark' },
  { label: 'Dracula', value: 'dracula' },
  { label: 'One Dark', value: 'one-dark' },
  { label: 'Gruvbox Dark', value: 'gruvbox-dark' },
  { label: 'Nord', value: 'nord' }
]
const TERMINAL_FONT_CANDIDATES = [
  { label: 'System Mono', value: DEFAULT_TERMINAL_FONT_FAMILY, family: 'SF Mono' },
  { label: 'SF Mono', value: '"SF Mono", Menlo, Consolas, monospace', family: 'SF Mono' },
  { label: 'Menlo', value: 'Menlo, "SF Mono", Consolas, monospace', family: 'Menlo' },
  { label: 'Monaco', value: 'Monaco, "SF Mono", Consolas, monospace', family: 'Monaco' },
  { label: 'Consolas', value: 'Consolas, "Cascadia Mono", monospace', family: 'Consolas' },
  { label: 'Cascadia Mono', value: '"Cascadia Mono", Consolas, monospace', family: 'Cascadia Mono' },
  { label: 'Cascadia Code', value: '"Cascadia Code", "Cascadia Mono", Consolas, monospace', family: 'Cascadia Code' },
  { label: 'JetBrains Mono', value: '"JetBrains Mono", "SF Mono", Consolas, monospace', family: 'JetBrains Mono' },
  { label: 'Fira Code', value: '"Fira Code", "SF Mono", Consolas, monospace', family: 'Fira Code' },
  { label: 'Fira Mono', value: '"Fira Mono", "SF Mono", Consolas, monospace', family: 'Fira Mono' },
  { label: 'Source Code Pro', value: '"Source Code Pro", "SF Mono", Consolas, monospace', family: 'Source Code Pro' },
  { label: 'Roboto Mono', value: '"Roboto Mono", "SF Mono", Consolas, monospace', family: 'Roboto Mono' },
  { label: 'Ubuntu Mono', value: '"Ubuntu Mono", "SF Mono", Consolas, monospace', family: 'Ubuntu Mono' },
  { label: 'DejaVu Sans Mono', value: '"DejaVu Sans Mono", "SF Mono", Consolas, monospace', family: 'DejaVu Sans Mono' },
  { label: 'Liberation Mono', value: '"Liberation Mono", "SF Mono", Consolas, monospace', family: 'Liberation Mono' },
  { label: 'Iosevka', value: 'Iosevka, "SF Mono", Consolas, monospace', family: 'Iosevka' },
  { label: 'Hack', value: 'Hack, "SF Mono", Consolas, monospace', family: 'Hack' },
  { label: 'Monospace', value: 'monospace', family: 'monospace' }
]

function normalizeFontSize(value: number) {
  if (!Number.isFinite(value)) {
    return DEFAULT_TERMINAL_FONT_SIZE
  }

  return Math.min(TERMINAL_FONT_SIZE_MAX, Math.max(TERMINAL_FONT_SIZE_MIN, Math.round(value)))
}

function quoteFontFamily(family: string) {
  return family === 'monospace' ? family : `"${family.replace(/"/g, '')}"`
}

function canRenderFontFamily(family: string) {
  if (family === 'monospace') {
    return true
  }

  if (typeof document === 'undefined') {
    return true
  }

  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) {
    return true
  }

  context.font = '13px monospace'
  const fallbackWidth = context.measureText(FONT_DETECTION_TEXT).width
  context.font = `13px ${quoteFontFamily(family)}, monospace`
  const candidateWidth = context.measureText(FONT_DETECTION_TEXT).width

  return Math.abs(candidateWidth - fallbackWidth) > 0.1
}

function uniqueFontOptions(options: Array<{ label: string; value: string; family: string }>) {
  const seen = new Set<string>()
  return options.filter((option) => {
    if (seen.has(option.value)) {
      return false
    }
    seen.add(option.value)
    return true
  })
}

function getAvailableTerminalFonts(currentValue: string) {
  const detected = TERMINAL_FONT_CANDIDATES.filter((option) => canRenderFontFamily(option.family))
  const currentOption = currentValue.trim() && !detected.some((option) => option.value === currentValue.trim())
    ? [{ label: `${t.currentFontOption}: ${currentValue.trim()}`, value: currentValue.trim(), family: currentValue.trim() }]
    : []

  return uniqueFontOptions([
    ...currentOption,
    ...detected,
    { label: 'Monospace', value: 'monospace', family: 'monospace' }
  ])
}

export function SettingsModal({
  locale,
  preferences,
  theme,
  onClose,
  onSave,
  onSetLocale,
  onSetTheme
}: {
  locale: AppLocale
  preferences: UiPreferences
  theme: ThemeMode
  onClose(): void
  onSave(input: Pick<UiPreferences, 'terminalFontFamily' | 'terminalFontSize' | 'terminalColorScheme'>): void
  onSetLocale(locale: AppLocale): void
  onSetTheme(theme: ThemeMode): void
}) {
  const [terminalFontFamily, setTerminalFontFamily] = useState(preferences.terminalFontFamily)
  const [terminalFontSize, setTerminalFontSize] = useState(preferences.terminalFontSize)
  const [terminalColorScheme, setTerminalColorScheme] = useState<TerminalColorScheme>(preferences.terminalColorScheme)
  const [terminalFontOptions, setTerminalFontOptions] = useState(() => getAvailableTerminalFonts(preferences.terminalFontFamily))

  useEffect(() => {
    setTerminalFontFamily(preferences.terminalFontFamily)
    setTerminalFontSize(preferences.terminalFontSize)
    setTerminalColorScheme(preferences.terminalColorScheme)
    setTerminalFontOptions(getAvailableTerminalFonts(preferences.terminalFontFamily))
  }, [preferences.terminalColorScheme, preferences.terminalFontFamily, preferences.terminalFontSize])

  const canSave = terminalFontFamily.trim() !== preferences.terminalFontFamily
    || normalizeFontSize(terminalFontSize) !== preferences.terminalFontSize
    || terminalColorScheme !== preferences.terminalColorScheme

  const save = () => {
    onSave({
      terminalFontFamily: terminalFontFamily.trim() || DEFAULT_TERMINAL_FONT_FAMILY,
      terminalFontSize: normalizeFontSize(terminalFontSize),
      terminalColorScheme
    })
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card settings-modal" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <span>{t.settings}</span>
          <button aria-label={t.close} className="flat-button compact" onClick={onClose} type="button">×</button>
        </div>

        <div className="settings-sections">
          <section className="settings-section">
            <header>
              <strong>{t.appearanceSettings}</strong>
            </header>
            <div className="settings-segmented" role="group" aria-label={t.theme}>
              <button className={theme === 'default-dark' ? 'active' : ''} onClick={() => onSetTheme('default-dark')} type="button">
                {t.defaultDark}
              </button>
              <button className={theme === 'default-light' ? 'active' : ''} onClick={() => onSetTheme('default-light')} type="button">
                {t.defaultLight}
              </button>
            </div>
          </section>

          <section className="settings-section">
            <header>
              <strong>{t.languageSettings}</strong>
            </header>
            <div className="settings-segmented" role="group" aria-label={t.languageSettings}>
              <button className={locale === 'zhCN' ? 'active' : ''} onClick={() => onSetLocale('zhCN')} type="button">
                简体中文
              </button>
              <button className={locale === 'enUS' ? 'active' : ''} onClick={() => onSetLocale('enUS')} type="button">
                English
              </button>
            </div>
          </section>

          <section className="settings-section">
            <header>
              <strong>{t.terminalSettings}</strong>
              <small>{t.terminalShortcutHint}</small>
            </header>
            <label className="settings-field">
              <span>{t.terminalColorScheme}</span>
              <select
                value={terminalColorScheme}
                onChange={(event) => setTerminalColorScheme(event.target.value as TerminalColorScheme)}
              >
                {TERMINAL_COLOR_SCHEME_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <p className="settings-hint">{t.terminalColorSchemeHint}</p>
            <label className="settings-field">
              <span>{t.terminalFontFamily}</span>
              <select
                value={terminalFontFamily}
                onChange={(event) => setTerminalFontFamily(event.target.value)}
              >
                {terminalFontOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <label className="settings-field">
              <span>{t.terminalFontSize}</span>
              <div className="settings-font-size-control">
                <button
                  aria-label={t.decreaseTerminalFontSize}
                  className="flat-button compact"
                  onClick={() => setTerminalFontSize((prev) => normalizeFontSize(prev - 1))}
                  type="button"
                >
                  −
                </button>
                <input
                  aria-label={t.terminalFontSize}
                  max={TERMINAL_FONT_SIZE_MAX}
                  min={TERMINAL_FONT_SIZE_MIN}
                  type="number"
                  value={terminalFontSize}
                  onChange={(event) => setTerminalFontSize(normalizeFontSize(Number(event.target.value)))}
                />
                <button
                  aria-label={t.increaseTerminalFontSize}
                  className="flat-button compact"
                  onClick={() => setTerminalFontSize((prev) => normalizeFontSize(prev + 1))}
                  type="button"
                >
                  +
                </button>
              </div>
            </label>
            <input
              aria-label={t.terminalFontSize}
              className="settings-range"
              max={TERMINAL_FONT_SIZE_MAX}
              min={TERMINAL_FONT_SIZE_MIN}
              type="range"
              value={terminalFontSize}
              onChange={(event) => setTerminalFontSize(normalizeFontSize(Number(event.target.value)))}
            />
            <div
              className="settings-terminal-preview"
              style={{
                fontFamily: terminalFontFamily.trim() || DEFAULT_TERMINAL_FONT_FAMILY,
                fontSize: `${normalizeFontSize(terminalFontSize)}px`
              }}
            >
              ssh user@host:~$ termdock --version
            </div>
          </section>
        </div>

        <div className="form-actions settings-actions">
          <button
            className="flat-button"
            onClick={() => {
              setTerminalFontFamily(DEFAULT_TERMINAL_FONT_FAMILY)
              setTerminalFontSize(DEFAULT_TERMINAL_FONT_SIZE)
              setTerminalColorScheme(DEFAULT_TERMINAL_COLOR_SCHEME)
            }}
            type="button"
          >
            {t.resetTerminalSettings}
          </button>
          <button className="flat-button" onClick={onClose} type="button">{t.cancel}</button>
          <button className="primary-button" disabled={!canSave} onClick={save} type="button">{t.save}</button>
        </div>
      </div>
    </div>
  )
}
