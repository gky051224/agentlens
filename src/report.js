import { escapeHtml, formatDuration } from "./utils.js";

export function renderMarkdownReport(summary, events) {
  return `# AgentLens Trace Report

## Summary

- Session: ${summary.name}
- Status: ${summary.status}
- Started: ${summary.startedAt || "unknown"}
- Duration: ${formatDuration(summary.durationMs)}
- Events: ${summary.eventCount}
- Tool calls: ${summary.toolCalls.length}
- Tokens: input=${summary.tokens.input}, output=${summary.tokens.output}, total=${summary.tokens.total}

## Risks

${summary.risks.length ? summary.risks.map((risk) => `- ${risk.level.toUpperCase()}: ${risk.message}`).join("\n") : "- No obvious trace risks detected"}

## Tool Calls

${summary.toolCalls.length ? summary.toolCalls.map((tool) => `- ${tool.name}: ${tool.status}, ${formatDuration(tool.durationMs)}`).join("\n") : "- No tool calls recorded"}

## Files Mentioned

${summary.files.length ? summary.files.slice(0, 80).map((file) => `- \`${file}\``).join("\n") : "- No file paths detected"}

## Event Types

${Object.entries(summary.eventTypes).map(([type, count]) => `- ${type}: ${count}`).join("\n")}

## Timeline

${events.map((event) => `- ${event.ts || "unknown"} ${event.type}${event.name ? ` ${event.name}` : ""}${event.status ? ` status=${event.status}` : ""}`).join("\n")}
`;
}

export function renderHtmlReport(summary, events) {
  const timeline = events
    .map((event) => {
      const status = event.status || (event.error ? "error" : "ok");
      return `<article class="event ${escapeHtml(status)}">
        <div class="event-head">
          <span class="type">${escapeHtml(event.type)}</span>
          <span>${escapeHtml(event.ts || "")}</span>
        </div>
        <h3>${escapeHtml(event.name || event.role || event.command || event.type)}</h3>
        ${renderPayload(event)}
      </article>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>AgentLens - ${escapeHtml(summary.name)}</title>
  <style>
    :root {
      color-scheme: light;
      --bg: #f7f8fb;
      --panel: #ffffff;
      --text: #1c2430;
      --muted: #637083;
      --line: #d9dee8;
      --accent: #1565c0;
      --ok: #0f7b4f;
      --warn: #a15c00;
      --error: #b3261e;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font: 14px/1.5 Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    header {
      background: var(--panel);
      border-bottom: 1px solid var(--line);
      padding: 24px clamp(16px, 4vw, 48px);
    }
    h1 { margin: 0 0 8px; font-size: clamp(24px, 4vw, 40px); letter-spacing: 0; }
    h2 { margin: 0 0 14px; font-size: 18px; letter-spacing: 0; }
    h3 { margin: 8px 0; font-size: 15px; letter-spacing: 0; }
    main { padding: 24px clamp(16px, 4vw, 48px) 48px; }
    .meta { color: var(--muted); margin: 0; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
      margin-bottom: 20px;
    }
    .metric, section {
      background: var(--panel);
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 16px;
    }
    .metric strong { display: block; font-size: 24px; line-height: 1.2; }
    .metric span { color: var(--muted); }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
      gap: 16px;
      align-items: start;
    }
    .event {
      border-left: 4px solid var(--accent);
      background: #fff;
      border-radius: 8px;
      padding: 12px 14px;
      margin-bottom: 10px;
      border-top: 1px solid var(--line);
      border-right: 1px solid var(--line);
      border-bottom: 1px solid var(--line);
    }
    .event.error { border-left-color: var(--error); }
    .event-head {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      color: var(--muted);
      font-size: 12px;
    }
    .type {
      color: var(--accent);
      font-weight: 700;
      text-transform: uppercase;
    }
    pre {
      white-space: pre-wrap;
      word-break: break-word;
      background: #f1f4f8;
      border-radius: 6px;
      padding: 10px;
      overflow: auto;
      max-height: 340px;
    }
    ul { margin: 0; padding-left: 18px; }
    li + li { margin-top: 6px; }
    .risk-high { color: var(--error); }
    .risk-medium { color: var(--warn); }
    @media (max-width: 860px) {
      .layout { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(summary.name)}</h1>
    <p class="meta">Status ${escapeHtml(summary.status)} · ${escapeHtml(summary.startedAt || "unknown")} · ${escapeHtml(formatDuration(summary.durationMs))}</p>
  </header>
  <main>
    <div class="grid">
      <div class="metric"><strong>${summary.eventCount}</strong><span>Events</span></div>
      <div class="metric"><strong>${summary.toolCalls.length}</strong><span>Tool calls</span></div>
      <div class="metric"><strong>${summary.errors.length}</strong><span>Errors</span></div>
      <div class="metric"><strong>${summary.tokens.total}</strong><span>Total tokens</span></div>
    </div>
    <div class="layout">
      <section>
        <h2>Timeline</h2>
        ${timeline}
      </section>
      <section>
        <h2>Debug Signals</h2>
        <h3>Risks</h3>
        <ul>${summary.risks.length ? summary.risks.map((risk) => `<li class="risk-${escapeHtml(risk.level)}">${escapeHtml(risk.message)}</li>`).join("") : "<li>No obvious trace risks detected</li>"}</ul>
        <h3>Tool Calls</h3>
        <ul>${summary.toolCalls.length ? summary.toolCalls.map((tool) => `<li>${escapeHtml(tool.name)} · ${escapeHtml(tool.status)} · ${escapeHtml(formatDuration(tool.durationMs))}</li>`).join("") : "<li>No tools recorded</li>"}</ul>
        <h3>Files Mentioned</h3>
        <ul>${summary.files.length ? summary.files.slice(0, 40).map((file) => `<li>${escapeHtml(file)}</li>`).join("") : "<li>No file paths detected</li>"}</ul>
      </section>
    </div>
  </main>
</body>
</html>`;
}

function renderPayload(event) {
  const payload = { ...event };
  delete payload.id;
  delete payload.ts;
  delete payload.type;
  delete payload.sessionId;
  if (Object.keys(payload).length === 0) return "";
  return `<pre>${escapeHtml(JSON.stringify(payload, null, 2))}</pre>`;
}
