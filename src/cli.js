import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { analyzeTrace } from "./analyze.js";
import { renderHtmlReport, renderMarkdownReport } from "./report.js";
import { appendEvent, createTrace, importTrace, initStore, listTraces, makeEvent, readTrace, resolveTracePath } from "./trace.js";
import { formatDuration, parseArgs, resolveRoot, safeJson } from "./utils.js";

const HELP = `AgentLens

Record, inspect, and visualize AI agent execution traces locally.

Usage:
  agentlens init [--root .agentlens]
  agentlens demo [--root .agentlens]
  agentlens run [--name session] [--root .agentlens] -- <command>
  agentlens log --type tool.call --name read_file [--input JSON] [--output JSON] [--status ok]
  agentlens list [--root .agentlens]
  agentlens report [trace.jsonl] [--root .agentlens] [--out report.md]
  agentlens view [trace.jsonl] [--root .agentlens] [--out trace.html]
  agentlens import ./trace.jsonl [--root .agentlens] [--name imported]

Examples:
  agentlens demo
  agentlens run --name "codex task" -- node ./scripts/agent.js
  agentlens report
  agentlens view
`;

export async function main(argv) {
  const [command = "help", ...rest] = argv;
  if (command === "help" || command === "--help" || command === "-h") {
    console.log(HELP);
    return;
  }

  if (command === "init") return initCommand(rest);
  if (command === "demo") return demoCommand(rest);
  if (command === "run") return runCommand(rest);
  if (command === "log") return logCommand(rest);
  if (command === "list") return listCommand(rest);
  if (command === "report") return reportCommand(rest);
  if (command === "view") return viewCommand(rest);
  if (command === "import") return importCommand(rest);

  throw new Error(`Unknown command: ${command}\n\n${HELP}`);
}

async function initCommand(argv) {
  const { flags } = parseArgs(argv);
  const root = resolveRoot(flags.root);
  await initStore(root);
  console.log(`Initialized ${root}`);
}

async function demoCommand(argv) {
  const { flags } = parseArgs(argv);
  const root = resolveRoot(flags.root);
  const { tracePath } = await createTrace(root, "demo-agent-session", { source: "agentlens demo" });
  const started = Date.now();

  await appendEvent(tracePath, makeEvent("llm.message", {
    role: "assistant",
    content: "I will inspect the repository and run tests.",
    usage: { input: 842, output: 96, total: 938 }
  }));
  await appendEvent(tracePath, makeEvent("tool.call", {
    name: "read_file",
    status: "ok",
    durationMs: 42,
    input: { path: "src/index.js" },
    output: { bytes: 412 }
  }));
  await appendEvent(tracePath, makeEvent("tool.call", {
    name: "run_tests",
    status: "error",
    durationMs: 1280,
    input: { command: "npm test" },
    error: "1 failing test in test/context.test.js"
  }));
  await appendEvent(tracePath, makeEvent("agent.note", {
    content: "The failure points to a missing edge case in path ranking."
  }));
  await appendEvent(tracePath, makeEvent("session.end", {
    status: "error",
    durationMs: Date.now() - started
  }));

  console.log(`Created demo trace: ${tracePath}`);
}

async function runCommand(argv) {
  const separator = argv.indexOf("--");
  if (separator === -1 || separator === argv.length - 1) {
    throw new Error("Missing command. Example: agentlens run --name smoke -- node script.js");
  }

  const { flags } = parseArgs(argv.slice(0, separator));
  const commandLine = argv.slice(separator + 1).join(" ");
  const root = resolveRoot(flags.root);
  const name = flags.name || commandLine;
  const { tracePath } = await createTrace(root, name, { command: commandLine });
  const started = Date.now();

  await appendEvent(tracePath, makeEvent("process.start", { command: commandLine }));

  const child = spawn(commandLine, {
    shell: true,
    cwd: flags.cwd ? path.resolve(flags.cwd) : process.cwd(),
    env: process.env,
    windowsHide: true
  });

  child.stdout.on("data", async (chunk) => {
    const content = chunk.toString();
    process.stdout.write(content);
    await appendEvent(tracePath, makeEvent("process.stdout", { content }));
  });

  child.stderr.on("data", async (chunk) => {
    const content = chunk.toString();
    process.stderr.write(content);
    await appendEvent(tracePath, makeEvent("process.stderr", { content, status: "error" }));
  });

  const exitCode = await new Promise((resolve) => {
    child.on("close", resolve);
  });

  const durationMs = Date.now() - started;
  await appendEvent(tracePath, makeEvent("process.end", { exitCode, durationMs, status: exitCode === 0 ? "ok" : "error" }));
  await appendEvent(tracePath, makeEvent("session.end", { status: exitCode === 0 ? "ok" : "error", durationMs }));

  console.log(`\nTrace: ${tracePath}`);
  process.exitCode = exitCode;
}

async function logCommand(argv) {
  const { flags } = parseArgs(argv);
  const root = resolveRoot(flags.root);
  const tracePath = await resolveTracePath(root, flags.trace);
  const type = flags.type || "event";
  const event = makeEvent(type, {
    name: flags.name,
    status: flags.status || "ok",
    durationMs: flags.durationMs,
    input: safeJson(flags.input),
    output: safeJson(flags.output),
    error: safeJson(flags.error),
    content: flags.content
  });

  await appendEvent(tracePath, event);
  console.log(`Appended ${type} to ${tracePath}`);
}

async function listCommand(argv) {
  const { flags } = parseArgs(argv);
  const root = resolveRoot(flags.root);
  const traces = await listTraces(root);
  if (traces.length === 0) {
    console.log("No traces found.");
    return;
  }
  for (const trace of traces) {
    console.log(`${trace.modifiedAt}  ${trace.bytes} bytes  ${trace.path}`);
  }
}

async function reportCommand(argv) {
  const { flags, positionals } = parseArgs(argv);
  const root = resolveRoot(flags.root);
  const tracePath = await resolveTracePath(root, positionals[0] || flags.trace);
  const events = await readTrace(tracePath);
  const summary = analyzeTrace(events);
  const markdown = renderMarkdownReport(summary, events);

  if (flags.out) {
    const outPath = path.resolve(flags.out);
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, markdown, "utf8");
    console.log(`Wrote ${outPath}`);
  } else {
    console.log(markdown);
  }
}

async function viewCommand(argv) {
  const { flags, positionals } = parseArgs(argv);
  const root = resolveRoot(flags.root);
  const tracePath = await resolveTracePath(root, positionals[0] || flags.trace);
  const events = await readTrace(tracePath);
  const summary = analyzeTrace(events);
  const outPath = path.resolve(flags.out || path.join(root, "reports", `${path.basename(tracePath, ".jsonl")}.html`));
  const html = renderHtmlReport(summary, events);

  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, html, "utf8");
  console.log(`Wrote ${outPath}`);
  console.log(`Duration: ${formatDuration(summary.durationMs)}, events: ${summary.eventCount}, tools: ${summary.toolCalls.length}`);
}

async function importCommand(argv) {
  const { flags, positionals } = parseArgs(argv);
  const input = positionals[0];
  if (!input) throw new Error("Missing input trace path.");
  const root = resolveRoot(flags.root);
  const outputPath = await importTrace(root, path.resolve(input), flags.name || "imported");
  console.log(`Imported trace: ${outputPath}`);
}
