<#
.SYNOPSIS
  构建后检查 HAP：BIN-only、4 页 FIT/ROUND 双形态页面齐全、单页 JS 严格小于 48KB、Lite 兼容性、API 10 基线与版本号。
.DESCRIPTION
  由 tools/build.ps1 在 pack-app 之后调用；也可以手工：
    pwsh -File tools/verify-build.ps1
  默认目标 HAP 版本号从 entry/src/main/config.json 读取；校验页面清单为 4 页
  （FIT 首页/游戏 + GT466 首页/游戏），并确认 API 兼容基线为 API 10、目标 API 23。
#>
[CmdletBinding()]
param(
  [string]$Hap = "",
  # v1.1.3：正式产物默认不含 jerry-snapshot 字节码 .bc（运行时解析同名 .js）。
  # 只有在做 -KeepBytecode 对照构建时才加 -AllowBytecode。
  [switch]$AllowBytecode
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot

if ([string]::IsNullOrWhiteSpace($Hap)) {
  $cfgPath = Join-Path $root "entry\src\main\config.json"
  $cfgText = Get-Content -Raw -Encoding UTF8 $cfgPath
  if ($cfgText -match '"name"\s*:\s*"([^"]+)"') { $vn = $Matches[1] } else { $vn = "unknown" }
  $Hap = "dist\unsigned\轻鸿贪吃蛇-v$vn-unsigned-final.hap"
}

$hapPath = if ([System.IO.Path]::IsPathRooted($Hap)) { $Hap } else { Join-Path $root $Hap }
if (-not (Test-Path $hapPath)) { throw "找不到 HAP：$hapPath" }

Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($hapPath)
$fail = 0
try {
  $entries = @{}
  foreach ($e in $zip.Entries) { $entries[$e.FullName] = $e.Length }

  $png = @($entries.Keys | Where-Object { $_ -match '\.(png|jpg|jpeg|bmp)$' })
  Write-Host "HAP 条目数 : $($entries.Count)"
  Write-Host "PNG 条目数 : $($png.Count)"
  if ($png.Count -gt 0) {
    Write-Host "PNG 残留：" -ForegroundColor Red
    $png | ForEach-Object { Write-Host "  $_" }
    $fail += 1
  }

  $required = @(
    'assets/js/MainAbility/app.js',
    'assets/js/MainAbility/pages/index/index.js',
    'assets/js/MainAbility/pages/index_r/index_r.js',
    'assets/js/MainAbility/pages/game/game.js',
    'assets/js/MainAbility/pages/game_r/game_r.js',
    'assets/js/MainAbility/common/hero.png.bin',
    'assets/js/MainAbility/common/ic_back.png.bin',
    'assets/js/MainAbility/common/ic_star.png.bin',
    'assets/js/MainAbility/common/ic_seed.png.bin',
    'assets/js/MainAbility/common/ic_gear.png.bin',
    'assets/js/MainAbility/common/ic_play.png.bin',
    'assets/js/MainAbility/common/ic_pause.png.bin',
    'assets/js/MainAbility/common/ic_leaf.png.bin',
    'assets/js/MainAbility/common/trophy.png.bin',
    'assets/js/MainAbility/common/tongue_r.png.bin',
    'assets/js/MainAbility/common/help_0.png.bin',
    'assets/js/MainAbility/common/fx_1.png.bin',
    'assets/js/MainAbility/common/f_bgm.png.bin',
    'assets/js/MainAbility/common/f_s00.png.bin',
    'assets/js/MainAbility/common/f_i42.png.bin',
    'assets/js/MainAbility/common/f_k0.png.bin',
    'assets/js/MainAbility/common/r_bgm.png.bin',
    'assets/js/MainAbility/common/r_s00.png.bin',
    'assets/js/MainAbility/common/r_i42.png.bin',
    'assets/js/MainAbility/common/r_k0.png.bin'
  )
  foreach ($r in $required) {
    if (-not $entries.ContainsKey($r)) {
      Write-Host "缺少页面或资源：$r" -ForegroundColor Red
      $fail += 1
    }
  }

  # API 基线与版本一致性（v1.1.1：最低兼容 API 10，目标 API 23）
  $srcCfgPath = Join-Path $root "entry\src\main\config.json"
  $srcCfg = Get-Content -Raw -Encoding UTF8 $srcCfgPath | ConvertFrom-Json
  $wantCode = $srcCfg.app.version.code
  $wantName = $srcCfg.app.version.name
  $cfgEntry = $zip.GetEntry('config.json')
  $manifestEntry = $zip.GetEntry('assets/js/MainAbility/manifest.json')
  if ($null -eq $cfgEntry -or $null -eq $manifestEntry) {
    Write-Host "缺少 config.json 或 assets/js/MainAbility/manifest.json" -ForegroundColor Red
    $fail += 1
  } else {
    $cfgReader = New-Object System.IO.StreamReader($cfgEntry.Open())
    try { $pkgCfg = $cfgReader.ReadToEnd() | ConvertFrom-Json } finally { $cfgReader.Dispose() }
    $mReader = New-Object System.IO.StreamReader($manifestEntry.Open())
    try { $manifest = $mReader.ReadToEnd() | ConvertFrom-Json } finally { $mReader.Dispose() }
    $apiCompat = [long]$pkgCfg.app.apiVersion.compatible
    $apiTarget = [long]$pkgCfg.app.apiVersion.target
    Write-Host ("API 版本   : compatible={0} target={1} minPlatformVersion={2}" -f $apiCompat, $apiTarget, $manifest.minPlatformVersion)
    if ($apiCompat -ne 40000010 -or $apiTarget -ne 60100023) {
      Write-Host "API 基线不符合 v1.1.1 预期（compatible=40000010 / target=60100023）" -ForegroundColor Red
      $fail += 1
    }
    if ([int]$manifest.minPlatformVersion -ne 10) {
      Write-Host "manifest.minPlatformVersion 应为 10" -ForegroundColor Red
      $fail += 1
    }
    if ([int]$manifest.versionCode -ne [int]$wantCode -or [string]$manifest.versionName -ne [string]$wantName -or
        [int]$pkgCfg.app.version.code -ne [int]$wantCode -or [string]$pkgCfg.app.version.name -ne [string]$wantName) {
      Write-Host "版本号与 entry/src/main/config.json 不一致：config=$($pkgCfg.app.version.name)($($pkgCfg.app.version.code)) manifest=$($manifest.versionName)($($manifest.versionCode))" -ForegroundColor Red
      $fail += 1
    }
    if (($pkgCfg.module.distroFilter.screenShape.value -join ',') -ne 'rect,circle' -or
        ($pkgCfg.module.distroFilter.screenWindow.value -join ',') -ne '408*480,466*466') {
      Write-Host "distroFilter 应仅适配 408x480 与 466x466（rect/circle）" -ForegroundColor Red
      $fail += 1
    }
    if ([string]$pkgCfg.app.bundleName -ne 'com.liteharmony.snake') {
      Write-Host "bundleName 应为 com.liteharmony.snake，实际 $($pkgCfg.app.bundleName)" -ForegroundColor Red
      $fail += 1
    }
    if ($pkgCfg.module.reqPermissions) {
      Write-Host "本应用不需要任何权限（reqPermissions 应为空）" -ForegroundColor Red
      $fail += 1
    }
    $pages = @($pkgCfg.module.js[0].pages)
    if ($pages.Count -ne 4 -or ($pages -join ',') -ne 'pages/index/index,pages/index_r/index_r,pages/game/game,pages/game_r/game_r') {
      Write-Host "pages 清单应为 4 页（FIT/GT 首页与游戏页），实际：$($pages -join ',')" -ForegroundColor Red
      $fail += 1
    }
  }

  $indexEntry = $zip.GetEntry('assets/entry/resources.index')
  if ($null -eq $indexEntry) {
    Write-Host "缺少资源索引：assets/entry/resources.index" -ForegroundColor Red
    $fail += 1
  } else {
    $indexReader = New-Object System.IO.StreamReader($indexEntry.Open())
    try {
      $indexBytes = New-Object System.IO.MemoryStream
      $indexReader.BaseStream.CopyTo($indexBytes)
      $indexText = [System.Text.Encoding]::ASCII.GetString($indexBytes.ToArray())
    } finally {
      $indexReader.Dispose()
    }
    foreach ($colorName in @('start_window_background', 'page_bg', 'page_fg')) {
      if (-not $indexText.Contains($colorName)) {
        Write-Host "资源索引缺少颜色：$colorName" -ForegroundColor Red
        $fail += 1
      }
    }
  }

  # 官方错误码 34：单个 js 页面超过 48KB 会导致安装端转换 BC 失败，必须严格小于 48KB。
  $pageJs = @($entries.Keys | Where-Object { $_ -match '^assets/js/MainAbility/pages/.+\.js$' })
  $over = @()
  foreach ($p in $pageJs) {
    if ($entries[$p] -ge 48KB) { $over += $p }
  }
  if ($over.Count -gt 0) {
    Write-Host "页面 JS 超过 48KB：" -ForegroundColor Red
    $over | ForEach-Object { Write-Host "  $_ ($([math]::Round($entries[$_] / 1KB, 1)) KB)" }
    $fail += 1
  }
  $maxPage = ($pageJs | ForEach-Object { $entries[$_] } | Measure-Object -Maximum).Maximum
  Write-Host ("页面 JS    : {0} 页，最大 {1:N1} KB（上限 48 KB）" -f $pageJs.Count, ($maxPage / 1KB))

  # Lite JS 引擎兼容性：最终 HAP 里的页面/公共 JS 不得含正则字面量或 ES6+ 语法
  # （正则字面量会让整页 eval 失败 → 模拟器/手表黑屏）
  $compatTmp = Join-Path ([System.IO.Path]::GetTempPath()) ("wriststocks-compat-" + [Guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Force -Path $compatTmp | Out-Null
  try {
    $jsFiles = @($entries.Keys | Where-Object { $_ -match '^assets/js/MainAbility/.+\.js$' })
    foreach ($j in $jsFiles) {
      $rel = $j -replace '^assets/js/MainAbility/', ''
      $dest = Join-Path $compatTmp ($rel -replace '/', '\')
      $dir = Split-Path -Parent $dest
      if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
      $je = $zip.GetEntry($j)
      $in = $je.Open()
      $out = [System.IO.File]::Create($dest)
      try { $in.CopyTo($out) } finally { $out.Dispose(); $in.Dispose() }
    }
    $nodeExe = (Get-Command node -ErrorAction SilentlyContinue).Source
    if (-not $nodeExe) {
      $fallbackNode = "C:\Program Files\Huawei\DevEco Studio\tools\node\node.exe"
      if (Test-Path -LiteralPath $fallbackNode) { $nodeExe = $fallbackNode }
    }
    if (-not $nodeExe) {
      Write-Host "找不到 node，无法执行 Lite JS 兼容性检查" -ForegroundColor Red
      $fail += 1
    } else {
      & $nodeExe (Join-Path $PSScriptRoot "check-lite-compat.js") $compatTmp
      if ($LASTEXITCODE -ne 0) {
        Write-Host "Lite JS 兼容性检查失败（正则字面量 / ES6 语法）" -ForegroundColor Red
        $fail += 1
      }
    }
  } finally {
    Remove-Item -LiteralPath $compatTmp -Recurse -Force -ErrorAction SilentlyContinue
  }

  $bc = @($entries.Keys | Where-Object { $_ -match '\.bc$' })
  Write-Host "字节码 .bc : $($bc.Count) 个"
  if ($AllowBytecode) {
    $bcMissing = @($pageJs | Where-Object {
      $bin = $_.Substring(0, $_.Length - 3) + '.bc'
      -not $entries.ContainsKey($bin)
    })
    Write-Host "无 .bc 的页面（信息，-AllowBytecode）：$($bcMissing.Count)"
  } elseif ($bc.Count -gt 0) {
    Write-Host "正式产物不应包含 .bc（运行时统一解析 .js）：" -ForegroundColor Red
    $bc | ForEach-Object { Write-Host "  $_ ($([math]::Round($entries[$_] / 1KB, 1)) KB)" }
    $fail += 1
  }
} finally {
  $zip.Dispose()
}

if ($fail -gt 0) {
  throw "构建检查失败（$fail 项）"
}
Write-Host "构建检查通过：BIN-only / 无字节码 / 4 页双形态页面齐全 / 页面 JS < 48KB / Lite JS 无正则字面量与 ES6 语法" -ForegroundColor Green
