# 工作区公共规范（Claude Code / Codex 共享）

本文件对当前工作区下所有子项目自动生效；若子项目根目录有专属 `AGENTS.md` 或 `CLAUDE.md`，以子项目内规则为准。

## 1. 静默验证命令映射
优先使用静默/短堆栈模式，禁止长日志刷屏：
- **Node / TS**：优先按 `package.json` 实际 scripts 调用，测试加 `--silent` / `--reporter=dot`（如 `npx vitest run --reporter=dot`、`npx jest --silent`），类型检查用 `npx tsc --noEmit`。
- **Python**：`pytest -q --tb=short --maxfail=3`（使用 `uv` 时用 `uv run pytest -q --tb=short --maxfail=3`）。
- **日志排障**：只看末 40 行或按 `ERROR|FAILED|Traceback|Exception` 过滤。

## 2. 高敏路径清单
改动涉及 `auth`、`login`、`permission`、`rbac`、`billing`、`payment`、`wallet`、`webhook`、`notify`、`email`、`.env` 或权限配置时，必须提高验证与审查级别（审查用 `xhigh` 深度，且严禁跳过边界测试）。

## 3. 跨工具交接约定（零 Git 污染）
- 跨 Harness（Claude Code ↔ Codex）或 `/compact` 前的临时交接摘要统一写入 `.agent/HANDOFF.md`（已被本地 `.git/info/exclude` 排除，绝不 `git add`）。
- 固定 4 栏（总计 ≤15 行）：
  1. **当前目标**
  2. **已定接口与约束**
  3. **已改文件与验证状态**
  4. **下一步交接给谁做什么**
