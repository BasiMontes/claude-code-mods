import { expect, test } from 'claude-code/testing'

const USAGE = {
  input_tokens: 10,
  output_tokens: 20,
  cache_creation_input_tokens: 0,
  cache_read_input_tokens: 0,
}

const BAND = {
  plugin: 'prompt-enhancer',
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

test('the button writes /mejorar with the draft into the box, ready to send', async ($, on) => {
  const fills: string[] = []
  on('prompt.read', () => ({ value: { text: 'arregla el login que falla', cursor: 0 } }))
  on('prompt.fill', (_, e) => {
    fills.push(e.text)

    return { isFilled: true, text: e.text, cursor: 0 }
  })
  on('prompt.change', (_, e) => ({ text: e.text }))

  // The kit raises prompt.change at run time; its typings list only the box's own calls.
  const box = $.prompt as unknown as { change: (e: { text: string; cursor: number; origin: { kind: 'user' } }) => Promise<unknown> }
  await box.change({ text: 'arregla el login que falla', cursor: 0, origin: { kind: 'user' } })

  for (const surface of ['terminal', 'desktop'] as const) {
    fills.length = 0
    const ui = await $.ui.mount({ ...BAND, surface })
    await ui.press({ key: 'enhance' })
    expect(fills).toEqual(['/mejorar arregla el login que falla'])
    await ui.unmount()
  }
})

test('with an empty prompt box the band draws nothing of its own', async ($, on) => {
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)

    return <Text>engine</Text>
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('engine')
  await ui.unmount()
})
