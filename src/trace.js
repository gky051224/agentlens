import fs from "node:fs/promises";
import path from "node:path";
import { ensureDir, slugify, timestampId } from "./utils.js";

export async function initStore(root) {
  await ensureDir(root);
  await ensureDir(path.join(root, "traces"));
  await ensureDir(path.join(root, "reports"));
  const configPath = path.join(root, "config.json");
  try {
    await fs.access(configPath);
  } catch {
    await fs.writeFile(configPath, `${JSON.stringify({ version: 1, tracesDir: "traces", reportsDir: "reports" }, null, 2)}\n`, "utf8");
  }
}

export async function createTrace(root, name, metadata = {}) {
  await initStore(root);
  const sessionId = `${timestampId()}-${slugify(name)}`;
  const tracePath = path.join(root, "traces", `${sessionId}.jsonl`);
  const event = makeEvent("session.start", {
    sessionId,
    name,
    metadata
  });
  await appendEvent(tracePath, event);
  return { sessionId, tracePath };
}

export function makeEvent(type, fields = {}) {
  return {
    id: `${timestampId()}-${Math.random().toString(36).slice(2, 8)}`,
    ts: new Date().toISOString(),
    type,
    ...fields
  };
}

export async function appendEvent(tracePath, event) {
  await ensureDir(path.dirname(tracePath));
  await fs.appendFile(tracePath, `${JSON.stringify(event)}\n`, "utf8");
}

export async function readTrace(tracePath) {
  const content = await fs.readFile(tracePath, "utf8");
  return content
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        return makeEvent("trace.parse_error", { line: index + 1, error: error.message, raw: line });
      }
    });
}

export async function listTraces(root) {
  await initStore(root);
  const traceDir = path.join(root, "traces");
  const entries = await fs.readdir(traceDir, { withFileTypes: true });
  const traces = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".jsonl")) continue;
    const tracePath = path.join(traceDir, entry.name);
    const stats = await fs.stat(tracePath);
    traces.push({
      name: entry.name,
      path: tracePath,
      bytes: stats.size,
      modifiedAt: stats.mtime.toISOString()
    });
  }

  return traces.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
}

export async function resolveTracePath(root, value) {
  if (value) return path.resolve(value);
  const traces = await listTraces(root);
  if (traces.length === 0) {
    throw new Error(`No traces found in ${path.join(root, "traces")}. Run "agentlens demo" or "agentlens run -- <command>" first.`);
  }
  return traces[0].path;
}

export async function importTrace(root, inputPath, name = "imported") {
  await initStore(root);
  const content = await fs.readFile(inputPath, "utf8");
  const sessionId = `${timestampId()}-${slugify(name)}`;
  const outputPath = path.join(root, "traces", `${sessionId}.jsonl`);

  const trimmed = content.trim();
  if (!trimmed) throw new Error("Cannot import an empty trace file.");

  if (trimmed.startsWith("[")) {
    const events = JSON.parse(trimmed);
    for (const event of events) await appendEvent(outputPath, normalizeImportedEvent(event, sessionId));
  } else {
    for (const line of trimmed.split(/\r?\n/).filter(Boolean)) {
      await appendEvent(outputPath, normalizeImportedEvent(JSON.parse(line), sessionId));
    }
  }

  return outputPath;
}

function normalizeImportedEvent(event, sessionId) {
  return {
    id: event.id || makeEvent("imported").id,
    ts: event.ts || event.timestamp || new Date().toISOString(),
    type: event.type || event.event || "event",
    sessionId: event.sessionId || sessionId,
    ...event
  };
}
