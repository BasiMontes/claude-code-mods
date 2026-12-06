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
    // 23 % of 8 cells is 2 filled, 6 empty.
    expect((await ui.find({ type: 'Text', text: /^▰{2}$/ }))?.props.color).toBe('accent')
    expect((await ui.find({ type: 'Text', text: /^▱{6}$/ }))?.props.dimColor).toBe(true)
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
  // 81 % of 8 cells is 6 filled.
  expect((await ui.find({ type: 'Text', text: /^▰{6}$/ }))?.props.color).toBe('danger')
  expect((await ui.find({ type: 'Text', text: /abre un chat nuevo/ }))?.text).toBe('162k de 200k · abre un chat nuevo')
  await ui.unmount()
})

test('the context bar offers Mejorar Prompt, which writes /mejorar with the draft', async ($, on) => {
  const fills: string[] = []
  on('session.usage', startWith(23, 46_000))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.read', () => ({ value: { text: 'arregla el login que falla', cursor: 0 } }))
  on('prompt.fill', (_, e) => {
    fills.push(e.text)

    return { isFilled: true, text: e.text, cursor: 0 }
  })
  on('prompt.change', (_, e) => ({ text: e.text }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  // The kit raises prompt.change at run time; its typings list only the box's own calls.
  const box = $.prompt as unknown as { change: (e: { text: string; cursor: number; origin: { kind: 'user' } }) => Promise<unknown> }
  await box.change({ text: 'arregla el login que falla', cursor: 0, origin: { kind: 'user' } })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'mejorar' })
  expect(fills).toEqual(['/mejorar arregla el login que falla'])
  await ui.unmount()
})
