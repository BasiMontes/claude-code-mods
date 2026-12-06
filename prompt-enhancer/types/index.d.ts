export type PreviousIdea = string | null

declare module 'claude-code' {
  interface PluginState {
    'prompt-enhancer': { hasDraft: boolean; isBusy: boolean; previous: PreviousIdea }
  }
}
