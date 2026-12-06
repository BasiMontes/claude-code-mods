import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionContextUsage } from 'claude-code'

import type { ContextFill } from '../types'

// Change the tag when ContextFill's fields change: a reload keeps old values.
const fill = atom({ plugin: 'context-bar', key: 'fill' } as const, { window: 0 }, {
  shape: 'fill-1',
})

// Rule-of-thumb thresholds: a long thread re-sends its whole history on every
// request, so past three quarters a fresh chat (or a handoff) is the cheaper path.
const WARN_AT = 50
const NEW_CHAT_AT = 75

// Same columns as usage-meter, so the two bands line up.
const LABEL_CELLS = 9
const BAR_CELLS = 10
const PERCENT_CELLS = 6
const FILLED = '▰'
const EMPTY = '▱'

type Role = 'accent' | 'warning' | 'danger'

// Theme roles only: the app sets their colors and their contrast in each mode.
function fillRole(percent: number): Role {
  if (percent >= NEW_CHAT_AT) {
    return 'danger'
  }

  return percent >= WARN_AT ? 'warning' : 'accent'
}

let hasWarned = false

function tokens(n: number): string {
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  }

  return n >= 1000 ? `${Math.round(n / 1000)}k` : String(n)
}

function toFill({ tokens: used, window, percent }: SessionContextUsage): ContextFill {
  return { tokens: used, window, percent }
}

function percentOf(f: ContextFill): number | undefined {
  if (f.percent !== undefined) {
    return f.percent
  }
  if (f.tokens === undefined || f.window === 0) {
    return undefined
  }

  return Math.round((f.tokens / f.window) * 100)
}

function warn($: EngineInterface, f: ContextFill): void {
  const percent = percentOf(f)
  if (percent === undefined) {
    return
  }
  if (percent < NEW_CHAT_AT) {
    hasWarned = false

    return
  }
  if (!hasWarned) {
    hasWarned = true
    $.ui.toast(`Contexto al ${percent} %: te conviene abrir un chat nuevo o hacer un relevo`)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const usage = await $.session.usage()
    await update($, fill, () => toFill(usage.context))

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('context')) {
      const f = toFill(e.context)
      await update($, fill, () => f)
      warn($, f)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const f = await read($, fill)
    const percent = percentOf(f)
    if (e.props.hasSurvey || percent === undefined) {
      return next(e)
    }
    const { Box, Text } = $.ui.resolve(e)
    const role = fillRole(percent)
    const filled = Math.round((Math.min(100, Math.max(0, percent)) / 100) * BAR_CELLS)
    const size = f.tokens === undefined ? undefined : `${tokens(f.tokens)} de ${tokens(f.window)}`
    const advice =
      percent >= NEW_CHAT_AT ? 'abre un chat nuevo' : percent >= WARN_AT ? 'piensa en cerrar este hilo' : undefined
    const detail = [size, advice].filter(part => part !== undefined).join(' · ')

    return (
      <Box gap={1} alignItems="center">
        <Box width={LABEL_CELLS}>
          <Text>Contexto</Text>
        </Box>
        <Box width={BAR_CELLS} flexDirection="row">
          <Text color={role}>{FILLED.repeat(filled)}</Text>
          <Text dimColor>{EMPTY.repeat(BAR_CELLS - filled)}</Text>
        </Box>
        <Box width={PERCENT_CELLS} justifyContent="flex-end">
          <Text tabular color={role}>
            {percent} %
          </Text>
        </Box>
        {detail !== '' && <Text dimColor>{detail}</Text>}
      </Box>
    )
  })
}
