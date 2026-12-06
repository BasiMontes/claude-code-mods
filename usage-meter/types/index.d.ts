export type RateWindow = { kind: string; percentUsed: number; resetsAt?: string }

declare module 'claude-code' {
  interface PluginState {
    'usage-meter': { windows: Shaped<RateWindow[]>; now: number }
  }
}
