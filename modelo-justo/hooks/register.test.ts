import { expect, test } from 'claude-code/testing'

const SPAWN = {
  tool_use_id: 'toolu_1',
  prompt: 'List every file under src/ that imports lodash.',
  description: 'Find lodash imports',
  subagentType: 'general-purpose',
  provider: { plugin: 'engine', tier: 'core' },
  parentModel: 'claude-opus-5-5',
  background: false,
  fork: false,
} as const

test('a simple generic subagent runs on Haiku', async ($, on) => {
  let model: string | undefined
  on('model.classify', () => ({ value: 'simple: find, read, list, summarise, or make a mechanical edit' }))
  on('agent.spawn', (_, e) => {
    model = e.model

    return { model: e.model ?? e.parentModel }
  })

  await $.agent.spawn(SPAWN)
  expect(model).toBe('haiku')
})

test('a hard task never goes above the parent model', async ($, on) => {
  let model: string | undefined
  on('model.classify', () => ({ value: 'hard: architecture, subtle bugs, security, or multi-step design' }))
  on('agent.spawn', (_, e) => {
    model = e.model

    return { model: e.model ?? e.parentModel }
  })

  await $.agent.spawn({ ...SPAWN, parentModel: 'claude-sonnet-5-5' })
  expect(model).toBe('sonnet')
})

test('an agent type with its own model is left alone', async ($, on) => {
  let model: string | undefined = 'unset'
  on('agent.spawn', (_, e) => {
    model = e.model

    return { model: e.model ?? e.parentModel }
  })

  await $.agent.spawn({ ...SPAWN, subagentType: 'Explore' })
  expect(model).toBeUndefined()
})
