import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { analyzeTrace } from "../src/analyze.js";
import { renderHtmlReport, renderMarkdownReport } from "../src/report.js";
import { appendEvent, createTrace, makeEvent, readTrace } from "../src/trace.js";

test("creates and reads a trace", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "agentlens-"));
  const { tracePath } = await createTrace(root, "test session");

  await appendEvent(tracePath, makeEvent("tool.call", {
    name: "read_file",
    status: "ok",
    durationMs: 12,
    input: { path: "src/index.js" }
  }));
  await appendEvent(tracePath, makeEvent("session.end", { status: "ok", durationMs: 20 }));

  const events = await readTrace(tracePath);
  assert.equal(events.length, 3);
  assert.equal(events[0].type, "session.start");
});

test("summarizes trace risks and tool calls", () => {
  const events = [
    { type: "session.start", ts: "2026-01-01T00:00:00.000Z", sessionId: "s1", name: "demo" },
    { type: "tool.call", ts: "2026-01-01T00:00:01.000Z", name: "run_tests", status: "error", error: "failed" }
  ];
  const summary = analyzeTrace(events);

  assert.equal(summary.status, "error");
  assert.equal(summary.toolCalls.length, 1);
  assert.ok(summary.risks.some((risk) => risk.message.includes("session.end")));
});

test("renders markdown and html reports", () => {
  const events = [
    { type: "session.start", ts: "2026-01-01T00:00:00.000Z", sessionId: "s1", name: "demo" },
    { type: "session.end", ts: "2026-01-01T00:00:02.000Z", status: "ok", durationMs: 2000 }
  ];
  const summary = analyzeTrace(events);

  assert.match(renderMarkdownReport(summary, events), /AgentLens Trace Report/);
  assert.match(renderHtmlReport(summary, events), /<!doctype html>/);
});
