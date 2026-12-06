# claude-code-mods

Six Claude Code mods (function-hook plugins) that make an AI coding session easier to follow and cheaper to run. Their on-screen text is in Spanish.

| Mod | What it does |
| --- | --- |
| `usage-meter` | A row above the prompt with how much of the 5-hour and 7-day usage windows is spent and how long until each resets. A toast at 70 % and 90 %. |
| `context-bar` | A row above the prompt with how full the context window is. It turns yellow at 50 % and red at 75 %, where it advises opening a new chat. |
| `modo-aprendiz` | Learner mode. Each time Claude applies a tool, technique or concept for the first time in a conversation, it adds one plain sentence explaining it, on a line starting with `Aprendiz:`. `/aprendiz on` and `/aprendiz off` switch it. |
| `prompt-enhancer` | A **Mejorar prompt** button above the prompt that turns the draft into a structured prompt (goal, context, steps, constraints, output format, success criteria). **Deshacer** brings the original back. `/mejorar <idea>` does the same from a command. |
| `mission-control` | A live pane of every subagent: status, model, elapsed time, tokens and what it is doing. It opens with the first subagent; `/mission-control` opens it any time. |
| `modelo-justo` | Picks Haiku, Sonnet or Opus for each generic (`general-purpose`) subagent by task difficulty, never above the parent's model. For the main chat it only suggests a cheaper model in the status line: a mod cannot switch it, and switching mid-chat loses the prompt cache anyway. |

## Install

Install any of them by name. At the prompt of a terminal session:

```
/plugin install usage-meter --marketplace BasiMontes/claude-code-mods
/plugin install context-bar --marketplace BasiMontes/claude-code-mods
/plugin install modo-aprendiz --marketplace BasiMontes/claude-code-mods
/plugin install prompt-enhancer --marketplace BasiMontes/claude-code-mods
/plugin install mission-control --marketplace BasiMontes/claude-code-mods
/plugin install modelo-justo --marketplace BasiMontes/claude-code-mods
```

Answer `y` to add the marketplace, then pick a scope (the user scope is first; press Enter).

From a shell:

```bash
claude plugin install usage-meter --marketplace BasiMontes/claude-code-mods
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `BasiMontes/claude-code-mods`, then Add plugin.

## Cost notes

- `prompt-enhancer` makes one Sonnet call per press.
- `modelo-justo` makes one Haiku classification per prompt of 25 characters or more, and one per generic subagent.
- `modo-aprendiz` adds a short paragraph to the system prompt of each request.

## Development

Each mod is a folder with `.claude-plugin/plugin.json`, `hooks/hooks.json` and its hooks module. Check one with `claude plugin validate <folder>` and run its tests with `claude plugin test <folder>`.

## License

MIT
