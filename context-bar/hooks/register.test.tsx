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

test('a light context shows its label, bar, percent and size on one line', async ($, on) => {
  on('session.usage', startWith(23, 46_000))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /^Contexto$/ }))?.text).toBe('Contexto')
    // 23 % of 10 cells is 2 filled, 8 empty.
    expect((await ui.find({ type: 'Text', text: /^▰{2}$/ }))?.props.color).toBe('accent')
    expect((await ui.find({ type: 'Text', text: /^▱{8}$/ }))?.props.dimColor).toBe(true)
    expect((await ui.find({ type: 'Text', text: /%/ }))?.text).toBe('23 %')
    expect((await ui.find({ type: 'Text', text: /46k/ }))?.text).toBe('46k de 200k')
    await ui.unmount()
  }
})

test('a full context advises a new chat in the danger role', async ($, on) => {
  on('session.usage', startWith(81, 162_000))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  // 81 % of 10 cells is 8 filled.
  expect((await ui.find({ type: 'Text', text: /^▰{8}$/ }))?.props.color).toBe('danger')
  expect((await ui.find({ type: 'Text', text: /abre un chat nuevo/ }))?.text).toBe('162k de 200k · abre un chat nuevo')
  await ui.unmount()
})
