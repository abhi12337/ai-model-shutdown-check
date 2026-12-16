# AI model shutdown check

Find AI model IDs in your code that are shut down or scheduled to shut down, before your app breaks.

[![GitHub Marketplace](https://img.shields.io/badge/Marketplace-AI%20model%20shutdown%20check-blue?logo=github)](https://github.com/marketplace/actions/ai-model-shutdown-check) · Prices and dates as JSON/CSV: [ai-model-prices](https://github.com/abhi12337/ai-model-prices)

**Next big date: 14 Jan 2027.** OpenAI shuts down the API snapshots `gpt-4o-2024-08-06`, `gpt-4o-2024-11-20`, `gpt-4o-mini-2024-07-18`, `gpt-4.1-2025-04-14` and `gpt-4.1-mini-2025-04-14` (replacement: `gpt-6-luna`). `tts-1`, `tts-1-hd` and `gpt-4o-mini-tts` go on 6 Jan; realtime and audio models on 20 Jan. Source: [OpenAI deprecations](https://developers.openai.com/api/docs/deprecations).

```
src/app.py:1  gpt-4o-2024-08-06 shuts down on 2027-01-14 (in 34 days) on OpenAI API. Replacement: gpt-6-luna.
src/config.json:1  gpt-5 shutdown date is TODAY (2026-12-11) on OpenAI API. Replacement: gpt-6.2-sol.
```

- Covers **226 model IDs** with an official shutdown date: OpenAI API, Claude API, Gemini API and Vertex AI.
- Each finding gives the date, the vendor's recommended replacement and a link with the details.
- No dependencies, no network calls, read-only. Nothing leaves your machine or runner.

## GitHub Actions (one step)

```yaml
name: AI model shutdown check
on: [push, pull_request]
jobs:
  models:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: abhi12337/ai-model-shutdown-check@v1
        with:
          fail-within-days: 14   # optional: fail if a model shuts down within 14 days (default -1 = only warn)
```

Findings show as annotations on the files and lines in your PR, plus a table in the job summary. Models within 30 days show as errors, later ones as warnings. The job only fails if you set `fail-within-days`.

| Input | Default | Meaning |
|---|---|---|
| `path` | `.` | Folders or files to scan, space separated |
| `fail-within-days` | `-1` | Fail if a model found shuts down within this many days (or its date has passed). `-1` = never fail |
| `include-docs` | `false` | Also scan Markdown files |

## For AI coding agents (MCP server)

**Claude Code plugin** (MCP server + a skill that tells Claude when to check), in a Claude Code session:

```text
/plugin install ai-model-shutdown-check --marketplace abhi12337/ai-model-shutdown-check
```

On older Claude Code versions: `/plugin marketplace add abhi12337/ai-model-shutdown-check`, then `/plugin install ai-model-shutdown-check@aireviewready`.

**Codex and other agents that read `.agents/skills`:** copy [`.agents/skills/check-model-ids`](.agents/skills/check-model-ids/SKILL.md) into your repo's `.agents/skills/` (or `~/.agents/skills/`) and add the MCP server below.

Data note: only the model ID or file text your agent sends is processed at aireviewready.in; nothing is stored ([privacy](https://aireviewready.in/privacy/)).

**Or add only the MCP server:**

Let Claude Code, Codex, Cursor or VS Code check a model ID **before** it writes it. Free remote MCP server, no API key, nothing stored:

```bash
claude mcp add --transport http --scope user aireviewready-models https://aireviewready.in/mcp
```

Codex (`~/.codex/config.toml`):

```toml
[mcp_servers.aireviewready-models]
url = "https://aireviewready.in/mcp"
```

Tools: `check_model`, `scan_code`, `list_retiring`. Setup for other clients: https://aireviewready.in/agents/ · Listed in the official MCP Registry as `in.aireviewready/models`.

## Command line

Needs Node 18+.

```bash
npx -y https://aireviewready.in/tools/model-check.tgz          # scan the current folder (same package, from aireviewready.in)
npx github:abhi12337/ai-model-shutdown-check            # scan the current folder
npx github:abhi12337/ai-model-shutdown-check src --fail-within-days 30
npx github:abhi12337/ai-model-shutdown-check --json     # machine-readable output
```

Or clone and run `node check.js <path>`.

## What it scans and what it doesn't

- Code and config: `.py .js .ts .tsx .go .java .rb .cs .php .rs .yaml .yml .json .toml .env*` and more. Skips `node_modules`, `.git`, build folders and lock files.
- Long IDs (like `gpt-4o-2024-08-06`) match as whole tokens. Short IDs (`o3`, `gpt-5`, `gpt-4`) only match inside quotes or right after a `model` key, so a variable named `o3` is not flagged.
- **Plain aliases are only flagged if the vendor lists them.** For 14 Jan 2027, OpenAI's table lists only the dated snapshots above, not plain `gpt-4o` or `gpt-4.1`. If you call an alias, check `GET /v1/models` and its `shutdown_date`.
- Dates are copied from the vendors' official deprecation pages. The vendor's page wins if it changes; open an issue and the data is fixed the same day.

## Data

`models.json`: vendor, platform, model ID, shutdown date, recommended replacement and official source URL for every entry. Checked 7 Dec 2026 against the vendors' pages; the OpenAI January 2027 rows re-checked 11 Dec 2026.

The same data, with countdowns and migration notes, is on the [AI model retirement calendar](https://aireviewready.in/models/retirement-calendar/?s=mscgh) and the [GPT-4o shutdown page](https://aireviewready.in/models/gpt-4o-shutdown/?s=mscgh). Disclosure: AI Review Ready is my site.

## License

MIT
