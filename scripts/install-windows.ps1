#Requires -Version 5.1
<#
.SYNOPSIS
    在纯 Windows（无需 WSL 2）环境下安装 Claude Swarm Workbench：
    - 安装 UTF-8 LF 调度脚本到 %USERPROFILE%\.local\bin
    - 配置 CLAUDE_CODE_GIT_BASH_PATH 与 User PATH
    - 在指定的 ProjectsRoot 下部署公共 CLAUDE.md 与 _claude-template (含 SessionStart Hook)
    - 备份并部署全局规则文件与 ~/.claude/settings.json
.EXAMPLE
    powershell -ExecutionPolicy Bypass -File ".\scripts\install-windows.ps1" -ProjectsRoot "D:\Projects"
#>

param(
    [string]$ProjectsRoot = "D:\Projects",
    [string]$GitBashPath = "C:\Program Files\Git\bin\bash.exe"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$LocalBin = Join-Path $env:USERPROFILE ".local\bin"
$ClaudeDir = Join-Path $env:USERPROFILE ".claude"
$ClaudeWorkbenchSkillDir = Join-Path $ClaudeDir "skills\workbench"
$CodexDir = Join-Path $env:USERPROFILE ".codex"
$GeminiDir = Join-Path $env:USERPROFILE ".gemini"
$TemplateDst = Join-Path $ProjectsRoot "_claude-template"

New-Item -ItemType Directory -Force -Path $LocalBin, $ClaudeDir, $ClaudeWorkbenchSkillDir, $CodexDir, $GeminiDir, $ProjectsRoot, $TemplateDst | Out-Null

function Backup-IfExists($Path) {
    if (Test-Path $Path) {
        $bak = "$Path.bak.$(Get-Date -Format 'yyyyMMddHHmmss')"
        Copy-Item -Path $Path -Destination $bak -Force
        Write-Host "[BACKUP] $bak"
    }
}

# 1. 安装调度脚本（UTF-8 无 BOM + LF 换行）与只读策略
foreach ($name in @("agy-ask", "codex-ask", "codex-worker", "codex-review")) {
    $src = Join-Path $RepoRoot "scripts\bin\$name"
    $dst = Join-Path $LocalBin $name
    $content = ([System.IO.File]::ReadAllText($src, $Utf8NoBom)) -replace "`r`n", "`n"
    [System.IO.File]::WriteAllText($dst, $content, $Utf8NoBom)
    Write-Host "[OK] 已安装脚本: $dst (UTF-8 LF)"
}
Copy-Item -Path (Join-Path $RepoRoot "scripts\bin\agy-readonly.json") -Destination (Join-Path $LocalBin "agy-readonly.json") -Force
Write-Host "[OK] 已安装只读策略: $(Join-Path $LocalBin 'agy-readonly.json')"

# 2. 部署工作区级模板与公共 CLAUDE.md
Copy-Item -Path (Join-Path $RepoRoot "templates\.claudeignore") -Destination (Join-Path $TemplateDst ".claudeignore") -Force
Copy-Item -Path (Join-Path $RepoRoot "templates\session-bootstrap.mjs") -Destination (Join-Path $TemplateDst "session-bootstrap.mjs") -Force

$ProjectsAgentsDst = Join-Path $ProjectsRoot "AGENTS.md"
Backup-IfExists $ProjectsAgentsDst
Copy-Item -Path (Join-Path $RepoRoot "templates\PROJECTS_AGENTS.md") -Destination $ProjectsAgentsDst -Force

$ProjectsClaudeDst = Join-Path $ProjectsRoot "CLAUDE.md"
Backup-IfExists $ProjectsClaudeDst
Copy-Item -Path (Join-Path $RepoRoot "templates\PROJECTS_CLAUDE.md") -Destination $ProjectsClaudeDst -Force
Write-Host "[OK] 已部署工作区公共规范 (AGENTS.md / CLAUDE.md) 与 Hook 模板: $ProjectsRoot"

# 3. 备份并部署三套全局角色规则与按需 workbench 技能
$RuleMap = @(
    @{ Src = "templates\CLAUDE.global.md";    Dst = (Join-Path $ClaudeDir "CLAUDE.md") },
    @{ Src = "templates\WORKBENCH_SKILL.md";  Dst = (Join-Path $ClaudeWorkbenchSkillDir "SKILL.md") },
    @{ Src = "templates\CODEX_AGENTS.md";     Dst = (Join-Path $CodexDir "AGENTS.md") },
    @{ Src = "templates\GEMINI.md";           Dst = (Join-Path $GeminiDir "GEMINI.md") }
)
foreach ($item in $RuleMap) {
    Backup-IfExists $item.Dst
    Copy-Item -Path (Join-Path $RepoRoot $item.Src) -Destination $item.Dst -Force
    Write-Host "[OK] 已部署规则: $($item.Dst)"
}

# 4. 备份并部署 ~/.claude/settings.json（自动填入 SessionStart Hook 绝对路径）
$SettingsDst = Join-Path $ClaudeDir "settings.json"
Backup-IfExists $SettingsDst
$BootstrapPosix = (Join-Path $TemplateDst "session-bootstrap.mjs") -replace "\\", "/"
$SettingsContent = ([System.IO.File]::ReadAllText((Join-Path $RepoRoot "templates\settings.json"), $Utf8NoBom)).Replace("__BOOTSTRAP_SCRIPT_PATH__", $BootstrapPosix)
[System.IO.File]::WriteAllText($SettingsDst, $SettingsContent, $Utf8NoBom)
Write-Host "[OK] 已部署全局配置: $SettingsDst"

# 5. 设置用户级环境变量
if (Test-Path $GitBashPath) {
    [Environment]::SetEnvironmentVariable("CLAUDE_CODE_GIT_BASH_PATH", $GitBashPath, [EnvironmentVariableTarget]::User)
    Write-Host "[OK] 已设置 CLAUDE_CODE_GIT_BASH_PATH = $GitBashPath"
} else {
    Write-Warning "未找到 $GitBashPath，请手动设置 CLAUDE_CODE_GIT_BASH_PATH 指向你的 Git bash.exe。"
}

$CurrentUserPath = [Environment]::GetEnvironmentVariable("PATH", [EnvironmentVariableTarget]::User)
if (-not $CurrentUserPath) { $CurrentUserPath = "" }
$PathParts = $CurrentUserPath -split ";" | Where-Object { $_ -ne "" }

$ExtraPaths = @(
    $LocalBin,
    (Join-Path $env:APPDATA "npm"),
    (Join-Path $env:LOCALAPPDATA "agy\bin")
)

$Added = $false
foreach ($p in $ExtraPaths) {
    if ((Test-Path $p) -and ($PathParts -notcontains $p)) {
        $PathParts += $p
        $Added = $true
        Write-Host "[OK] 已加入 User PATH: $p"
    }
}
if ($Added) {
    [Environment]::SetEnvironmentVariable("PATH", ($PathParts -join ";"), [EnvironmentVariableTarget]::User)
}

Write-Host "`n安装完成！请完全退出并重启 PowerShell 与 Claude Desktop 使环境变量和 SessionStart Hook 生效。"
