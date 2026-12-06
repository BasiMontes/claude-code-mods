import { expect, test } from 'claude-code/testing'

const NOW = Date.parse('2026-12-06T10:00:00Z')

const BAND = {
  plugin: 'usage-meter',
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

test('the band shows the 5-hour window, its bar and the time to its reset', async ($, on) => {
  on('session.usage', () => ({
    value: {
      startedAt: NOW,
      context: { window: 200_000 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 42, resetsAt: '2026-12-06T12:30:00Z' }],
    },
  }))
  on('clock.now', () => ({ value: NOW }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /^Uso 5 h$/ }))?.text).toBe('Uso 5 h')
    // 42 % of 10 cells is 4 filled, 6 empty.
    expect((await ui.find({ type: 'Text', text: /^▰{4}$/ }))?.props.color).toBe('accent')
    expect((await ui.find({ type: 'Text', text: /^▱{6}$/ }))?.props.dimColor).toBe(true)
    expect((await ui.find({ type: 'Text', text: /%/ }))?.text).toBe('42 %')
    expect((await ui.find({ type: 'Text', text: /reinicio/ }))?.text).toBe('reinicio en 2 h 30 min')
    await ui.unmount()
  }
})

test('a window past its alert line is drawn in the danger role', async ($, on) => {
  on('session.usage', () => ({
    value: {
      startedAt: NOW,
      context: { window: 200_000 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 93 }],
    },
  }))
  on('clock.now', () => ({ value: NOW }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  // 93 % of 10 cells is 9 filled.
  expect((await ui.find({ type: 'Text', text: /^▰{9}$/ }))?.props.color).toBe('danger')
  await ui.unmount()
})

test('with no reading yet the band draws nothing of its own', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>engine</Text>
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()
})
