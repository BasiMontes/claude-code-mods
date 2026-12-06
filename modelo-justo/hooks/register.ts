import type { EngineInterface, Register } from 'claude-code'

type Tier = 'haiku' | 'sonnet' | 'opus'

const TIERS: readonly Tier[] = ['haiku', 'sonnet', 'opus']
const NAMES: Record<Tier, string> = { haiku: 'Haiku', sonnet: 'Sonnet', opus: 'Opus' }
// One label per tier, same order as TIERS: the classifier answers one of them.
const LABELS = [
  'simple: find, read, list, summarise, or make a mechanical edit',
  'medium: ordinary coding, debugging, testing or code review',
  'hard: architecture, subtle bugs, security, or multi-step design',
]
// Agent types that inherit the parent's model; any other type keeps its own choice.
const GENERIC_TYPES = new Set(['general-purpose', 'claude'])
// Short replies ("sí", "venga") say nothing about the task's difficulty.
const MIN_PROMPT_CHARS = 25
const SAMPLE_CHARS = 4000

const picks: Record<Tier, number> = { haiku: 0, sonnet: 0, opus: 0 }
let hint: string | undefined

function tierAt(index: number): Tier {
  return TIERS[Math.max(0, Math.min(TIERS.length - 1, index))] ?? 'sonnet'
}

function rank(model: string): number {
  if (/haiku/i.test(model)) {
    return 0
  }
  if (/sonnet/i.test(model)) {
    return 1
  }

  return 2
}

async function classify($: EngineInterface, text: string): Promise<Tier | undefined> {
  try {
    const label = await $.model.classify(text.slice(0, SAMPLE_CHARS), LABELS, { model: 'haiku' })
    const index = label === undefined ? -1 : LABELS.indexOf(label)

    return index === -1 ? undefined : tierAt(index)
  }
  catch {
    return undefined
  }
}

function showStatus($: EngineInterface): void {
  const parts: string[] = []
  if (hint !== undefined) {
    parts.push(hint)
  }
  if (picks.haiku + picks.sonnet + picks.opus > 0) {
    parts.push(`subagentes: ${picks.haiku} Haiku · ${picks.sonnet} Sonnet · ${picks.opus} Opus`)
  }
  $.ui.status(parts.length > 0 ? parts.join(' | ') : undefined)
}

async function hintFor($: EngineInterface, text: string): Promise<void> {
  const tier = await classify($, text)
  const current = await $.session.model()
  hint =
    tier !== undefined && TIERS.indexOf(tier) < rank(current)
      ? `${NAMES[tier]} basta para esto; cámbialo al abrir un chat (/model ${tier})`
      : undefined
  showStatus($)
}

export const register: Register = on => {
  on('agent.spawn', async ($, e, next) => {
    const isPinned = e.fork || e.isTeammate === true || e.workflow !== undefined || e.model !== undefined
    if (isPinned || !GENERIC_TYPES.has(e.subagentType)) {
      return next(e)
    }
    const tier = await classify($, `${e.description}\n\n${e.prompt}`)
    if (tier === undefined) {
      return next(e)
    }
    // Never above the parent's own model: the point is to spend less, not more.
    const chosen = tierAt(Math.min(TIERS.indexOf(tier), rank(e.parentModel)))
    picks[chosen] += 1
    showStatus($)

    return next({ ...e, model: chosen })
  })

  on('prompt.submit', async ($, e, next) => {
    const text = e.text.trim()
    const isTask = e.isMeta !== true && e.command === undefined && !text.startsWith('/')
    if (isTask && text.length >= MIN_PROMPT_CHARS) {
      // Off the submit path, so the prompt never waits for the classifier.
      $.clock.after(0, () => {
        void hintFor($, text)
      })
    }

    return next(e)
  })
}
