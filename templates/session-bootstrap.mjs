#!/usr/bin/env node
/**
 * Claude Code Global SessionStart Hook for <ProjectsRoot>\*
 * 功能（只补缺失项、绝不覆盖用户已有文件）：
 * 1. 自动从脚本所在目录 (<ProjectsRoot>\_claude-template\session-bootstrap.mjs) 推断 ProjectsRoot，
 *    也支持通过命令行第 1 参数或环境变量 CLAUDE_WORKBENCH_PROJECTS_ROOT 指定。
 * 2. 仅对 <ProjectsRoot>\<子目录> 生效（跳过 _claude-template 与工作区之外的目录）。
 * 3. 若项目根目录缺少 .claudeignore，自动从 _claude-template 复制。
 * 4. 若项目为 Git 仓库（含 worktree），将未跟踪的 .claudeignore、.claude/state.md 与 .agent/HANDOFF.md 写入 .git/info/exclude（零污染 git status）。
 * 5. 向 stdout 输出 3 行高密度项目指纹，直接注入 Claude 首轮上下文，省去摸底 Token。
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_PROJECTS_ROOT = path.resolve(SCRIPT_DIR, "..");
const PROJECTS_ROOT = path.resolve(
  process.argv[2] || process.env.CLAUDE_WORKBENCH_PROJECTS_ROOT || DEFAULT_PROJECTS_ROOT
);
const TEMPLATE_DIR = SCRIPT_DIR;
const TEMPLATE_IGNORE = path.join(TEMPLATE_DIR, ".claudeignore");

function normalizeWinPath(p) {
  if (!p) return "";
  const trimmed = p.trim();
  const m = trimmed.match(/^\/([a-zA-Z])\/(.*)$/);
  if (m) {
    return path.resolve(`${m[1].toUpperCase()}:\\${m[2].replace(/\//g, "\\")}`);
  }
  return path.resolve(trimmed);
}

function readHookStdinCwd() {
  try {
    if (process.stdin.isTTY) return "";
    const fd = 0;
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() && !stat.isFIFO() && !stat.isSocket()) return "";
    const raw = fs.readFileSync(fd, "utf8");
    if (!raw || !raw.trim()) return "";
    const parsed = JSON.parse(raw);
    return parsed.cwd || parsed.project_dir || "";
  } catch {
    return "";
  }
}

function resolveProjectDir() {
  const fromEnv = process.env.CLAUDE_PROJECT_DIR;
  if (fromEnv) return normalizeWinPath(fromEnv);
  const fromStdin = readHookStdinCwd();
  if (fromStdin) return normalizeWinPath(fromStdin);
  return normalizeWinPath(process.cwd());
}

function isInsideProjectsSubdir(projectDir) {
  const rel = path.relative(PROJECTS_ROOT, projectDir);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return false;
  const firstSegment = rel.split(path.sep)[0];
  if (!firstSegment || firstSegment.toLowerCase() === "_claude-template") return false;
  return true;
}

function safeGit(projectDir, args) {
  try {
    return execFileSync("git", args, {
      cwd: projectDir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 1500,
    }).trim();
  } catch {
    return "";
  }
}

function ensureLocalExcludes(projectDir) {
  const gitCommonDir = safeGit(projectDir, ["rev-parse", "--git-common-dir"]);
  if (!gitCommonDir) return false;
  const resolvedGitDir = path.isAbsolute(gitCommonDir)
    ? gitCommonDir
    : path.resolve(projectDir, gitCommonDir);
  const infoDir = path.join(resolvedGitDir, "info");
  const excludeFile = path.join(infoDir, "exclude");

  try {
    fs.mkdirSync(infoDir, { recursive: true });
    const existing = fs.existsSync(excludeFile)
      ? fs.readFileSync(excludeFile, "utf8")
      : "";
    const lines = new Set(existing.split(/\r?\n/).map((l) => l.trim()));
    const toAdd = [];

    const isTracked = safeGit(projectDir, ["ls-files", ".claudeignore"]) !== "";
    if (!isTracked && !lines.has(".claudeignore")) {
      toAdd.push(".claudeignore");
    }
    if (!lines.has(".claude/state.md")) {
      toAdd.push(".claude/state.md");
    }
    if (!lines.has(".agent/HANDOFF.md")) {
      toAdd.push(".agent/HANDOFF.md");
    }

    if (toAdd.length > 0) {
      const prefix = existing.length > 0 && !existing.endsWith("\n") ? "\n" : "";
      const block = `${prefix}# Auto-managed by claude-swarm-workbench session-bootstrap.mjs\n${toAdd.join("\n")}\n`;
      fs.appendFileSync(excludeFile, block, "utf8");
    }
    return true;
  } catch {
    return false;
  }
}

function ensureClaudeIgnore(projectDir) {
  const target = path.join(projectDir, ".claudeignore");
  if (fs.existsSync(target)) return "已存在";
  if (!fs.existsSync(TEMPLATE_IGNORE)) return "模板缺失";
  try {
    fs.copyFileSync(TEMPLATE_IGNORE, target);
    return "已自动生成";
  } catch {
    return "生成失败";
  }
}

function detectStack(projectDir) {
  const stacks = [];
  const scriptsSummary = [];

  const pkgPath = path.join(projectDir, "package.json");
  if (fs.existsSync(pkgPath)) {
    stacks.push("Node/JS");
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8").replace(/^\uFEFF/, ""));
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (deps.next) stacks.push("Next.js");
      else if (deps.react) stacks.push("React");
      else if (deps.vue) stacks.push("Vue");
      if (deps.typescript) stacks.push("TS");
      const scripts = pkg.scripts || {};
      for (const k of ["dev", "build", "test", "lint", "typecheck"]) {
        if (scripts[k]) scriptsSummary.push(k);
      }
    } catch {
      // ignore invalid json
    }
  }

  if (fs.existsSync(path.join(projectDir, "pyproject.toml"))) {
    stacks.push(fs.existsSync(path.join(projectDir, "uv.lock")) ? "Python(uv)" : "Python");
  } else if (fs.existsSync(path.join(projectDir, "requirements.txt"))) {
    stacks.push("Python");
  }

  if (
    fs.existsSync(path.join(projectDir, "docker-compose.yml")) ||
    fs.existsSync(path.join(projectDir, "compose.yaml"))
  ) {
    stacks.push("Docker");
  }

  return {
    stack: stacks.length > 0 ? stacks.join("+") : "通用/空目录",
    scripts: scriptsSummary.length > 0 ? scriptsSummary.join("/") : "无",
  };
}

function main() {
  const projectDir = resolveProjectDir();
  if (!isInsideProjectsSubdir(projectDir)) {
    process.exit(0);
  }

  const ignoreStatus = ensureClaudeIgnore(projectDir);
  const isGit = ensureLocalExcludes(projectDir);
  const { stack, scripts } = detectStack(projectDir);

  let gitInfo = "非 Git 仓库";
  if (isGit) {
    const branch = safeGit(projectDir, ["rev-parse", "--abbrev-ref", "HEAD"]) || "detached";
    const statusRaw = safeGit(projectDir, ["status", "--short"]);
    const dirtyCount = statusRaw ? statusRaw.split(/\r?\n/).filter(Boolean).length : 0;
    gitInfo = `分支=${branch}, 未提交=${dirtyCount}`;
  }

  const hasProjectAgentsMd = fs.existsSync(path.join(projectDir, "AGENTS.md"));
  const hasProjectClaudeMd = fs.existsSync(path.join(projectDir, "CLAUDE.md"));
  const rulesSummary =
    hasProjectAgentsMd || hasProjectClaudeMd
      ? [hasProjectAgentsMd ? "AGENTS.md" : null, hasProjectClaudeMd ? "CLAUDE.md" : null]
          .filter(Boolean)
          .join("+")
      : `继承 ${path.join(PROJECTS_ROOT, "AGENTS.md")}`;

  let handoffSummary = "无";
  if (fs.existsSync(path.join(projectDir, ".agent", "HANDOFF.md"))) {
    handoffSummary = "有(.agent/HANDOFF.md，可先读交接)";
  } else if (fs.existsSync(path.join(projectDir, ".claude", "state.md"))) {
    handoffSummary = "有(.claude/state.md，旧交接文件)";
  }

  const out = [
    `[工作台就绪] 项目=${path.basename(projectDir)} | 栈=${stack} | npm scripts=${scripts}`,
    `Git=${gitInfo} | .claudeignore=${ignoreStatus} | 项目规则=${rulesSummary} | 交接=${handoffSummary}`,
    `协同模式=默认单兵（按需触发 workbench 技能）`,
  ];
  process.stdout.write(out.join("\n") + "\n");
}

main();
