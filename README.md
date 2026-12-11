# Claude Swarm Workbench

一套将 **Claude Code Desktop** 与 **OpenAI Codex CLI** 双主驾配对（Dual-Harness Pairing），并辅以 **Gemini（Antigravity CLI）** 担任只读军师/文案顾问的纯 Windows 多模型 Agent 工作台（无需 WSL 2，遵循开放 Agent Skill 规范）。

> 核心理念：**默认单兵快跑，重活按需升档**。让 Claude Code 负责架构规划、多文件重构、前端视觉与 `SKILL.md`/Hooks；让 Codex CLI 发挥 Rust 秒开、原生 `AGENTS.md`、托管 `--worktree` 与 `--cloud` 云端执行优势；双方共享同一份 `AGENTS.md` 真相源与 `.agent/HANDOFF.md` 交接文件。

---

## 架构总览

```text
                       ┌── 简单任务 / 独立后端 / --worktree / --cloud ──▶ [ Codex CLI (独立前台主驾) ]
                       │                                                          ▲
[ 你 ] ──(按任务路由)──┤                    共读 AGENTS.md + .agent/HANDOFF.md     │ (按需接力)
                       │                                                          ▼
                       └── 架构规划 / 大重构 / 前端 / Skill & Hooks ────▶ [ Claude Code Desktop (默认单兵) ]
                                                                             │ (仅点名/按需触发 workbench 技能)
                                                                             ├── agy-ask [--copy|--summary]          ──▶ Gemini 只读军师 / 文案 / 摘要
                                                                             ├── codex-ask [--redteam] [--file]      ──▶ Codex 只读算法审计 / 红蓝对抗
                                                                             ├── codex-worker [--worktree] [--effort]──▶ Codex 隔离工作树后端施工
                                                                             └── codex-review [--xhigh]              ──▶ Codex 两级 P0/P1 合入审查
```

### 核心特性
* **默认单兵 + 按需编排（不再杀鸡用牛刀）**：全局 `CLAUDE.md` 与工作区规则已彻底瘦身，多模型协同手册下沉至 `~/.claude/skills/workbench/SKILL.md`；简单项目直接单兵快进快出，仅在点名或严肃项目显式声明时拉起全套协同。
* **Claude Code + Codex CLI 双主驾共享真相源**：
  * 工作区公共规范统一维护在 `<ProjectsRoot>/AGENTS.md`，`<ProjectsRoot>/CLAUDE.md` 通过 `@AGENTS.md` 引用，避免双份配置漂移；
  * 跨 Harness 交接摘要统一写入 `.agent/HANDOFF.md`（由 `SessionStart` Hook 自动加入 `.git/info/exclude`，零污染 `git status`）。
* **硬隔离与工程护栏**：
  * `agy-ask` 物理锁死 `--mode plan` + `agy-readonly.json`（显式 `deny write_file(*)`）；
  * `codex-ask` / `codex-review` 物理锁死 `-s read-only`；
  * `codex-worker` 支持 `--worktree` 原生托管隔离工作树、默认**脏目录硬拦截**（`--allow-dirty` 逃生开关）与 **HEAD 漂移告警**。
* **80%+ 上下文降噪与免弹窗白名单**：Codex 系列脚本全部采用 `-o` 仅回传 `session_id`、`git diff --stat` 与最终摘要（全量日志落盘至 Temp 目录）；推理强度统一用 `--xhigh` / `--effort` / `--model` 参数传递，永久命中 `~/.claude/settings.json` 白名单。

---

## 前置依赖（Windows）

1. **Git for Windows**（自带 Git Bash：`C:\Program Files\Git\bin\bash.exe`）
2. **Node.js**（v18+）
3. **Claude Desktop**（切换到 **Code** 标签页，登录 Claude Pro / Max）
4. **OpenAI Codex CLI**：`npm install -g @openai/codex`，运行 `codex` 登录 ChatGPT Plus / Pro
5. **Antigravity CLI（`agy`）**：安装并登录 Google AI Pro / Ultra，可用 `agy models` 查看可用模型

---

## 一键安装（Windows）

克隆本仓库后，在 PowerShell 中运行安装脚本（可通过 `-ProjectsRoot` 指定你的本地项目根目录，默认 `D:\Projects`）：

```powershell
powershell -ExecutionPolicy Bypass -File ".\scripts\install-windows.ps1" -ProjectsRoot "D:\Projects"
```

安装脚本会自动完成：
1. 将 `agy-ask`、`agy-readonly.json`、`codex-ask`、`codex-worker`、`codex-review` 以 UTF-8 LF 安装到 `%USERPROFILE%\.local\bin`；
2. 配置用户级 `PATH` 与 `CLAUDE_CODE_GIT_BASH_PATH`；
3. 在 `<ProjectsRoot>` 部署共享真相源 `AGENTS.md`、薄封装 `CLAUDE.md` 与 `_claude-template/`（`.claudeignore` + `session-bootstrap.mjs`）；
4. 自动备份已有配置（`*.bak.<timestamp>`），部署全局规则（`~/.claude/CLAUDE.md`、`~/.codex/AGENTS.md`、`~/.gemini/GEMINI.md`）、按需技能 `~/.claude/skills/workbench/SKILL.md` 与 `~/.claude/settings.json`。

安装完成后，**彻底退出并重启 Claude Desktop 与 Codex 会话**即可生效。

---

## 日常使用速查

### 双主驾分工建议
* **直接开 Codex CLI（`codex` / `codex --worktree` / `codex --cloud`）**：简单脚本、单点修 Bug、写单测、独立后端、云端异步任务（省 Claude Pro 额度）。
* **开 Claude Code Desktop**：0→1 架构设计、多文件重构、前端视觉/动效、复杂 Skill/Hook 流水线；需要外部模型时直接点名触发 `workbench` 技能：
  * **双盲架构方案**：*“自己出一份方案，同时用 `agy-ask` 让 Gemini 独立出一份对比。”*
  * **长日志/模块压缩**：*“用 `agy-ask --summary` 把 `logs/error.log` 压成 200 字要点。”*
  * **前端文案体检**：*“用 `agy-ask --copy` 让 Gemini 精简状态标签和提示文案。”*
  * **算法/微调红蓝对抗**：*“先用 `agy-ask` 提 3 个破局方案，再交给 `codex-ask --redteam` 淘汰不靠谱方案并设计最小证伪实验。”*
  * **隔离工作树派活**：*“用 `codex-worker --worktree` 把核心后端模块派给 Codex 实现。”*
  * **合入前审查**：*“跑一遍 `codex-review --uncommitted`（涉及权限/资金加 `--xhigh`），确认 P0 为 0 再合入。”*
* **严肃大项目强制启用全套协同**：只需在该项目根目录的 `CLAUDE.md` 中放一行：
  ```markdown
  @AGENTS.md
  本项目启用全量多模型协同（按 `workbench` 技能执行）：大方案双盲、成块后端派 Codex、合入前必跑 `codex-review`。
  ```

### 工具与参数速查

| 工具 | 常用模式 / 参数 | 默认档位 |
| :--- | :--- | :--- |
| **`agy-ask`** | `[--copy\|--summary] [--model <模型ID>]` | `gemini-4-neon-high`（严格只读） |
| **`codex-ask`** | `[--redteam] [--file <证据包.md>] [--effort <level>] [--resume <id>]` | `gpt-6.2-astra` + `xhigh`（严格只读） |
| **`codex-worker`** | `[--worktree] [--allow-dirty] [--effort <level>] [--model <模型>] [--resume <id>]` | `xhigh`（`workspace-write` + 脏目录拦截） |
| **`codex-review`** | `[--uncommitted] [--xhigh\|--effort <level>] [--model <模型>]` | `high`（高敏 `--xhigh`，严格只读） |

---

## 目录结构

```text
claude-swarm-workbench/
├── SKILL.md                          # Agent Skill 规范入口文件
├── README.md                         # 项目说明文档
├── LICENSE                           # MIT License
├── scripts/
│   ├── install-windows.ps1           # Windows 一键部署脚本（自动备份已有配置）
│   └── bin/
│       ├── agy-ask                   # Gemini 只读架构师 / 文案顾问 / 摘要脚本
│       ├── agy-readonly.json         # agy 无头模式只读权限策略
│       ├── codex-ask                 # Codex 只读算法审计 / 红蓝对抗脚本
│       ├── codex-worker              # Codex 沙箱施工脚本（--worktree + 脏目录拦截 + HEAD 检测）
│       └── codex-review              # Codex 两级 P0/P1 只读审查脚本
└── templates/
    ├── CLAUDE.global.md              # ~/.claude/CLAUDE.md 全局极简底线（默认单兵）
    ├── WORKBENCH_SKILL.md            # ~/.claude/skills/workbench/SKILL.md 按需协同技能
    ├── PROJECTS_AGENTS.md            # <ProjectsRoot>/AGENTS.md 跨工具共享真相源
    ├── PROJECTS_CLAUDE.md            # <ProjectsRoot>/CLAUDE.md 薄封装（@AGENTS.md）
    ├── CODEX_AGENTS.md               # ~/.codex/AGENTS.md Codex 对等主驾与审查规范
    ├── GEMINI.md                     # ~/.gemini/GEMINI.md Gemini 军师与文案规则
    ├── settings.json                 # ~/.claude/settings.json 权限与 Hook 模板
    ├── .claudeignore                 # 默认项目忽略模板
    └── session-bootstrap.mjs         # SessionStart Hook（指纹 + .agent/HANDOFF.md 零污染）
```

## License

MIT
