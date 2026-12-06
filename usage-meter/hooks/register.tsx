import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionRateLimit } from 'claude-code'

import type { RateWindow } from '../types'

// Change the tag when RateWindow's fields change: a reload keeps old values.
const windows = atom({ plugin: 'usage-meter', key: 'windows' } as const, [], {
  shape: 'windows-1',
})
const now = atom({ plugin: 'usage-meter', key: 'now' } as const, 0)

const LABELS: Record<string, string> = {
  five_hour: '5 h',
  seven_day: '7 días',
  spend_limit: 'gasto',
}
const ORDER = ['five_hour', 'seven_day', 'spend_limit']
const WARN_AT = 70
const ALERT_AT = 90
const BAR_CELLS = 10
const TICK_MS = 60_000

function bar(percent: number): string {
  const filled = Math.max(0, Math.min(BAR_CELLS, Math.round((percent / 100) * BAR_CELLS)))

  return '▰'.repeat(filled) + '▱'.repeat(BAR_CELLS - filled)
}

function untilReset(resetsAt: string | undefined, at: number): string | undefined {
  if (resetsAt === undefined || at === 0) {
    return undefined
  }
  const ms = Date.parse(resetsAt) - at
  if (!Number.isFinite(ms)) {
    return undefined
  }
  if (ms <= 0) {
    return 'se reinicia ya'
  }
  const minutes = Math.ceil(ms / 60_000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const rest = minutes % 60
  if (days > 0) {
    return `reinicio en ${days} d ${hours} h`
  }

  return hours > 0 ? `reinicio en ${hours} h ${rest} min` : `reinicio en ${rest} min`
}

function toWindows(limits: readonly SessionRateLimit[]): RateWindow[] {
  return limits
    .map(({ kind, percentUsed, resetsAt }) => ({ kind, percentUsed, resetsAt }))
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
}

// Thresholds already announced, per window and reset time.
const announced = new Set<string>()

function announce($: EngineInterface, list: RateWindow[]): void {
  for (const w of list) {
    const threshold = w.percentUsed >= ALERT_AT ? ALERT_AT : w.percentUsed >= WARN_AT ? WARN_AT : 0
    const id = `${w.kind}:${w.resetsAt ?? ''}:${threshold}`
    if (threshold === 0 || announced.has(id)) {
      continue
    }
    announced.add(id)
    $.ui.toast(`Llevas el ${w.percentUsed} % de tu ventana de ${LABELS[w.kind] ?? w.kind}`)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const usage = await $.session.usage()
    const at = await $.clock.now()
    await update($, windows, () => toWindows(usage.rateLimits))
    await update($, now, () => at)
    $.clock.every(TICK_MS, () => {
      void $.clock.now().then(t => update($, now, () => t))
    })

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits')) {
      const list = toWindows(e.rateLimits)
      const at = await $.clock.now()
      await update($, windows, () => list)
      await update($, now, () => at)
      announce($, list)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const list = await read($, windows)
    if (e.props.hasSurvey || list.length === 0) {
      return next(e)
    }
    const at = await read($, now)
    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box>
        <Text dimColor>Uso </Text>
        {list.map((w, i) => {
          const reset = untilReset(w.resetsAt, at)
          const color = w.percentUsed >= ALERT_AT ? 'error' : w.percentUsed >= WARN_AT ? 'warning' : undefined

          return (
            <Text color={color} dimColor={color === undefined}>
              {i > 0 ? '  ·  ' : ''}
              {LABELS[w.kind] ?? w.kind} {bar(w.percentUsed)} {w.percentUsed} %
              {reset === undefined ? '' : ` · ${reset}`}
            </Text>
          )
        })}
      </Box>
    )
  })
}
