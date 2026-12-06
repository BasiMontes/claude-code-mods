export type PreviousIdea = string | null

declare module 'claude-code' {
  interface PluginState {
    'prompt-enhancer': { isBusy: boolean; previous: PreviousIdea }
  }
}
