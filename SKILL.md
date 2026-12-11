---
name: claude-swarm-workbench
description: Set up and operate a Dual-Harness Agent Workbench pairing Claude Code Desktop and OpenAI Codex CLI (with Gemini via Antigravity CLI as read-only advisor) on Windows (no WSL 2 required), featuring default-solo execution, on-demand workbench skill orchestration, shared AGENTS.md, and worktree/dirty-dir guardrails.
---

# Claude Swarm Workbench Skill

Use this skill when the user wants to set up, troubleshoot, or operate a **Dual-Harness AI Coding Workbench** pairing **Claude Code Desktop** (architectural planning, multi-file refactors, frontend/UX, `SKILL.md`/Hooks) and **OpenAI Codex CLI** (snappy Rust runtime, native `AGENTS.md`, managed `--worktree`, local-to-cloud `--cloud`), assisted by **Gemini via Antigravity CLI (`agy`)** (strictly read-only architect, log compressor & UX copy advisor).

---

## Architecture & Dual-Harness Pairing

| Role | Tool / CLI | Strength | Boundary |
| :--- | :--- | :--- | :--- |
| **Harness A: Architect, Refactor & Frontend** | Claude Code Desktop (`Code` tab) | Planning, multi-file refactors, UI/UX aesthetics, `SKILL.md` / Hooks | Runs **solo by default**; invokes `workbench` skill on demand (never forces heavy pipeline on simple tasks) |
| **Harness B: Fast Local/Worktree/Cloud Engineer** | OpenAI Codex CLI (`codex` / `--worktree` / `--cloud`) | Fast Rust runtime, native `AGENTS.md`, isolated worktrees, rigorous execution | Works independently in foreground OR via sandboxed scripts (`codex-ask` / `codex-worker` / `codex-review`) |
| **Read-Only Architect & UX Copy Advisor** | `agy-ask` (`agy --mode plan`) | Divergent brainstorming, long-log compression, natural UX copy | Strictly **read-only** (`agy-readonly.json` denies `write_file`); never edits code |

### Shared Truth & Cross-Harness Handoff
* **Single Source of Truth (`AGENTS.md`)**: Shared workspace rules live in `<ProjectsRoot>/AGENTS.md` (and optional `<repo>/AGENTS.md`). `<ProjectsRoot>/CLAUDE.md` imports `@AGENTS.md` to avoid drift.
* **On-Demand Orchestration (`~/.claude/skills/workbench/SKILL.md`)**: Multi-model dispatch rules are decoupled from global `CLAUDE.md` so simple projects stay fast and lightweight.
* **Zero-Pollution Handoff (`.agent/HANDOFF.md`)**: Excluded automatically via `.git/info/exclude` by `session-bootstrap.mjs` so Claude Code and Codex can pass state cleanly without polluting `git status`.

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

Then restart **Claude Desktop** and **Codex** sessions so `PATH`, `CLAUDE_CODE_GIT_BASH_PATH`, `AGENTS.md`, `workbench` skill, and the `SessionStart` hook take effect.

---

## Core Commands & Guardrails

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
```

### 2. `codex-ask` (Codex Read-Only Algorithm Audit & Red-Team)
```bash
# Strict read-only algorithm / data-engineering / leakage audit (default: gpt-6.2-astra + xhigh)
codex-ask <dir> "<task + hard constraints>"

# Red-team candidate proposals (e.g., Gemini's 3 ideas) to eliminate weak options & design MVP falsification
codex-ask --redteam <dir> "<proposals + data split & constraints>"
codex-ask --redteam --file <evidence.md> <dir> ["<extra question>"]

# Continue the same read-only session
codex-ask --resume <session_id> <dir> "<follow-up>"
```

### 3. `codex-worker` (Sandboxed Backend Worker with Worktree & Dirty-Dir Guard)
```bash
# Preferred: run in a Codex-managed isolated Git worktree (never touches current working tree)
codex-worker --worktree <repo_dir> "<interface contract + file scope + acceptance tests>"

# Run in-place inside a clean Git worktree (automatically blocked if uncommitted changes exist)
codex-worker <clean_worktree_dir> "<task>"

# Escape hatch when intentionally layering edits onto a dirty working tree
codex-worker --allow-dirty <worktree_dir> "<task>"

# Lower effort / override model / resume session
codex-worker --effort high <worktree_dir> "<task>"
codex-worker --resume <session_id> <worktree_dir> "<follow-up>"
```
- **Dirty-directory guard**: Blocks dispatch (`exit 1`) when running in-place on a Git repo with uncommitted changes unless `--worktree` or `--allow-dirty` is passed.
- **HEAD drift alert**: Warns in the receipt if Codex commits or switches branches during an in-place run.

### 4. `codex-review` (Two-Tier P0/P1 Code Review Gate)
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

## Key Engineering Pitfalls Solved

1. **Windows CRLF breaks Git Bash scripts**: All `scripts/bin/*` files are stored and installed as UTF-8 LF (`\n`).
2. **Headless `agy` empty output**: Never combine `--disable-slash-commands` with `--mode plan`, and always pass `--settings <windows-path-to-agy-readonly.json>` (via `cygpath -w`) so read-only commands are auto-approved while `write_file` is explicitly denied.
3. **`codex exec review` argument conflict**: `codex exec review` rejects `[PROMPT]` when combined with `--uncommitted` or `--base`. `codex-review` uses `codex exec -s read-only -o <file> -` via stdin instead, preserving custom P0/P1 rules and avoiding Windows command-line length limits.
4. **Over-orchestration & quota burn on simple tasks**: Moving multi-model rules out of global `CLAUDE.md` into an on-demand `workbench` skill keeps simple tasks fast, while `-o` output compression saves 80%+ Claude context when Codex is called.
5. **Zero-config project onboarding without Git pollution**: `session-bootstrap.mjs` injects a 3-line project fingerprint, copies `.claudeignore` if missing, and adds `.claudeignore`, `.claude/state.md`, and `.agent/HANDOFF.md` to `.git/info/exclude`.
