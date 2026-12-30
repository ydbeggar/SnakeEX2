# 轻鸿贪吃蛇 · LiteHarmonySnake

<img src="docs/images/icon.png" width="128" alt="轻鸿贪吃蛇图标">

经典 MIDlet 游戏 **Snake EX2**（`Snake EX 2-3.jar`）的 HarmonyOS **LiteWearable** 手表重制版：保留原版玩法、像素素材风格与经典/极限双模式，针对手表小屏重新布局，对原版低分辨率素材做超分/重绘，并将界面与玩法说明全部汉化。

- 包名：`com.liteharmony.snake`　作者：豚鼠　版本：**1.0.0（1000）**
- 适用：**HUAWEI WATCH FIT 5 Pro**（408×480 方屏）与 **GT 系列圆屏**（466×466）
- 技术基线：纯 ES5 + ACE Lite 声明式 UI（`.hml/.css/.js`），无网络权限，完全离线
- 测试：**294 项冒烟测试全部通过**；release 构建与无头模拟器全界面验收通过

> 截图由无头模拟器 + 演示状态注入生成，用于展示界面效果，分数/进度非真实游玩记录。

## 截图

### FIT 5 Pro · 408×480 方屏

| 首页 | 首页（有存档） | 设置 | 最高分 |
| --- | --- | --- | --- |
| ![首页](docs/images/home.jpg) | ![首页存档](docs/images/home-save.jpg) | ![设置](docs/images/settings.jpg) | ![最高分](docs/images/scores.jpg) |

| 玩法说明 · 目标 | 玩法说明 · 十种道具 | 经典模式 | 极限模式（道具/迷宫/出口/舌） |
| --- | --- | --- | --- |
| ![玩法目标](docs/images/help-1.jpg) | ![十种道具](docs/images/help-5.jpg) | ![经典模式](docs/images/game-classic.jpg) | ![极限模式](docs/images/game-extreme.jpg) |

| 路障效果 | 熄灯效果 | 暂停 | 游戏结束 |
| --- | --- | --- | --- |
| ![路障](docs/images/game-obstacle.jpg) | ![熄灯](docs/images/game-dark.jpg) | ![暂停](docs/images/pause.jpg) | ![游戏结束](docs/images/over.jpg) |

### GT 圆屏 · 466×466

| 首页 | 首页（有存档） | 设置 | 最高分 |
| --- | --- | --- | --- |
| ![圆屏首页](docs/images/round-home.jpg) | ![圆屏首页存档](docs/images/round-home-save.jpg) | ![圆屏设置](docs/images/round-settings.jpg) | ![圆屏最高分](docs/images/round-scores.jpg) |

| 玩法说明 | 经典模式 | 极限模式 | 路障效果 |
| --- | --- | --- | --- |
| ![圆屏玩法](docs/images/round-help-1.jpg) | ![圆屏经典](docs/images/round-game-classic.jpg) | ![圆屏极限](docs/images/round-game-extreme.jpg) | ![圆屏路障](docs/images/round-game-obstacle.jpg) |

| 熄灯效果 | 暂停 | 游戏结束 |
| --- | --- | --- |
| ![圆屏熄灯](docs/images/round-game-dark.jpg) | ![圆屏暂停](docs/images/round-pause.jpg) | ![圆屏结束](docs/images/round-over.jpg) |

## 功能特性

- **经典模式**：5 张原版迷宫（方盒、隧道、螺旋、路障、弯曲）+ 无迷宫；速度 1–9；最高分与最长身体纪录。
- **极限模式**：迷宫随关卡轮换（无迷宫 → 5 张迷宫 → 循环），达到目标分出现蓝色出口，吃出口逐节缩身过关。
- **奖励食物**：吃完种子概率出现会移动的奖励，随步数过期，越早吃分数越高（25–75 分），再长一节。
- **十种道具**：加速、减速、穿墙、路障、奖励+24、缩短、增长、吞墙、食物传送、熄灯；吃到立即生效，到时自动恢复。
- **舌头取食**：极限模式「舌」按钮，下一步吞掉正前方一格的食物/奖励/道具，隔墙也能生效。
- **手腕友好**：任意方向滑动转向；左上角暂停；暂停/结算浮层；自动存档与「继续游戏」。
- **双形态独立布局**：
  - FIT 408×480：21×18 棋盘，18px 棋格，棋盘 (15,64) 378×324，顶部标题 + 右侧「舌」钮 + 底部信息栏；
  - GT 466×466 圆屏：16px 棋格，棋盘 (65,82) 336×288，四角圆形安全区避让，独立一套 HUD 与浮层坐标。
- **中文汉化**：首页、设置、最高分、暂停/结算、游戏内提示横幅、8 页玩法说明全部中文；保留「贪吃蛇 EX2」原版标题致敬。
- **离线隐私**：无网络权限、无广告、无内购；存档与最高分仅保存在手表本机。

## 玩法速览

| 项目 | 说明 |
| --- | --- |
| 棋盘 | 21 列 × 18 行；无墙边界相通，可穿屏；迷宫墙、自身、路障会碰撞 |
| 节拍 | 基础 tick 66ms；`moveEvery = 10 − speed`，即每格 132–660ms |
| 吃种子 | 得分 +（速度+1），身体 +1 节；概率生成奖励食物；极限模式概率掉落道具 |
| 奖励食物 | 25–75 分，按新鲜度衰减；吃下再 +1 节 |
| 极限过关 | `score > 本关起点分 +（速度档位−1）×10 + 关卡数×20` 时出现蓝色出口；吃出口后每 2 拍缩 1 节，缩到 2 节进入下一关 |
| 存档触发 | 每 40 步、暂停/切后台、返回首页、过关/进入下一关（吞墙效果期间跳过） |
| 本机存储 | `sn_prefs` 偏好、`sn_scores` 最高分、`sn_save` 当前进度（紧凑文本，<124 字节） |

更完整的规则、坐标与测试说明见 [docs/design-spec.md](docs/design-spec.md) 与 [使用说明.txt](使用说明.txt)。

## 构建与测试

环境：DevEco Studio 26.0.1.450 / SDK 26.0.1.130 / hvigor 6.26.22（使用 IDE 内置 node，`tools/deveco-env.ps1` 自动探测）。

```powershell
# 仅冒烟测试（294 项）
node tools\smoke.js

# 全流程：冒烟 → release 构建 → 打包 → 产物与 Lite 兼容性校验
tools\build.ps1
```

产物位于 `dist/unsigned/`：

| 文件 | 大小 | SHA256 |
| --- | --- | --- |
| `轻鸿贪吃蛇-v1.0.0-unsigned-final.hap` | 999,514 B | `393F6C439C55987DF1C49960ADBDECE901C34C6DA2B6D2C2A934C3C109CEF83D` |
| `轻鸿贪吃蛇-v1.0.0-unsigned-final.app` | 922,457 B | `FC51732B28FC695C740C43EE1CB6B1EAF7D82D4FDE11E27A30502465EE0091B4` |

校验内容：4/4 页页面 JS < 48KB、4/4 页 `.bc` 转换、最终 HAP 183 条目 / PNG 0 / 字节码 0、Lite 兼容性扫描（禁止正则字面量/箭头函数/模板字符串/const-let-class/Promise-async）、BIN-only。

> 交付包为**未签名**版本，需自行签名后安装；签名与安装步骤见 [使用说明.txt](使用说明.txt)。

## 工程结构

```text
LiteHarmonySnake/
├─ AppScope/                     应用级名称与图标资源
├─ entry/src/main/
│  ├─ config.json / module.json5 设备形态、distroFilter（rect/circle，408*480 / 466*466）
│  ├─ resources/                 应用名、描述、92×92 图标
│  └─ js/MainAbility/
│     ├─ app.js
│     ├─ common/                 snake.js 规则引擎、layout.js 布局、store.js 存储、
│     │                          gesture.js 手势、nav.js 路由、content.js 中文帮助
│     │                          + 169 张素材 PNG（f_* 方屏 / r_* 圆屏）
│     └─ pages/
│        ├─ index/  index_r/     首页（开局/继续、最高分、玩法、设置）
│        └─ game/   game_r/      游戏页（棋盘、HUD、横幅、舌钮、暂停/结束浮层）
├─ tools/                        冒烟测试、素材生成、构建、打包、产物校验
├─ docs/                         design-spec.md、v1.0.0.md、images/
├─ frames/                       应用图标母版与预览图
├─ frames/app_icon_1024.png      1024×1024 发布图标
├─ README.md / 使用说明.txt / AGENTS.md
```

## 素材超分与汉化

- **逆向还原**：从 `Snake EX 2-3.jar` 解包并分析原版资源（地图、蛇身 36 帧、迷宫 9 张、图标、帮助页插图、奖励与特效帧等）及逻辑（模式、速度、迷宫、奖励新鲜度、道具、出口与存档语义）。
- **超分/重绘**：`tools/gen_assets.py` 按 FIT 18px 与 GT 16px 棋格、三档头部/道具/传送门/路障尺寸，生成/重采样 169 张 PNG：`f_*`（FIT）与 `r_*`（GT）各自独立尺寸，使用清晰描边与高对比配色，适配手表小尺寸与高像素密度屏幕。
- **汉化**：`common/content.js` 重写 8 页玩法说明（保留原版主题顺序）；页面标签、设置值、横幅、浮层按钮、错误提示、应用名/描述全部中文。
- **逆向档案**：保存在工作区 `SnakeEX-逆向分析/`（不随工程提交）。

## 已知限制

- **无声版**：设置中保留了原版「音效」开关位并显示「开/关」，但当前版本未内置音效文件与播放代码，开关仅占位（界面有明确中文提示）。
- **真机待验**：已完成冒烟、release 构建与 FIT/GT 无头模拟器截图验收；真机安装、触控滑动手感、舌钮点击与圆屏观感需用户自行签名后复验。
- 仅适配 408×480 方屏与 466×466 圆屏；其他分辨率/形状不在分发范围。

## 致谢与声明

- 原版 **Snake EX2** 的玩法、美术与设计版权归原作者所有；本项目为个人学习与非商业用途的爱好者重制，不包含原版安装包。
- 本项目为独立重写实现：不依赖原 JAR 运行环境，不包含 JVM 字节码，所有规则与素材经重新整理、绘制与汉化。
- 修改或二次分发请保留原作者署名与本说明；请勿用于商业用途。
