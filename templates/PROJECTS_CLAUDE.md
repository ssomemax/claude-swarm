# 工作区公共规范（所有子项目自动向上继承）

本文件对当前工作区下所有现有及未来新建子项目自动生效；若某个子项目根目录有专属 `CLAUDE.md`，以子项目内规则为最高优先级。

## 1. 全栈静默验证命令映射
执行测试、类型检查或构建时，优先使用静默/短堆栈模式，禁止将长篇全量日志刷进上下文：
- **Node / TS 前端或全栈**：优先按 `package.json` 实际 scripts 调用，测试加 `--silent` / `--reporter=dot`（如 `npx vitest run --reporter=dot`、`npx jest --silent`），类型检查用 `npx tsc --noEmit`。
- **Python 后端**：`pytest -q --tb=short --maxfail=3`（若项目使用 `uv`，用 `uv run pytest -q --tb=short --maxfail=3`）。
- **日志排障**：只取末尾 40 行或按 `ERROR|FAILED|Traceback|Exception` 过滤；超过 200 行的原始日志先交 `agy-ask --summary` 提炼 200 字以内摘要。

## 2. 统一三模型编排边界（禁止递归内耗）
- 本工作区统一以 **Claude Code Desktop** 为唯一总控：
  - **独立双盲方案 / 长文档摘要 / UX 文案审阅** → `agy-ask <目录> "<任务>"`、`agy-ask --summary` 或 `agy-ask --copy`
  - **接口已定死的成块后端 / 算法 / 数据处理** → `codex-worker <工作树目录> "<任务>"`（默认 `xhigh`，可用 `--effort high` 调整）
  - **合入前两级代码审查** → `codex-review <目录> [基准分支]` 或 `codex-review --uncommitted <目录>`
- **高敏路径自动升档**：改动涉及 `auth`、`login`、`permission`、`rbac`、`billing`、`payment`、`wallet`、`webhook`、`notify`、`email`、`.env` 或权限配置时，审查必须加 `--xhigh`（即 `codex-review --xhigh ...`）。
- **禁止循环调用**：派给 `codex-worker` 的任务中明确要求其独立完成编码与自测，不要在 Codex 内反向调用外部递归规划 MCP。

## 3. 新建项目与零污染约定
- `SessionStart` Hook 会在进入子项目时自动补齐缺失的 `.claudeignore` 并写入 `.git/info/exclude`，同时注入 3 行项目指纹——**不要重复整库 `ls`/`find` 摸家底**。
- 跨子任务或 `/compact` 前的临时交接摘要统一写到 `.claude/state.md`（≤15 行，已被本地 exclude，绝不 `git add`）。
