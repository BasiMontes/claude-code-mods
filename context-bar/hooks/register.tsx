import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, SessionContextUsage } from 'claude-code'

import type { ContextFill } from '../types'

// Change the tag when ContextFill's fields change: a reload keeps old values.
const fill = atom({ plugin: 'context-bar', key: 'fill' } as const, { window: 0 }, {
  shape: 'fill-1',
})
const hasDraft = atom({ plugin: 'context-bar', key: 'hasDraft' } as const, false)

// Rule-of-thumb thresholds: a long thread re-sends its whole history on every
// request, so past three quarters a fresh chat (or a handoff) is the cheaper path.
const WARN_AT = 50
const NEW_CHAT_AT = 75

// Same columns as usage-meter, so the two bands line up.
const LABEL_CELLS = 9
// Shorter than the label and percent columns allow: a glyph draws wider than one cell,
// so a longer bar ran into the percent text.
const BAR_CELLS = 8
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

// Puts "/mejorar <idea>" in the box so the person sends it; the command does the rewrite.
async function askCommand($: EngineInterface): Promise<void> {
  const { text } = await $.prompt.read()
  const idea = text.trim().replace(/^\/mejorar\s*/, '')
  if (idea === '') {
    $.ui.toast('Escribe primero una idea en el cuadro del prompt')

    return
  }
  await $.prompt.fill({ text: `/mejorar ${idea}`, mode: 'replace' })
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

  on('prompt.change', async ($, e, next) => {
    const hasText = e.text.trim() !== ''
    if ((await read($, hasDraft)) !== hasText) {
      await update($, hasDraft, () => hasText)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const f = await read($, fill)
    const percent = percentOf(f)
    const draft = await read($, hasDraft)
    if (e.props.hasSurvey || (percent === undefined && !draft)) {
      return next(e)
    }
    const { Box, Button, Text } = $.ui.resolve(e)
    const role = percent === undefined ? undefined : fillRole(percent)
    const filled =
      percent === undefined ? 0 : Math.round((Math.min(100, Math.max(0, percent)) / 100) * BAR_CELLS)
    const size = f.tokens === undefined ? undefined : `${tokens(f.tokens)} de ${tokens(f.window)}`
    const advice =
      percent === undefined
        ? undefined
        : percent >= NEW_CHAT_AT
          ? 'abre un chat nuevo'
          : percent >= WARN_AT
            ? 'piensa en cerrar este hilo'
            : undefined
    const detail = [size, advice].filter(part => part !== undefined).join(' · ')

    return (
      <Box flexDirection="column">
        {percent !== undefined && (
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
        )}
        {draft && <Button key="mejorar" label="Mejorar Prompt" onPress={() => askCommand($)} />}
      </Box>
    )
  })
}
