# 贪吃蛇EX2 · SnakeEX2

<img src="docs/images/icon.png" width="128" alt="贪吃蛇EX2图标">

经典 MIDlet 游戏 **Snake EX2**（`Snake EX 2-3.jar`）的 HarmonyOS **LiteWearable** 手表重制版：保留原版玩法、像素素材风格与经典/极限双模式，针对手表小屏重新布局，对原版低分辨率素材做超分/重绘，并将界面与玩法说明全部汉化。

- 应用名：**贪吃蛇EX2**（独立应用，不并入「轻鸿」系列）
- 代码仓库：`https://github.com/ydbeggar/SnakeEX2`
- 包名：`com.tunshu.snakeex2`　vendor：`tunshu`　作者：豚鼠　版本：**1.1.0（1100）**
- 适用：**HUAWEI WATCH FIT 5 Pro**（408×480 方屏）与 **GT 系列圆屏**（466×466）
- 技术基线：纯 ES5 + ACE Lite 声明式 UI（`.hml/.css/.js`），无网络权限，完全离线
- 测试：**340 项冒烟测试全部通过**；release 构建与无头模拟器 26 张全界面截图验收通过

> 截图由无头模拟器 + 演示状态注入生成，用于展示界面效果，分数/进度非真实游玩记录。

## 截图

### FIT 5 Pro · 408×480 方屏

| 首页 | 首页（有存档） | 设置 | 最高分 |
| --- | --- | --- | --- |
| ![首页](docs/images/home.jpg) | ![首页存档](docs/images/home-save.jpg) | ![设置](docs/images/settings.jpg) | ![最高分](docs/images/scores.jpg) |

| 玩法说明 · 目标 | 玩法说明 · 边缘点击 | 玩法说明 · 十种道具 | 经典模式 |
| --- | --- | --- | --- |
| ![玩法目标](docs/images/help-1.jpg) | ![边缘点击](docs/images/help-edge.jpg) | ![十种道具](docs/images/help-5.jpg) | ![经典模式](docs/images/game-classic.jpg) |

| 极限模式（道具/迷宫/出口/舌） | 路障效果 | 熄灯效果 | 暂停/游戏结束 |
| --- | --- | --- | --- |
| ![极限模式](docs/images/game-extreme.jpg) | ![路障](docs/images/game-obstacle.jpg) | ![熄灯](docs/images/game-dark.jpg) | ![暂停](docs/images/pause.jpg) / ![游戏结束](docs/images/over.jpg) |

### GT 圆屏 · 466×466

| 首页 | 首页（有存档） | 设置 | 最高分 |
| --- | --- | --- | --- |
| ![圆屏首页](docs/images/round-home.jpg) | ![圆屏首页存档](docs/images/round-home-save.jpg) | ![圆屏设置](docs/images/round-settings.jpg) | ![圆屏最高分](docs/images/round-scores.jpg) |

| 玩法说明 · 目标 | 玩法说明 · 边缘点击 | 玩法说明 · 十种道具 | 经典模式 |
| --- | --- | --- | --- |
| ![圆屏玩法目标](docs/images/round-help-1.jpg) | ![圆屏边缘点击](docs/images/round-help-edge.jpg) | ![圆屏十种道具](docs/images/round-help-5.jpg) | ![圆屏经典](docs/images/round-game-classic.jpg) |

| 极限模式 | 路障效果 | 熄灯效果 | 暂停/游戏结束 |
| --- | --- | --- | --- |
| ![圆屏极限](docs/images/round-game-extreme.jpg) | ![圆屏路障](docs/images/round-game-obstacle.jpg) | ![圆屏熄灯](docs/images/round-game-dark.jpg) | ![圆屏暂停](docs/images/round-pause.jpg) / ![圆屏结束](docs/images/round-over.jpg) |

## 功能特性

- **经典模式**：5 张原版迷宫（方盒、隧道、螺旋、路障、弯曲）+ 无迷宫；速度 1–9；最高分与最长身体纪录。
- **极限模式**：迷宫随关卡轮换（无迷宫 → 5 张迷宫 → 循环），达到目标分出现蓝色出口，吃出口逐节缩身过关。
- **奖励食物**：吃完种子概率出现会移动的奖励，随步数过期，越早吃分数越高（25–75 分），再长一节。
- **十种道具**：加速、减速、穿墙、路障、奖励+24、缩短、增长、吞墙、食物传送、熄灯；吃到立即生效，到时自动恢复。
- **舌头取食**：极限模式「舌」按钮，下一步吞掉正前方一格的食物/奖励/道具，隔墙也能生效。
- **四边点击转向（v1.1.0）**：点击屏幕的上/下/左/右四条边缘区域，小蛇立即朝对应方向转弯；中央棋盘区域不响应误触。`ontouchstart` 手指落下即刻入队，`onclick` 作为兜底，同一次点击双通道由引擎自动去重；支持快速连点预排两步转向。左上角暂停、极限「舌」钮与浮层按钮位于点击区上层，不会被转向拦截。
- **响应与帧率优化（v1.1.0）**：按《帧率优化大法·邪修》思路落地——自调度 `setTimeout` + 耗时补偿循环（33ms 目标 / 硬闸门 29ms / 单帧异常不断链）、属性影子缓存 `_set`、精灵/方块数组内容比较去重、转向点击不触发整页重绘、移动格间 30fps 平滑插值（逻辑节拍仍为 66ms，不改变游戏速度）。
- **手腕友好**：左上角暂停；暂停/结算浮层；自动存档与「继续游戏」。
- **双形态独立布局**：
  - FIT 408×480：21×18 棋盘，18px 棋格，棋盘 (15,64) 378×324；点击区上 64px / 下 92px / 左 64px / 右 64px；
  - GT 466×466 圆屏：16px 棋格，棋盘 (65,82) 336×288；点击区上 82px / 下 96px / 左 90px / 右 90px，四角圆形安全区避让。
- **中文汉化**：首页、设置、最高分、暂停/结算、游戏内提示横幅、8 页玩法说明全部中文（第 2 页为「边缘点击」操作说明）。
- **离线隐私**：无网络权限、无广告、无内购；存档与最高分仅保存在手表本机。

## 玩法速览

| 项目 | 说明 |
| --- | --- |
| 棋盘 | 21 列 × 18 行；无墙边界相通，可穿屏；迷宫墙、自身、路障会碰撞 |
| 转向 | 点击屏幕上/下/左/右边缘区域；快速连点最多预排两步；不可直接掉头 |
| 节拍 | 基础 tick 66ms；`moveEvery = 10 − speed`，即每格 132–660ms；渲染循环 33ms 目标帧间隔 |
| 吃种子 | 得分 +（速度+1），身体 +1 节；概率生成奖励食物；极限模式概率掉落道具 |
| 奖励食物 | 25–75 分，按新鲜度衰减；吃下再 +1 节 |
| 极限过关 | `score > 本关起点分 +（速度档位−1）×10 + 关卡数×20` 时出现蓝色出口；吃出口后每 2 拍缩 1 节，缩到 2 节进入下一关 |
| 存档触发 | 每 40 步、暂停/切后台、返回首页、过关/进入下一关（吞墙效果期间跳过） |
| 本机存储 | `sn_prefs` 偏好、`sn_scores` 最高分、`sn_save` 当前进度（紧凑文本，<124 字节） |

更完整的规则、坐标与测试说明见 [docs/design-spec.md](docs/design-spec.md)、[docs/v1.1.0.md](docs/v1.1.0.md) 与 [使用说明.txt](使用说明.txt)。

## 构建与测试

环境：DevEco Studio 26.0.1.450 / SDK 26.0.1.130 / hvigor 6.26.22（使用 IDE 内置 node，`tools/deveco-env.ps1` 自动探测）。工程目录因纯 ASCII 路径约束沿用 `LiteHarmonySnake`，应用品牌与包名已完全独立为「贪吃蛇EX2」。

```powershell
# 仅冒烟测试（340 项）
node tools\smoke.js

# 全流程：冒烟 → release 构建 → 打包 → 产物与 Lite 兼容性校验
pwsh -NoProfile -ExecutionPolicy Bypass -File tools\build.ps1
```

产物位于 `dist/unsigned/`：

| 文件 | 大小 | SHA256 |
| --- | --- | --- |
| `贪吃蛇EX2-v1.1.0-unsigned-final.hap` | 1,000,990 B | `E7ADC6164F75B54E42E0ED7A363BF97205BDC4E75338F107BB9D7626F5F8F09F` |
| `贪吃蛇EX2-v1.1.0-unsigned-final.app` | 922,821 B | `981CCCECBD1053FB281A65D41472DDEC95B9732BFE7D5315E397910B385D3866` |

校验内容：4/4 页页面 JS < 48KB（最大 45.6 KB）、4/4 页 `.bc` 转换、最终 HAP 183 条目 / PNG 0 / 字节码 0、Lite 兼容性扫描（禁止正则字面量/箭头函数/模板字符串/const-let-class/Promise-async）、BIN-only。

> 交付包为**未签名**版本，需自行签名后安装；签名与安装步骤见 [使用说明.txt](使用说明.txt)。

## 工程结构

```text
LiteHarmonySnake/                 （工程目录名，纯 ASCII 约束；应用名 贪吃蛇EX2）
├─ AppScope/                     应用级名称、包名与图标资源
├─ entry/src/main/
│  ├─ config.json / module.json5 设备形态、distroFilter（rect/circle，408*480 / 466*466）
│  ├─ resources/                 应用名、描述、92×92 图标
│  └─ js/MainAbility/
│     ├─ app.js
│     ├─ common/                 snake.js 规则引擎、layout.js 布局、store.js 存储、
│     │                          gesture.js 手势（仅首页帮助翻页）、nav.js 路由、content.js 中文帮助
│     │                          + 169 张素材 PNG（f_* 方屏 / r_* 圆屏）
│     └─ pages/
│        ├─ index/  index_r/     首页（开局/继续、最高分、玩法、设置）
│        └─ game/   game_r/      游戏页（棋盘、HUD、四边点击区、横幅、舌钮、暂停/结束浮层）
├─ tools/                        冒烟测试、素材生成、构建、打包、产物校验
├─ docs/                         design-spec.md、v1.1.0.md、v1.0.0.md（历史）、images/
├─ frames/                       应用图标母版与预览图
├─ frames/app_icon_1024.png      1024×1024 发布图标
├─ README.md / 使用说明.txt / AGENTS.md
```

## 素材超分与汉化

- **逆向还原**：从 `Snake EX 2-3.jar` 解包并分析原版资源（地图、蛇身 36 帧、迷宫 9 张、图标、帮助页插图、奖励与特效帧等）及逻辑（模式、速度、迷宫、奖励新鲜度、道具、出口与存档语义）。
- **超分/重绘**：`tools/gen_assets.py` 按 FIT 18px 与 GT 16px 棋格、三档头部/道具/传送门/路障尺寸，生成/重采样 169 张 PNG：`f_*`（FIT）与 `r_*`（GT）各自独立尺寸，使用清晰描边与高对比配色，适配手表小尺寸与高像素密度屏幕。
- **汉化**：`common/content.js` 重写 8 页玩法说明（第 2 页「边缘点击」对应四边点击新控制）；页面标签、设置值、横幅、浮层按钮、错误提示、应用名/描述全部中文。
- **逆向档案**：保存在工作区 `SnakeEX-逆向分析/`（不随工程提交）。

## 已知限制

- **无声版**：设置中保留了原版「音效」开关位并显示「开/关」，但当前版本未内置音效文件与播放代码，开关仅占位（界面有明确中文提示）。
- **真机待验**：已完成 340 项冒烟、release 构建与 FIT/GT 无头模拟器 26 张截图验收；无头模拟器不驱动真实定时器，帧率与四边点击手感需在真机签名安装后复验。
- **帧率条件**：帧率优化按附件方法压缩每帧 JS/属性写开销，目标 30fps 渲染循环；实际帧率仍受真机 JS 执行耗时、平台定时器 12ms 级地板与长蛇身 DOM 数量影响，需以真机实测为准。
- 仅适配 408×480 方屏与 466×466 圆屏；其他分辨率/形状不在分发范围。

## 致谢与声明

- 原版 **Snake EX2** 的玩法、美术与设计版权归原作者所有；本项目为个人学习与非商业用途的爱好者重制，不包含原版安装包。
- 本项目为独立重写实现：不依赖原 JAR 运行环境，不包含 JVM 字节码，所有规则与素材经重新整理、绘制与汉化。
- 修改或二次分发请保留原作者署名与本说明；请勿用于商业用途。
