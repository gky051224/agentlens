# AgentLens

[English](./README.md)

本地优先的 AI Agent 调试器。

AgentLens 可以记录命令输出、工具调用、LLM 消息、错误、token 用量和文件引用，并把这些信息保存成可移植的 JSONL trace。它还能生成 Markdown 报告和静态 HTML 时间线，方便你分析 Agent 为什么失败。

> 不依赖托管平台，也能调试 AI Agent 的执行过程。

## 为什么做这个项目

Agent 项目难调试，是因为关键证据分散在 prompt、日志、工具调用、报错、文件编辑和测试输出里。

AgentLens 提供一个轻量的本地 trace 格式和 CLI，让你能把一次 Agent 执行过程完整记录下来，再用报告或 HTML 页面复盘问题。

## 功能

- 使用 JSONL 保存 Agent 会话 trace
- 用 `agentlens run -- <command>` 包裹任意命令并记录输出
- 用 `agentlens log` 追加自定义事件
- 导入已有 JSON 或 JSONL trace
- 生成 Markdown 报告，包含风险、工具调用、事件统计、token 用量和文件引用
- 生成无需服务器、无需外部资源的静态 HTML 时间线
- 零运行时依赖

## 快速开始

```bash
npx agentlens demo
npx agentlens report
npx agentlens view
```

生成的 HTML 文件会放在 `.agentlens/reports/` 下。

## 包裹一个命令

```bash
agentlens run --name "agent smoke test" -- npm test
```

这会生成：

```text
.agentlens/
  config.json
  traces/
    20260101T000000Z-agent-smoke-test.jsonl
  reports/
```

## 添加自定义事件

```bash
agentlens log --type tool.call --name read_file --input "{\"path\":\"src/index.js\"}" --output "{\"bytes\":420}" --status ok
agentlens log --type llm.message --content "Need to inspect the router next"
```

## Trace 事件格式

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

## 适合谁用

- 正在开发 AI Agent、自动化 Agent、代码 Agent 的开发者
- 想本地复盘 tool call、日志和失败原因的人
- 不想把 trace 上传到第三方平台的团队
- 想构建 Agent observability 工具链的人

## 路线图

- OpenAI Responses API、LangChain、AutoGen、MCP tool call 适配器
- 面向代码编辑 Agent 的 diff trace
- 多次 Agent run 的对比视图
- token 和延迟图表
- 与 RepoPilot 集成，分析是否因为上下文缺失导致失败

## 开发

```bash
npm test
npm run smoke
```

## 许可证

MIT
