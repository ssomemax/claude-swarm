---
name: claude-swarm-workbench
description: Set up and operate a three-model Agent Workbench using Claude Code Desktop as orchestrator, Gemini (Antigravity CLI) as read-only architect & UX copy advisor, and OpenAI Codex CLI as sandboxed backend worker & two-tier code reviewer on Windows (no WSL 2 required).
---

# Claude Swarm Workbench Skill

Use this skill when the user wants to set up, troubleshoot, or operate a **multi-model AI coding workbench** centered on **Claude Code Desktop** (Orchestrator & Frontend) paired with **Gemini via Antigravity CLI (`agy`)** (Read-Only Architect & UX Copy Advisor) and **OpenAI Codex CLI (`codex`)** (Sandboxed Backend Worker & P0/P1 Code Reviewer).

---

## Architecture & Role Division

| Role | Tool / CLI | Strength | Boundary |
| :--- | :--- | :--- | :--- |
| **Orchestrator & Frontend Lead** | Claude Code Desktop (`Code` tab) | Best harness, UI/UX aesthetics, holistic integration | Plans, builds frontend, verifies diffs/tests, avoids burning quota on raw logs or massive backend chunks |
| **Independent Architect & UX Advisor** | `agy-ask` (`agy --mode plan`) | High communicability, divergent ideas, natural UX copy | Strictly **read-only** (`agy-readonly.json` denies `write_file`); never edits code directly |
| **Backend Worker & Strict Reviewer** | `codex-worker` / `codex-review` (`codex exec`) | Rigorous execution, backend/algorithms, adversarial P0/P1 review | Sandboxed (`workspace-write` / `read-only`); output compressed via `-o` to save 80%+ Claude context |

---

## Quick Setup (Windows Native, No WSL 2 Required)

### Prerequisites
1. **Git for Windows** (`C:\Program Files\Git\bin\bash.exe`)
2. **Node.js** (v18+)
3. **Claude Desktop** (Code tab, Claude Pro/Max)
4. **OpenAI Codex CLI** (`npm install -g @openai/codex`, signed in via ChatGPT Plus/Pro)
5. **Antigravity CLI** (`agy`, signed in via Google AI Pro/Ultra)

### Install Command
Run from the repository root in PowerShell (customize `-ProjectsRoot` to your workspace root):

```powershell
powershell -ExecutionPolicy Bypass -File ".\scripts\install-windows.ps1" -ProjectsRoot "D:\Projects"
```

Then restart **Claude Desktop** completely so `PATH`, `CLAUDE_CODE_GIT_BASH_PATH`, and the global `SessionStart` hook take effect.

---

## Core Commands & Model / Effort Controls

### 1. `agy-ask` (Gemini Read-Only Advisor)
```bash
# Independent architecture plan (double-blind: pass user's original words + context, NOT Claude's draft)
agy-ask <dir> "<task>"

# UX & copy review (2-4 char status labels, remove engineering jargon)
agy-ask --copy <dir> "<page audience, goal, current copy>"

# Compress long logs / unfamiliar modules / PDFs into <=200-char summary
agy-ask --summary <dir> "<task>"

# Override model / reasoning level (check available IDs with `agy models`)
agy-ask --model gemini-4-neon-xhigh <dir> "<task>"
agy-ask --summary --model gemini-4-neon-low <dir> "<task>"
```

### 2. `codex-worker` (Sandboxed Backend Worker)
```bash
# Delegate self-contained backend/algorithm module with fixed interface & acceptance criteria (default effort: xhigh)
codex-worker <worktree_dir> "<interface contract + file scope + acceptance tests>"

# Lower effort or override model for simpler modules
codex-worker --effort high <worktree_dir> "<task>"
codex-worker --model gpt-6.2-astra <worktree_dir> "<task>"

# Continue the same Codex session using the session_id printed in the receipt
codex-worker --resume <session_id> <worktree_dir> "<follow-up>"
```

### 3. `codex-review` (Two-Tier P0/P1 Code Review Gate)
```bash
# Review uncommitted changes (default effort: high)
codex-review --uncommitted <repo_dir>

# Review branch diff against main
codex-review <repo_dir> main

# High-sensitivity review (auth, login, RBAC, billing, external messaging)
codex-review --xhigh --uncommitted <repo_dir>
codex-review --xhigh <repo_dir> main
```
- **P0 (Blocker)**: Financial/data corruption, auth bypass, credential leaks, unintended external messages, crashes with concrete repro path.
- **P1 (Suggestion)**: Style, readability, minor refactors — logged without blocking merge.
- Max **2 review rounds**; escalate to human approval if still disputed.

---

## Key Engineering Pitfalls Already Solved by This Skill

1. **Windows CRLF breaks Git Bash scripts**: All `scripts/bin/*` files are stored and installed as UTF-8 LF (`\n`).
2. **Headless `agy` empty output**: Never combine `--disable-slash-commands` with `--mode plan`, and always pass `--settings <windows-path-to-agy-readonly.json>` (via `cygpath -w`) so read-only commands are auto-approved while `write_file` is explicitly denied.
3. **`codex exec review` argument conflict**: `codex exec review` rejects `[PROMPT]` when combined with `--uncommitted` or `--base`. `codex-review` uses `codex exec -s read-only -o <file> -` via stdin instead, preserving custom P0/P1 rules and avoiding Windows command-line length limits.
4. **Context bloat & permission popups**:
   - Both Codex wrappers use `-o` (`--output-last-message`) so only `session_id`, `git diff --stat`, and the final summary enter Claude's context (full logs saved to system temp dir).
   - Effort/model overrides use CLI flags (`--xhigh`, `--effort`, `--model`) rather than env-var prefixes (`CODEX_EFFORT=xhigh ...`), keeping `Bash(codex-review *)` allowlist matches intact.
5. **Zero-config project onboarding without Git pollution**:
   - `CLAUDE.md` traverses parent directories automatically (`~/.claude/CLAUDE.md` -> `<ProjectsRoot>/CLAUDE.md` -> `<project>/CLAUDE.md`).
   - A global `SessionStart` hook (`session-bootstrap.mjs`) injects a 3-line project fingerprint, copies `.claudeignore` if missing, and adds untracked `.claudeignore` / `.claude/state.md` to `.git/info/exclude` so `git status` stays clean.
