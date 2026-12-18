# Changelog

## v0.1.0 (2026-12-18)
- Initial minimal release of `dsh-first-ask-why`.
- Single tool slot `first_ask_why` (`set` / `show` / `clear`) with per-workspace `.first-ask-why.json`.
- Dynamic `systemPrompt` injection (`0` tokens when idle, `~100` tokens when active, strict 320-char cap).
- Zero external dependencies, atomic file writes, and safe fallback on corrupt JSON.
