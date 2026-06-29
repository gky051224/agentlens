import path from "node:path";

export function analyzeTrace(events) {
  const started = events.find((event) => event.type === "session.start");
  const ended = [...events].reverse().find((event) => event.type === "session.end");
  const firstTs = parseTime(events[0]?.ts);
  const lastTs = parseTime(events.at(-1)?.ts);
  const durationMs = ended?.durationMs ?? (firstTs && lastTs ? lastTs - firstTs : null);
  const toolCalls = events.filter((event) => event.type === "tool.call" || event.type === "tool.result");
  const errors = events.filter((event) => event.status === "error" || event.type.endsWith(".error") || event.error);
  const tokenEvents = events.filter((event) => event.tokens || event.usage);
  const totals = summarizeTokens(tokenEvents);
  const eventTypes = countBy(events, "type");
  const toolNames = countBy(toolCalls, "name");
  const files = extractFiles(events);

  return {
    name: started?.name || path.basename(started?.sessionId || "trace"),
    sessionId: started?.sessionId || events[0]?.sessionId || "unknown",
    status: ended?.status || (errors.length ? "error" : "open"),
    startedAt: started?.ts || events[0]?.ts || null,
    endedAt: ended?.ts || null,
    durationMs,
    eventCount: events.length,
    eventTypes,
    toolNames,
    toolCalls: toolCalls.map((event) => ({
      ts: event.ts,
      name: event.name || "tool",
      status: event.status || "unknown",
      durationMs: event.durationMs,
      input: event.input,
      output: event.output,
      error: event.error
    })),
    errors,
    tokens: totals,
    files,
    risks: detectRisks({ events, ended, errors, toolCalls, durationMs })
  };
}

function summarizeTokens(events) {
  const totals = { input: 0, output: 0, total: 0 };
  for (const event of events) {
    const usage = event.usage || event.tokens || {};
    totals.input += Number(usage.input || usage.prompt || usage.prompt_tokens || 0);
    totals.output += Number(usage.output || usage.completion || usage.completion_tokens || 0);
    totals.total += Number(usage.total || usage.total_tokens || 0);
  }
  if (!totals.total) totals.total = totals.input + totals.output;
  return totals;
}

function countBy(items, key) {
  const counts = {};
  for (const item of items) {
    const value = item[key] || "unknown";
    counts[value] = (counts[value] || 0) + 1;
  }
  return counts;
}

function extractFiles(events) {
  const files = new Set();
  const pattern = /(?:^|["'\s])([A-Za-z]:\\[^"'\n\r]+|\.{0,2}\/[A-Za-z0-9_.\-\/]+|[A-Za-z0-9_.-]+\/[A-Za-z0-9_.\-\/]+)(?:["'\s]|$)/g;
  for (const event of events) {
    const text = JSON.stringify({
      input: event.input,
      output: event.output,
      content: event.content,
      files: event.files,
      path: event.path
    });
    for (const match of text.matchAll(pattern)) {
      files.add(match[1].replaceAll("\\\\", "\\"));
    }
  }
  return [...files].sort();
}

function detectRisks({ events, ended, errors, toolCalls, durationMs }) {
  const risks = [];
  if (!ended) risks.push({ level: "high", message: "Trace has no session.end event." });
  if (errors.length > 0) risks.push({ level: "high", message: `${errors.length} error event(s) detected.` });
  if (durationMs && durationMs > 10 * 60_000) risks.push({ level: "medium", message: "Session ran for more than 10 minutes." });

  const repeatedTools = Object.entries(countBy(toolCalls, "name")).filter(([, count]) => count >= 5);
  for (const [name, count] of repeatedTools) {
    risks.push({ level: "medium", message: `Tool "${name}" was called ${count} times.` });
  }

  const parseErrors = events.filter((event) => event.type === "trace.parse_error");
  if (parseErrors.length) risks.push({ level: "high", message: `${parseErrors.length} JSONL parse error(s) found.` });

  return risks;
}

function parseTime(value) {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
}
