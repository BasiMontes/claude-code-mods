import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'context-bar',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 3,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 3 },
    view: {},
  },
} as const

function startWith(percent: number, tokens: number) {
  return () => ({
    value: { startedAt: 0, context: { tokens, window: 200_000, percent }, rateLimits: [] },
  })
}

test('a light context shows its fill and size', async ($, on) => {
  on('session.usage', startWith(23, 46_000))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text' }))?.text).toBe('Contexto ▰▰▱▱▱▱▱▱▱▱ 23 % (46k de 200k)')
    await ui.unmount()
  }
})

test('a full context advises a new chat', async ($, on) => {
  on('session.usage', startWith(81, 162_000))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toContain('abre un chat nuevo')
  await ui.unmount()
})
