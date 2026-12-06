import { atom, read, update } from 'claude-code'
import type { AgentInfo, EngineInterface, Register } from 'claude-code'

import type { AgentRow } from '../types'

const PANE = 'mission-control'
const TITLE = 'Mission control'
const POLL_MS = 2000
const MAX_ROWS = 30
const ACTIVE = new Set(['pending', 'running', 'waiting'])

// Change the tag when AgentRow's fields change: a reload keeps old values.
const agents = atom({ plugin: 'mission-control', key: 'agents' } as const, [], {
  shape: 'agents-1',
})
const now = atom({ plugin: 'mission-control', key: 'now' } as const, 0)

// Rows seen this session, kept after the engine drops an agent from its list.
const known = new Map<string, AgentRow>()
let isAnyRunning = false
let isOpened = false

function toRow(a: AgentInfo): AgentRow {
  return {
    id: a.id,
    description: a.description,
    type: a.type,
    status: a.status,
    model: a.model,
    startTime: a.startTime,
    tokenCount: a.tokenCount,
    label: a.label,
  }
}

function modelName(model: string | undefined): string | undefined {
  const family = model?.match(/haiku|sonnet|opus|fable/i)?.[0]

  return family === undefined ? model : family.charAt(0).toUpperCase() + family.slice(1).toLowerCase()
}

function elapsed(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000))
  const minutes = Math.floor(seconds / 60)

  return minutes > 0 ? `${minutes} min ${seconds % 60} s` : `${seconds} s`
}

function tokens(n: number): string {
  return n >= 1000 ? `${Math.round(n / 1000)}k tokens` : `${n} tokens`
}

function glyph(status: string): string {
  if (ACTIVE.has(status)) {
    return '●'
  }
  if (status === 'completed') {
    return '✓'
  }

  return status === 'failed' || status === 'killed' ? '✗' : '◌'
}

function glyphColor(status: string): 'suggestion' | 'success' | 'error' | undefined {
  if (ACTIVE.has(status)) {
    return 'suggestion'
  }
  if (status === 'completed') {
    return 'success'
  }

  return status === 'failed' || status === 'killed' ? 'error' : undefined
}

function meta(row: AgentRow, at: number): string {
  const parts = [row.type, modelName(row.model)]
  if (ACTIVE.has(row.status) && at > 0) {
    parts.push(elapsed(at - row.startTime))
  }
  if (row.tokenCount > 0) {
    parts.push(tokens(row.tokenCount))
  }

  return parts.filter(part => part !== undefined && part !== '').join(' · ')
}

async function refresh($: EngineInterface): Promise<void> {
  const live = await $.agent.list()
  const liveIds = new Set(live.map(a => a.id))
  for (const a of live) {
    known.set(a.id, toRow(a))
  }
  // An agent the engine no longer lists has ended, whatever it last said.
  for (const [id, row] of known) {
    if (!liveIds.has(id) && ACTIVE.has(row.status)) {
      known.set(id, { ...row, status: 'completed' })
    }
  }
  const rows = [...known.values()].sort((a, b) => a.startTime - b.startTime).slice(-MAX_ROWS)
  for (const id of known.keys()) {
    if (!rows.some(row => row.id === id)) {
      known.delete(id)
    }
  }
  isAnyRunning = rows.some(row => ACTIVE.has(row.status))
  const current = await read($, agents)
  if (JSON.stringify(current) !== JSON.stringify(rows)) {
    await update($, agents, () => rows)
  }
  const at = await $.clock.now()
  await update($, now, () => at)
}

async function openPane($: EngineInterface): Promise<void> {
  isOpened = true
  await $.ui.open({ id: PANE, title: TITLE })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'mission-control',
      description: 'Open the live pane of subagents',
    })
    $.clock.every(POLL_MS, () => {
      if (isAnyRunning) {
        void refresh($)
      }
    })
    await refresh($)

    return next(e)
  })

  on('command.run', { command: 'mission-control' }, async $ => {
    await refresh($)
    await openPane($)

    return { text: 'Mission control abierto.', isTextDisplayOnly: true }
  })

  on('agent.spawn', async ($, e, next) => {
    const spawned = await next(e)
    isAnyRunning = true
    if (!isOpened) {
      void openPane($)
    }

    return spawned
  })

  on('agent.report', async ($, e, next) => {
    const delivered = await next(e)
    $.clock.after(0, () => {
      void refresh($)
    })

    return delivered
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const rows = await read($, agents)
    const at = await read($, now)
    if (rows.length === 0) {
      return (
        <Box flexDirection="column">
          <Text dimColor>Sin agentes todavía.</Text>
          <Text dimColor>Cuando Claude lance subagentes, aparecerán aquí en tiempo real.</Text>
        </Box>
      )
    }
    const running = rows.filter(row => ACTIVE.has(row.status)).length

    return (
      <Box flexDirection="column">
        <Text bold>
          {running} en marcha · {rows.length - running} terminados
        </Text>
        {[...rows].reverse().map(row => (
          <Box flexDirection="column" marginTop={1}>
            <Text color={glyphColor(row.status)} wrap="truncate-end">
              {glyph(row.status)} {row.description}
            </Text>
            <Text dimColor wrap="truncate-end">
              {'  '}
              {meta(row, at)}
            </Text>
            {row.label !== row.description && (
              <Text dimColor maxLines={2}>
                {'  '}
                {row.label}
              </Text>
            )}
          </Box>
        ))}
      </Box>
    )
  })
}
