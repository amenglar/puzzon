import { useEffect, useState } from 'react'
import type { UiPreferences } from '@termdock/core'
import type { AppLocale } from '../../i18n'
import { t } from '../../i18n'
import type { ThemeMode } from '../../hooks/useThemeMode'

const TERMINAL_FONT_SIZE_MIN = 9
const TERMINAL_FONT_SIZE_MAX = 28
const DEFAULT_TERMINAL_FONT_FAMILY = '"SF Mono", Menlo, Consolas, monospace'
const DEFAULT_TERMINAL_FONT_SIZE = 13

function normalizeFontSize(value: number) {
  if (!Number.isFinite(value)) {
    return DEFAULT_TERMINAL_FONT_SIZE
  }

  return Math.min(TERMINAL_FONT_SIZE_MAX, Math.max(TERMINAL_FONT_SIZE_MIN, Math.round(value)))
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
  onSave(input: Pick<UiPreferences, 'terminalFontFamily' | 'terminalFontSize'>): void
  onSetLocale(locale: AppLocale): void
  onSetTheme(theme: ThemeMode): void
}) {
  const [terminalFontFamily, setTerminalFontFamily] = useState(preferences.terminalFontFamily)
  const [terminalFontSize, setTerminalFontSize] = useState(preferences.terminalFontSize)

  useEffect(() => {
    setTerminalFontFamily(preferences.terminalFontFamily)
    setTerminalFontSize(preferences.terminalFontSize)
  }, [preferences.terminalFontFamily, preferences.terminalFontSize])

  const canSave = terminalFontFamily.trim() !== preferences.terminalFontFamily
    || normalizeFontSize(terminalFontSize) !== preferences.terminalFontSize

  const save = () => {
    onSave({
      terminalFontFamily: terminalFontFamily.trim() || DEFAULT_TERMINAL_FONT_FAMILY,
      terminalFontSize: normalizeFontSize(terminalFontSize)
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
              <span>{t.terminalFontFamily}</span>
              <input
                value={terminalFontFamily}
                onChange={(event) => setTerminalFontFamily(event.target.value)}
              />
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
            }}
            type="button"
          >
            {t.resetTerminalFont}
          </button>
          <button className="flat-button" onClick={onClose} type="button">{t.cancel}</button>
          <button className="primary-button" disabled={!canSave} onClick={save} type="button">{t.save}</button>
        </div>
      </div>
    </div>
  )
}
