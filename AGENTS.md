# AGENTS.md — 轻鸿贪吃蛇（LiteHarmonySnake）

> 面向接手本工程的开发者/Agent。这里是能直接提升后续工作效率的工程约束、构建入口与踩坑结论；玩法规则以 `entry/src/main/js/MainAbility/common/snake.js` 为准。

## 工程定位

- HarmonyOS **LiteWearable** 手表小游戏「轻鸿贪吃蛇」**1.0.0（1000）**，经典 MIDlet 游戏 `Snake EX 2-3.jar`（Snake EX2）的高还原重制版。
- 包名 `com.liteharmony.snake`，vendor `liteharmony`，作者「豚鼠」，仅 `liteWearable`，无网络权限。
- 兼容 `4.0.0(10)`（40000010），目标 SDK 26.0.1.130 / API 26（60100023）。
- 屏幕：FIT 5 Pro 408×480 方屏（`pages/index/index`、`pages/game/game`）+ GT 圆屏 466×466（`pages/index_r/index_r`、`pages/game_r/game_r`）；`distroFilter` 为 `rect/circle` + `408*480/466*466`。
- **工程路径必须保持纯 ASCII**（当前 `C:\Users\Administrator\Documents\DevEcoStudioProjects\LiteHarmonySnake`），中文路径会让 hvigor 报 `00306003`。工作区 `C:\Users\Administrator\Documents\轻鸿蒙开发` 只放资料、逆向档案与交付物。

## 构建与验证

- 环境：DevEco Studio 26.0.1.450（`C:\Program Files\Huawei\DevEco Studio`）/ SDK 26.0.1.130 / hvigor 6.26.22 / 内置 node；`tools/deveco-env.ps1` 自动探测 IDE 自带工具链，`tools/build.cmd` 是带 `-ExecutionPolicy Bypass` 的入口（`.cmd` 必须纯 ASCII）。
- 冒烟：`node tools/smoke.js`（或 `tools/build.ps1 -SkipPack`）；当前基线 **294 passed / 0 failed**。
- 全量构建：`tools/build.ps1` = smoke → hvigor release → `pack-app.ps1` → `verify-build.ps1`，产物在 `dist/unsigned/轻鸿贪吃蛇-v1.0.0-unsigned-final.{app,hap}`。
- `verify-build.ps1` 校验：4 页 JS < 48KB、4 页 `.bc` 转换、HAP 条目/PNG 0/字节码 0、Lite 兼容性扫描（正则字面量、箭头函数、模板字符串、const/let/class、Promise/async）、BIN-only。
- 当前产物：HAP **999,514 B** / SHA256 `393F6C439C55987DF1C49960ADBDECE901C34C6DA2B6D2C2A934C3C109CEF83D`；APP **922,457 B** / SHA256 `FC51732B28FC695C740C43EE1CB6B1EAF7D82D4FDE11E27A30502465EE0091B4`（改动源码后必须重新构建并同步更新文档中的哈希）。

## LiteWearable / ACE Lite 硬约束（重要）

1. **JS 引擎**：仅纯 ES5；禁止正则字面量（`/.../`）、箭头函数、模板字符串、`const/let/class`、Promise/async；页面 bundle > 48KB 会触发模拟器告警/真机安装风险。当前 4 页页面源码 JS 最大约 14.2KB，构建后的 webpack 单页 bundle 均 < 48KB（以构建输出为准）。
2. **单页 JS 是 webpack 合并产物**：页面最终体积不是源文件体积；新增模块后以构建输出为准。
3. **`if` 条件**：ACE Lite 下 `if="{{bannerText}}"` 这类**字符串条件可能不触发渲染**。需要显示/隐藏切换时用布尔字段（如 `hasBanner:false`，由 `showBanner/clearBanner` 维护，HML 写 `if="{{hasBanner}}"`）。根节点直接加 `if` 不触发重渲染。
4. **`<text>` 垂直居中**：不按 `line-height` 居中，必须在绝对定位下同时显式设置 `top`、`height`、`line-height`，并在模拟器截图中做像素核对（`.btn-text` FIT 为 `top:19px;height:30px;line-height:30px`，ROUND 为 `top:14px;height:26px;line-height:26px`；描边按钮再减 4px）。
5. **`stack` 不支持 flex**：需要横排/居中时一律用绝对定位坐标；`<div>` 只作纯色块容器，文字用独立绝对定位 `<text>`。
6. **模拟器堆上限**：即使用 `-hs 524288`，大 JSON 也可能 `JS HEAP OOM`；页面不要常驻大数组/长字符串，帮助页、地图等按需读取或紧凑存储。`content.js` 单文件 3.4KB。
7. **无头模拟器**：用 SDK `liteWearable\simulator\Simulator.exe`，工作目录必须设为 `liteWearable\bin`，否则 `InitFontEngine` 失败导致文字不渲染；独立无头模式不会驱动 JS 定时器/部分异步回调；截图脚本用 `--count 2`（首帧常为 blank），页面静态内容只推 1 帧时以 `lastPayload` 兜底保存。
8. **验收截图 staging**：不改交付包。解包 raw HAP（`entry/build/default/outputs/default/entry-default-unsigned.hap`），删 `.bc`，在 `app.js` 前置 env mock（storage/router/device），用 `%TEMP%\sn-patch.py` 在 onShow 末尾注入状态并调用 `this.renderAll(); this.stopTimer();`。注入的分数/进度为演示状态，文档/README 必须注明非真实游玩记录。

## 核心模块与数据

- `entry/src/main/js/MainAbility/common/`
  - `snake.js`（约 30KB）：纯规则引擎，无 DOM/系统 API。21 列 × 18 行；`TICK_MS=66`；`moveEvery=10-speed` 即每格 132–660ms；初始 6 节蛇身（头 (10,9) 朝右）；经典 + 极限、5 张迷宫（-1 无迷宫、0–4）+ 极限循环、奖励食物 25–75 分、10 种道具（1 加速、2 减速、3 穿墙、4 路障、5 奖励+24、6 缩短、7 增长、8 吞墙、9 食物传送、10 熄灯）、极限出口显示条件 `score > z + speed*10 + level*20`、吃出口后每 2 tick 缩一节至长度 2 过关、存档序列化 `pack/unpack/peek`。
  - `layout.js`：FIT `{round:false,w:408,h:480,cell:18,boardX:15,boardY:64,boardW:378,boardH:324,head:27,item:24,portal:30,tongue:33,obstacle:54,prefix:'f'}`；ROUND `{round:true,w:466,h:466,cell:16,boardX:65,boardY:82,boardW:336,boardH:288,head:24,item:21,portal:27,tongue:29,obstacle:48,prefix:'r'}`。
  - `store.js`：`sn_prefs`（`音效|模式|迷宫|速度` 默认 `1|0|-1|0`）、`sn_scores`（`bestClassic,bestLen,bestExtreme,bestLevel` 默认 `0,0,0,0`）、`sn_save`（`S1|mode|maze|speed|score|z|level|food|bonus|exit|items|snake`，<124 字节）、`sn_go`（开局意图 `new/resume`）。store 的 storage 读取带 600ms 超时回退，onInit 先用默认值渲染首屏。
  - `content.js`：8 页中文帮助（主题保留原版：目标/滑动操作/碰撞与边界/奖励食物/十种道具/迷宫与出口/最高分/舌头与技巧）。
  - `gesture.js`：滑动方向识别；`nav.js`：`router.replace` 页面切换（无返回栈，游戏内返回按钮自绘）。
- 页面：`pages/index` 首页（标题、新开局/继续游戏、最高分、玩法说明、设置、清除记录，视图由 `showHome/showSettings/showScores/showHelp` 条件挂载）、`pages/game` 游戏页（棋盘、分数 HUD、横幅、极限「舌」钮、暂停/结束浮层，由 `showPause/showOver/ready` 等条件挂载）；`*_r` 为圆屏独立一套 HML/CSS/JS（坐标、字号、图片前缀 `r_` 不同，不要复用 FIT 页面做缩放）。
- 素材：`common/` 下 169 张 PNG（`f_*` FIT、`r_*` GT 蛇身 s00..s35/头/尾、图标 i42..i58、背景、迷宫 k0..k8、舌头、帮助页 help_0..7、特效 fx_1..10、hero/trophy/ic_* 等），全部由 `tools/gen_assets.py` 从原 JAR 逆向素材超分/重绘生成；应用图标母版 `frames/app_icon_1024.png`，打包图标 92×92。
- 原版逆向档案（只读参考，不提交到工程）：`C:\Users\Administrator\Documents\轻鸿蒙开发\SnakeEX-逆向分析\`（unpacked/decompiled/extracted2/analysis/maps.json 等）。

## 已知限制

- **音效为静音占位**：设置中保留原版音效开关位但未内置音频（页面有中文说明），文档如实披露。
- 未做真机安装验证（未签名包需用户自行签名）；需复验：安装、触控滑动/点击、极限「舌」钮、暂停/继续与自动存档、圆屏视觉与 FIT 方屏裁切。
- 无网络权限，不采集/上传任何数据；最高分与存档仅存本机 `@system.storage`。

## 交付与仓库

- Git 仓库目标：`https://github.com/ydbeggar/LiteHarmonySnake.git`（`main`，tag `v1.0.0`）；`.sign/`、`dist/`、`entry/build/`、`.hvigor/`、`.idea/` 不入库。
- 工作区交付：`C:\Users\Administrator\Documents\轻鸿蒙开发\交付-轻鸿贪吃蛇-v1.0.0\`（app/hap、应用图标、24 张模拟器截图、使用说明、design-spec、变更与验收、源码 ZIP）；桌面放 `轻鸿贪吃蛇-v1.0.0-unsigned-final.{app,hap}` 与 `应用图标.png`。
- 本机 git 直连 GitHub 偶发超时/重置，重试即可；本机若 7897 代理未监听，不要配置 `http.proxy`。
