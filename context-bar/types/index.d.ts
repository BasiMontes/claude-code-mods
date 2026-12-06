export type ContextFill = { tokens?: number; window: number; percent?: number }

declare module 'claude-code' {
  interface PluginState {
    'context-bar': { fill: Shaped<ContextFill>; hasDraft: boolean }
  }
}
