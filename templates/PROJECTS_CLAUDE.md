@AGENTS.md

# 工作区 Claude Code 补充说明
- `SessionStart` Hook 进入子项目时会自动补齐 `.claudeignore`、配置本地 `.git/info/exclude` 并注入项目指纹，不要重复整库 `ls`/`find` 摸家底。
- 除子项目专属 `CLAUDE.md` 明确要求外，一律默认单兵推进；需要调用 Gemini 或 Codex 时再按需触发 `workbench` 技能。
