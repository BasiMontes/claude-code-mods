import { expect, test } from 'claude-code/testing'

const COMPOSE = {
  model: 'claude-opus-5-5',
  promptModel: 'claude-opus-5-5',
  surfaces: ['desktop'],
  tools: [],
  outputStyle: { name: 'default', isKeepingCodingInstructions: true },
  traits: [],
} as const

const ENGINE_SECTIONS = { sections: [{ id: 'intro', text: 'You are Claude Code.', scope: 'shared' }] } as const

test('learner mode adds its section to the system prompt by default', async ($, on) => {
  on('command.register', () => ({ value: { command: 'aprendiz' } }))
  on('store.get', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.compose', () => ENGINE_SECTIONS)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const { sections } = await $.prompt.compose(COMPOSE)

  expect(sections.map(s => s.id)).toEqual(['intro', 'modo-aprendiz:explain'])
  expect(sections[1]?.text).toContain('Aprendiz:')
})

test('turned off, it leaves the system prompt alone', async ($, on) => {
  on('command.register', () => ({ value: { command: 'aprendiz' } }))
  on('store.get', () => ({ value: false }))
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.compose', () => ENGINE_SECTIONS)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const { sections } = await $.prompt.compose(COMPOSE)

  expect(sections.map(s => s.id)).toEqual(['intro'])
})
