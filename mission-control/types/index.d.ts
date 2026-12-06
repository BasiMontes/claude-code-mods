export type AgentRow = {
  id: string
  description: string
  type: string
  status: string
  model?: string
  startTime: number
  tokenCount: number
  label: string
}

declare module 'claude-code' {
  interface PluginState {
    'mission-control': { agents: Shaped<AgentRow[]>; now: number }
  }
}
