# AgentLens

[简体中文](./README.zh-CN.md)

Local-first debugger for AI agent runs.

AgentLens records command output, tool calls, LLM messages, errors, token usage, and file references into portable JSONL traces. It can turn those traces into Markdown reports or a static HTML timeline you can share with a team.

> Debug why an agent failed without shipping traces to a hosted observability platform.

## Why It Exists

Agent projects are hard to debug because the important evidence is scattered across logs, tool calls, prompts, and edits. AgentLens gives you a small local trace format and a CLI that makes failures inspectable.

## Features

- JSONL trace format for agent sessions
- Wrap any command with `agentlens run -- <command>`
- Append custom events with `agentlens log`
- Import existing JSON or JSONL traces
- Markdown report with risks, tool calls, event counts, token totals, and files mentioned
- Static HTML timeline view with no server and no external assets
- Zero runtime dependencies

## Quick Start

```bash
npx agentlens demo
npx agentlens report
npx agentlens view
```

Open the generated HTML file under `.agentlens/reports/`.

## Wrap A Command

```bash
agentlens run --name "agent smoke test" -- npm test
```

This writes a trace under:

```text
.agentlens/
  config.json
  traces/
    20260101T000000Z-agent-smoke-test.jsonl
  reports/
```

## Add Custom Events

```bash
agentlens log --type tool.call --name read_file --input "{\"path\":\"src/index.js\"}" --output "{\"bytes\":420}" --status ok
agentlens log --type llm.message --content "Need to inspect the router next"
```

## Trace Event Shape

```json
{
  "id": "20260101T000000Z-abc123",
  "ts": "2026-01-01T00:00:00.000Z",
  "type": "tool.call",
  "sessionId": "20260101T000000Z-agent-run",
  "name": "read_file",
  "status": "ok",
  "durationMs": 42,
  "input": { "path": "src/index.js" },
  "output": { "bytes": 420 }
}
```

## CLI

```bash
agentlens init [--root .agentlens]
agentlens demo [--root .agentlens]
agentlens run [--name session] [--root .agentlens] -- <command>
agentlens log --type tool.call --name read_file [--input JSON] [--output JSON] [--status ok]
agentlens list [--root .agentlens]
agentlens report [trace.jsonl] [--root .agentlens] [--out report.md]
agentlens view [trace.jsonl] [--root .agentlens] [--out trace.html]
agentlens import ./trace.jsonl [--root .agentlens] [--name imported]
```

## Roadmap

- Adapters for OpenAI Responses API, LangChain, AutoGen, and MCP tool calls
- Diff-aware trace events for code editing agents
- Side-by-side run comparison
- Token and latency charts
- RepoPilot context integration to explain missing-context failures

## Development

```bash
npm test
npm run smoke
```

## License

MIT
