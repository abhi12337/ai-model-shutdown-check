---
name: check-model-ids
description: Use before writing, changing or recommending any OpenAI, Anthropic Claude or Google Gemini model ID (e.g. gpt-4o-mini, claude-3-5-sonnet-20241022, gemini-2.0-flash) in code, config, .env files or docs, and when an API call fails with model_not_found or "model has been deprecated". Checks whether the ID is shut down or retiring and gives the official replacement.
---

# Check model IDs before you write them

Your training data is older than the vendors' latest retirements, so a model ID you remember may already be shut down.

1. Before you write or keep a model ID, call the `check_model` tool of the `aireviewready-models` MCP server with that ID.
2. To review a whole file (code, config, `.env.example`), call `scan_code` with the file's text.
3. Act on the answer:
   - **SHUT DOWN** or **PAST ITS SHUTDOWN DATE**: do not use it. Propose the replacement the tool gives and tell the user, with the source link.
   - **RETIRING**: tell the user the shutdown date and the replacement; change it only if the user agrees.
   - **Not on the lists**: the vendor has not announced a shutdown that we track. Say so; do not invent a date.
4. To see what shuts down soon, call `list_retiring` (default: next 90 days).

If the MCP tools are not available, read https://aireviewready.in/data/models.json (same data: status, shutdown date, replacement, official source per model ID).
Only the model ID you check is sent to aireviewready.in; nothing is stored.
