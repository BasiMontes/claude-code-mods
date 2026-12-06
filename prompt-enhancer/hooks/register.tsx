import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

const hasDraft = atom({ plugin: 'prompt-enhancer', key: 'hasDraft' } as const, false)
const isBusy = atom({ plugin: 'prompt-enhancer', key: 'isBusy' } as const, false)
// The idea as typed before the last rewrite, so one press can bring it back.
const previous = atom({ plugin: 'prompt-enhancer', key: 'previous' } as const, null)

const MODEL = 'sonnet'
const MAX_TOKENS = 2000

const SYSTEM = [
  'You turn a rough idea into a clear, structured prompt for Claude Code, an AI coding agent.',
  'Write the prompt in the same language as the idea (Spanish from Spain when the idea is in Spanish).',
  'Output only the prompt: no preamble, no closing remarks, no code fence around it.',
  'Use these sections as short Markdown headings, translated into that language, and skip any that would be empty:',
  'Objetivo (one sentence on the outcome), Contexto (only facts the idea states), Tarea (numbered steps),',
  'Restricciones, Formato de la respuesta, Criterios de éxito (how to check it is done).',
  'Never invent facts, file names, tools or requirements the idea does not state.',
  'Where something essential is missing, write a placeholder such as [completar: qué falta].',
  'Keep it as short as the idea allows.',
].join('\n')

async function enhance($: EngineInterface, idea: string): Promise<string | undefined> {
  await update($, isBusy, () => true)
  try {
    const reply = await $.model.complete({ model: MODEL, system: SYSTEM, prompt: idea, maxTokens: MAX_TOKENS })
    if (!reply.isAnswered) {
      return `No he podido mejorar el prompt (${reply.reason}).`
    }
    const filled = await $.prompt.fill({ text: reply.text.trim(), mode: 'replace' })
    if (!filled.isFilled) {
      return 'No he podido escribir en el cuadro del prompt.'
    }
    await update($, previous, () => idea)

    return undefined
  }
  finally {
    await update($, isBusy, () => false)
  }
}

async function enhanceDraft($: EngineInterface): Promise<void> {
  const { text } = await $.prompt.read()
  if (text.trim() === '') {
    $.ui.toast('Escribe primero una idea en el cuadro del prompt')

    return
  }
  const problem = await enhance($, text)
  if (problem !== undefined) {
    $.ui.toast(problem)
  }
}

// Puts "/mejorar <idea>" in the box so the person sends it; the command does the rewrite.
async function askCommand($: EngineInterface): Promise<void> {
  const { text } = await $.prompt.read()
  const idea = text.trim().replace(/^\/mejorar\s*/, '')
  if (idea === '') {
    $.ui.toast('Escribe primero una idea en el cuadro del prompt')

    return
  }
  await $.prompt.fill({ text: `/mejorar ${idea}`, mode: 'replace' })
}

async function restore($: EngineInterface): Promise<void> {
  const idea = await read($, previous)
  if (idea === null) {
    return
  }
  await $.prompt.fill({ text: idea, mode: 'replace' })
  await update($, previous, () => null)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'mejorar',
      description: 'Turn a loose idea (or the current draft) into a structured prompt',
      argumentHint: '[idea]',
    })

    return next(e)
  })

  on('command.run', { command: 'mejorar' }, async ($, e) => {
    const idea = e.args.trim()
    if (idea === '') {
      await enhanceDraft($)

      return { text: 'Listo.', isTextDisplayOnly: true }
    }
    const problem = await enhance($, idea)

    return { text: problem ?? 'Prompt mejorado: revísalo en el cuadro y envíalo.', isTextDisplayOnly: true }
  })

  on('prompt.change', async ($, e, next) => {
    const hasText = e.text.trim() !== ''
    if ((await read($, hasDraft)) !== hasText) {
      await update($, hasDraft, () => hasText)
    }

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if ((await read($, previous)) !== null) {
      await update($, previous, () => null)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) {
      return next(e)
    }
    const { Box, Button, Text } = $.ui.resolve(e)
    if (await read($, isBusy)) {
      return <Text dimColor>Mejorando tu prompt…</Text>
    }
    const draft = await read($, hasDraft)
    const idea = await read($, previous)
    if (!draft && idea === null) {
      return next(e)
    }

    return (
      <Box>
        {draft && <Button key="enhance" label="Mejorar Prompt" onPress={() => askCommand($)} />}
        {idea !== null && <Button key="undo" label="Deshacer" onPress={() => restore($)} />}
      </Box>
    )
  })
}
