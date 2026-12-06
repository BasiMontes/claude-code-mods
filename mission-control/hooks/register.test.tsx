import type { AgentInfo } from 'claude-code'
import { expect, test } from 'claude-code/testing'

const NOW = 1_800_000_000_000

const PANE = {
  plugin: 'mission-control',
  component: 'Pane',
  requestId: 'mission-control',
  props: {
    title: 'Mission control',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

const AGENT: AgentInfo = {
  id: 'a1',
  description: 'Find lodash imports',
  type: 'general-purpose',
  status: 'running',
  kind: 'local_agent',
  taskStatus: 'running',
  label: 'Reading src/utils',
  startTime: NOW - 75_000,
  cwd: '/',
  model: 'claude-haiku-5-5',
  tokenCount: 12_400,
  tokenSamples: [12_400],
  hasRow: true,
} as const

test('the pane lists a running subagent with its model, time and tokens', async ($, on) => {
  on('command.register', () => ({ value: { command: 'mission-control' } }))
  on('agent.list', () => ({ value: [AGENT] }))
  on('clock.now', () => ({ value: NOW }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /en marcha/ }))?.text).toBe('1 en marcha · 0 terminados')
    expect((await ui.find({ type: 'Text', text: /lodash/ }))?.text).toBe('● Find lodash imports')
    expect((await ui.find({ type: 'Text', text: /Haiku/ }))?.text).toBe('  general-purpose · Haiku · 1 min 15 s · 12k tokens')
    expect((await ui.find({ type: 'Text', text: /Reading/ }))?.text).toBe('  Reading src/utils')
    await ui.unmount()
  }
})

test('with no subagents the pane says so', async ($) => {
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('Sin agentes todavía.')
  await ui.unmount()
})
