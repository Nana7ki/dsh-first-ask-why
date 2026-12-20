# Changelog

## 0.1.1 (2026-12-20)

- Mount the plugin from its bundle so a normal DSH install exposes `first_ask_why` without a manual patch.
- Follow the active local workspace for reminders and all three actions, including after a directory change. Skip remote or ambiguous workspaces.
- Keep literal card text intact. Clearing removes the reminder, while the tool schema stays registered.
- Remove an unused Cordis peer declaration. Add bundle, workspace, migration and adapter checks.
- If you inserted this plugin manually, remove that insertion as described in the [upgrade guide](README.md). Existing card files keep their format.

## v0.1.0 (2026-12-18)
- Initial minimal release of `dsh-first-ask-why`.
- Single tool slot `first_ask_why` (`set` / `show` / `clear`) with per-workspace `.first-ask-why.json`.
- Dynamic `systemPrompt` injection (`0` tokens when idle, `~100` tokens when active, strict 320-char cap).
- Zero external dependencies, atomic file writes, and safe fallback on corrupt JSON.
