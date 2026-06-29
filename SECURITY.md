# Security Policy

AgentLens records local process output and trace events into JSONL files.

## Reporting A Vulnerability

Please do not open a public issue for sensitive security reports.

Open a private security advisory on GitHub or contact the maintainer privately with:

- A clear description of the issue
- Steps to reproduce
- Impact assessment
- Suggested fix, if available

## Scope

Security-sensitive areas include:

- Writing traces outside the configured root directory
- Rendering untrusted trace content in HTML reports
- Command execution through `agentlens run`
- Accidental exposure of secrets in trace files

