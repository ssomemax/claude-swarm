# Claude Swarm Workbench

一套以 **Claude Code Desktop** 为总控终端，联动 **Gemini（Antigravity CLI）** 与 **OpenAI Codex CLI** 的三模型 Agent 协同工作台（原生支持纯 Windows，无需 WSL 2），并遵循开放 Agent Skill 规范（内含 `SKILL.md`）。

> 理念参考：多模型协同本质上是管理学问题——让最擅长统筹与审美的模型站中枢，让最会发散和写人话的模型当只读军师，让最严谨的模型做沙箱后端施工与 P0/P1 合并门禁。

---

## 架构总览

```text
[ 你 ] ──(提需求 / 拍板)──▶ [ Claude Code Desktop (Code 标签页：主控 & 前端) ]
                                ├── agy-ask [--copy|--summary]  ──▶ [ Antigravity CLI / Gemini (严格只读规划 & 文案顾问) ]
                                ├── codex-worker [--effort]     ──▶ [ OpenAI Codex CLI (workspace-write 沙箱后端施工) ]
                                └── codex-review [--xhigh]      ──▶ [ OpenAI Codex CLI (read-only 两级 P0/P1 审查) ]
```

### 核心优化特性
* **80%+ 上下文降噪**：`codex-worker` / `codex-review` 使用 `codex exec -o` 仅回传 `session_id`、`git diff --stat` 与最终摘要，全量过程日志落盘至系统 Temp 目录，大幅节省 Claude Pro 额度。
* **新项目 0 配置自动就绪**：通过全局 `SessionStart` Hook（`session-bootstrap.mjs`）+ 工作区级 `CLAUDE.md` 向上继承，每次在你的项目根目录（如 `D:\Projects\`）打开任意新旧子项目时：
  1. 自动补齐缺失的 `.claudeignore`；
  2. 将未跟踪的 `.claudeignore` 与 `.claude/state.md` 写入 `.git/info/exclude`，**零污染 `git status`**；
  3. 自动注入 3 行项目指纹（技术栈 / npm scripts / Git 分支与脏文件数），省去首轮摸底 Token。
* **纯 Windows 开箱踩坑修复**：强制 UTF-8 LF 换行、自动设置 `CLAUDE_CODE_GIT_BASH_PATH`、`agy` 无头只读策略（`agy-readonly.json` + `cygpath -w`）、绕开 `codex exec review` 参数冲突与 Windows UTF-8 BOM 解析问题。
* **免弹窗参数设计**：用 `--xhigh` / `--effort` / `--model` 替代环境变量前缀，永久命中 `~/.claude/settings.json` 白名单。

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
1. 将 `agy-ask`、`agy-readonly.json`、`codex-worker`、`codex-review` 以 UTF-8 LF 安装到 `%USERPROFILE%\.local\bin`；
2. 配置用户级 `PATH` 与 `CLAUDE_CODE_GIT_BASH_PATH`；
3. 在 `<ProjectsRoot>` 部署公共 `CLAUDE.md` 与 `_claude-template/`（`.claudeignore` + `session-bootstrap.mjs`）；
4. 自动备份已有配置（`*.bak.<timestamp>`），部署三套角色规则文件（`~/.claude/CLAUDE.md`、`~/.codex/AGENTS.md`、`~/.gemini/GEMINI.md`）并合并注册 `~/.claude/settings.json` 权限与 `SessionStart` Hook。

安装完成后，**彻底退出并重启 Claude Desktop** 即可生效。

---

## 日常使用速查

### 在 Claude Desktop 中自然语言派活
* **双盲架构方案**：*“先别改代码，自己出一份重构方案，同时用 `agy-ask` 让 Gemini 独立出一份对比。”*
* **长日志/模块压缩**：*“用 `agy-ask --summary` 把 `logs/error.log` 压成 200 字以内要点。”*
* **前端文案体检**：*“写完这页初版后，用 `agy-ask --copy` 让 Gemini 精简状态标签和提示文案。”*
* **成块后端外包**：*“接口按 `types/api.ts` 定死，把核心计算模块派给 `codex-worker` 写，你读 diff 跑测试。”*
* **合入前审查**：*“跑一遍 `codex-review --uncommitted`，确认 P0 为 0 再提交。”*

### 模型与推理强度调整

| 工具 | 调整方式 | 常用档位示例 |
| :--- | :--- | :--- |
| **`agy-ask`** | `--model <模型ID>` 或环境变量 `AGY_MODEL` | 速览：`gemini-4-neon-low`<br>默认：`gemini-4-neon-high`<br>深思：`gemini-4-neon-xhigh` |
| **`codex-worker`** | `--effort <low\|medium\|high\|xhigh>`、`--high`、`--xhigh`、`--model <模型>` | 常规后端：`--effort high`<br>默认/核心算法：`--xhigh` |
| **`codex-review`** | `--effort <level>`、`--high`、`--xhigh`、`--model <模型>` | 日常审查：默认 `high`<br>资金/鉴权/外发消息：`--xhigh` |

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
│       ├── codex-worker              # Codex 沙箱施工脚本（-o 降噪 + --resume）
│       └── codex-review              # Codex 两级 P0/P1 只读审查脚本
└── templates/
    ├── CLAUDE.global.md              # ~/.claude/CLAUDE.md 全局主控与节流规则
    ├── PROJECTS_CLAUDE.md            # <ProjectsRoot>/CLAUDE.md 工作区公共规范
    ├── CODEX_AGENTS.md               # ~/.codex/AGENTS.md Codex 执行与审查规则
    ├── GEMINI.md                     # ~/.gemini/GEMINI.md Gemini 军师与文案规则
    ├── settings.json                 # ~/.claude/settings.json 权限与 Hook 模板
    ├── .claudeignore                 # 默认项目忽略模板
    └── session-bootstrap.mjs         # SessionStart Hook（项目指纹 + 零污染初始化）
```

## License

MIT
