import type { EngineInterface, Register } from 'claude-code'

const STORE_KEY = 'isOn'
const COMMAND = 'aprendiz'

const SECTION = {
  id: 'modo-aprendiz:explain',
  scope: 'session',
  text: [
    '# Learner mode (modo aprendiz)',
    'The person is learning how AI coding agents work while you work with them.',
    'The first time in this conversation that you apply something they may not know (a tool, a subagent, a skill, an MCP server, a hook, a slash command, a prompting or context technique, a git or testing practice), add ONE plain sentence in their language explaining what it is and why you use it here.',
    'Put that sentence on its own line, starting with "Aprendiz:".',
    'Rules: one sentence per new thing; plain words, no unexplained jargon; never repeat an explanation already given in this conversation; skip routine steps already explained; it never changes what you do or how you do it.',
  ].join('\n'),
} as const

// Mirrors the stored switch; session.start sets it again after a reload.
let isOn = true

async function load($: EngineInterface): Promise<void> {
  const stored = await $.store.get(STORE_KEY)
  isOn = stored !== false
  $.ui.status(isOn ? 'activo' : undefined)
}

async function save($: EngineInterface, value: boolean): Promise<void> {
  isOn = value
  await $.store.set(STORE_KEY, value)
  $.ui.status(isOn ? 'activo' : undefined)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'aprendiz',
      description: 'Turn learner mode on or off (on, off, or no argument to toggle)',
      argumentHint: '[on|off]',
    })
    await load($)

    return next(e)
  })

  on('command.run', { command: 'aprendiz' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    const value = arg === 'on' ? true : arg === 'off' ? false : !isOn
    await save($, value)

    return {
      text: value
        ? 'Modo aprendiz activado: te explicaré en una frase cada cosa nueva que aplique.'
        : 'Modo aprendiz desactivado.',
      isTextDisplayOnly: true,
    }
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    if (!isOn || e.traits.includes('bare')) {
      return composed
    }

    return { sections: [...composed.sections, SECTION] }
  })
}
