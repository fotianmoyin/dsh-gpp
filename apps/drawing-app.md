---
gpp-app: true
app-id: drawing-app
app-name: 绘图应用
app-title: 绘图界面
app-version: "1.1"
app-icon: "🎨"
app-color: "#e26d3c"
app-summary: "自由绘制、圆形与圈选删除的视觉画布"
app-order: 20
---

# 绘图应用

> 应用 ID：drawing-app
> 文档版本：1.1
> 保存时间：2026-12-23
> 更新时间：2026-12-23
> 界面标题：绘图界面
> 保存时基线视图：vw_cc2d4a26-e3f0-471f-82c2-df4422b46b46

## 0. 快速启动

- 启动或执行本应用时，使用 `gpp_open_app`（app 传应用名、标题、ID 或文件名）读取本文档末尾内嵌的可运行基线 HTML；底层的 `viewworker_render_app` 仍可使用。不要重新绘制或手工复制整份 HTML 到工具参数中。
- 本应用启动时没有需要注入的运行数据，调用 `gpp_open_app` 时不需要 `replacements`。
- 用户的绘制、圆形、清空和圈选操作仍按第 4 节处理；如果根据交互更新了画面，应使用 `viewworker_render` 修改界面，并在用户要求保存时同步更新本文档末尾的可运行基线。

## 1. 应用目标

- 提供一个可自由绘制、圈选和清理的画布界面，作为用户与 agent 之间进行视觉表达和交流的媒介。
- 用户在画布上的绘制、工具切换、颜色选择、粗细调整、清空和圈选操作都必须能通过 ViewWorker 被 agent 实时感知。
- Agent 根据用户的圈选轨迹和文字说明执行操作（例如删除圈选范围内的图案），并通过 ViewWorker 更新和展示界面。
- 页面必须是自包含 HTML，通过 `viewworker_render` 展示，并遵守 ViewWorker 的沙箱、事件上报和自动唤醒约定。

## 2. 当前基线（初始画面）

执行本应用时，默认以这一基线作为画布初始状态。

- 逻辑画布：`900 × 560`；显示宽度占满容器，保持 `900:560` 比例。
- 背景：白色画布，带 `40px` 网格；网格线从 `(20, 20)` 开始，线条颜色为 `rgba(23, 33, 43, 0.055)`，线宽 1。
- 图形：
  - 蓝色外圆：圆心 `(450, 280)`，半径 `135`；描边 `#2f6fed`，线宽 10。外圆带浅蓝径向渐变填充和蓝色外发光（阴影色 `rgba(47, 111, 237, 0.22)`，模糊 24，垂直偏移 10）。
  - 绿色环带：半径 `88` 到 `135`；径向渐变从 `#8ee6b6` 到 `#2f9e6f`。
  - 红色内圆：与蓝圆同心，半径 `88`；描边 `#e5484d`，线宽 8。
  - 红色内圆内部：**不要填充颜色**，显示白色画布和网格背景。绘制外圆渐变后，应将半径 `88` 内的区域清空并恢复网格，再绘制环带和描边。
  - 已删除区域：保存前用户用橙色圈选删除的多边形范围已从初始画面中移除，显示网格背景；原始橙色圈选线不再出现在画面中。精确范围见附录 A。这个缺口是当前基线的一部分，重新执行应用时应保留。
- 保存时状态标签：`红圈内部已留空`。
- 保存时默认工具：画笔；默认颜色 `#2f6fed`；默认粗细 `8`。页面内部维护圆形数量（初始 2）和笔迹数量（初始 0），用于后续状态显示。
- 页面加载时不得主动发送任何交互事件。

## 3. 界面结构

- 使用卡片式页面，最大宽度约 `980px`，支持浅色/暗色页面配色；画布本身固定为白底网格。
- 顶部标题区：
  - 标题：`绘图界面`。
  - 副标题：说明可以在画布上绘制，蓝圆与红圆之间的环形区域填充绿色。
  - 右侧状态标签：初始文本为 `红圈内部已留空`；`role="status"`、`aria-live="polite"`。状态标签固定宽度约 `190px`，不换行，文本过长时截断，避免状态文字变化导致头部换行和画布位置跳动。
- 工具栏：
  - 工具按钮：`画笔`（默认激活）、`圆形`；使用 `aria-pressed` 表示激活状态。
  - 颜色色块：蓝 `#2f6fed`、黑 `#17212b`、红 `#e5484d`、绿 `#2f9e6f`、橙 `#f59e0b`；当前色块有激活样式。
  - 粗细滑块：范围 3–24，默认 8，旁边显示当前数值。
  - `清空画布` 按钮。
- 画布区：
  - 主画布 `#board` 和一个叠放的预览画布；预览画布 `pointer-events: none`，不阻挡主画布接收指针事件。
  - 主画布只在主指针、左键按下且没有进行中的操作时开始新的绘制或圆形。
  - 画布使用 `touch-action: none`，对指针事件调用 `preventDefault()`，并支持 `pointercancel`。
  - 画布通过设备像素比（限制在 1–2）设置实际像素尺寸，逻辑坐标仍为 `900 × 560`。
- 底部提示：
  - 说明画笔拖拽绘制、圆形工具拖拽或单击放置圆。
  - 说明拖拽和圈选的路径会被记录并自动通知 agent。
  - 说明清空画布会移除初始圆形和绿色填充。

## 4. 操作与行为

### 4.1 画笔

- 在画布上按下并拖动，以当前颜色和粗细绘制连续笔迹。
- 按下位置绘制起点圆点，每次移动按上一采样点到新采样点绘制圆头线段。
- 抬起或取消时提交笔迹：笔迹计数加 1，更新状态，并发送 `draw-stroke` 事件。
- `draw-stroke` 字段：`color`、`lineWidth`、`points`（采样点数）、`boundsWidth`、`boundsHeight`（逻辑坐标范围）。
- 自由绘制和圈选的完整路径不能只依赖 `draw-stroke` 摘要；应以 ViewWorker 自动捕获的 `gesture` 事件为准。

### 4.2 圆形

- 在画布上按下后拖动，预览层实时显示虚线圆及半径标签；预览不应写入主画布。
- 抬起时以按下点为圆心、按下点到抬起点的距离为半径，绘制带半透明填充和描边的圆。
- 距离小于 4 逻辑像素时视为单击，使用默认半径 `80`。
- 提交时圆形计数加 1，更新状态，并发送 `draw-circle` 事件：`color`、`lineWidth`、`radius`、`centerX`、`centerY`、`click`。

### 4.3 清空画布

- 清空主画布并恢复空白网格，清除预览层。
- 圆形计数和笔迹计数归零，状态显示 `画布为空`。
- 发送 `canvas-clear` 事件：`{ "circles": 0, "strokes": 0 }`。
- 清空会连同初始蓝/绿/红构图和当前基线画面一起清除；不会自动恢复初始构图。

### 4.4 工具、颜色和粗细

- 点击工具按钮切换当前工具，并更新按钮的激活状态。
- 点击色块切换当前颜色；点击粗细滑块/输入控件更新当前线宽。
- 这些交互由 ViewWorker 自动捕获为 `click`、`input`、`change` 等事件。

### 4.5 状态

- 初始状态为保存时的 `红圈内部已留空`。
- 提交笔迹或圆形后，状态按计数显示，例如 `已绘制 2 个圆、1 条笔迹`；清空后显示 `画布为空`。
- 状态更新不得改变头部高度或画布纵向位置。

### 4.6 Agent 圈选操作

- 用户会用画笔在画布上圈出某个区域，并在对话中说明要对该区域做什么。
- Agent 必须从 ViewWorker 的 `gesture` 事件读取完整采样路径、边界、目标显示尺寸和画布 intrinsic 尺寸，并把路径坐标映射到 `900 × 560` 画布坐标。
- 对“删除圈住的部分”这类请求：
  - 以圈选路径围成的闭合多边形为范围。
  - 删除范围内原有的蓝/绿/红图案，恢复为白色网格背景。
  - 移除用户用于圈选的橙色笔迹；该笔迹是操作标记，不属于最终画面。
  - 保留圈选范围外的图形。
  - 通过 `viewworker_render` 更新界面。
- 操作应基于用户实际产生的圈选数据；没有收到新的圈选事件时，不得凭空猜测新的删除范围。

## 5. ViewWorker 数据契约

- 页面通过 `window.viewworker.emit(name, data)` 发送以下应用级事件：
  - `draw-stroke`：画笔笔迹摘要。
  - `draw-circle`：圆形摘要。
  - `canvas-clear`：清空画布。
- 以上事件在 ViewWorker 中表现为 `custom` 类型，并携带对应名称和数据。
- ViewWorker 自动捕获：`click`、`input`、`change`、`focus`、`submit`、`scroll`、`gesture`、`custom`。
- 画布上的主指针拖拽必须产生 `gesture` 事件；手势数据包含：
  - 采样点路径（最多 80 点，目标本地坐标）；
  - 路径边界；
  - 目标显示尺寸；
  - canvas 的 intrinsic 尺寸；
  - 指针类型和持续时间。
- 手势路径是删除圈选区域等视觉操作的权威来源。页面提供的视觉语义数据（颜色、线宽、半径等）用于理解具体工具状态。
- 页面的所有交互事件均应被 ViewWorker 捕获并可在需要时通过 `viewworker_events` 读取；新事件按 ViewWorker 约定自动唤醒所属会话。
- 页面加载、内部重绘或一次性状态初始化不得调用 `emit`，避免产生自动唤醒循环。

## 6. 验收标准

- 页面能在 ViewWorker 中加载，没有脚本错误，也没有页面加载时自动产生的事件。
- 初始画面符合第 2 节和附录 A：
  - 蓝色外圆、绿色环带和红色内圆均存在；
  - 红色内圆内部没有填充颜色，显示网格；
  - 之前的橙圈删除缺口存在且位置正确；
  - 橙色圈选线不存在。
- 画笔、圆形、颜色、粗细和清空功能按第 4 节工作。
- 画布上的拖拽产生包含完整路径的 `gesture` 事件；圈选删除可以据此准确执行。
- 页面主动事件与第 5 节一致，且可以被读取和自动唤醒。
- 状态文字变化不会导致头部换行或画布位移。
- 页面完全自包含，不依赖外部资源，并适配 ViewWorker 沙箱。

## 7. 保存时实现参考

- 保存时的基线视图 ID：`vw_cc2d4a26-e3f0-471f-82c2-df4422b46b46`。
- 该视图保存时有 4 条历史交互事件，事件游标为 4；视觉基线是本文档第 2 节。
- 保存时的完整页面 HTML 位于 `$DSH_HOME/viewworker/views/vw_cc2d4a26-e3f0-471f-82c2-df4422b46b46/meta.json` 的 `html` 字段。它只作为精确对照参考；如果该视图后续被更新，HTML 也会随之变化。
- 本文档附录 B 内嵌了同一可运行基线，供当前和其他环境直接启动，不依赖本机的视图文件。
- 未来重新执行时，应优先使用本文档附录 B 内嵌的可运行基线，而不是依赖某个视图的当前状态或重新生成页面。

## 8. 版本记录

- `2026-12-23` v1.0：首次将绘图应用保存为应用需求文档。包含画笔/圆形工具、颜色、粗细、清空、ViewWorker 交互捕获、红圈内部留空和先前橙圈删除缺口。
- `2026-12-23` v1.1：在文档末尾内嵌可运行基线 HTML；启动可直接由 `viewworker_render_app` 读取，不再需要重新生成整页 HTML。界面需求不变。

## 附录 A：当前删除缺口多边形（逻辑坐标，`900 × 560`）

以下 80 个点按顺序组成闭合多边形；多边形内部为已删除区域。该数据来自保存前用户界面上的橙色圈选轨迹。

```json
[
  [628.2, 221.8], [622.6, 220.4], [617.9, 220.4], [612, 220.4], [604.9, 220.4], [601.4, 220.4], [596.7, 220.4], [590.8, 220.4],
  [587.2, 220.4], [581.3, 220.4], [575.5, 220.4], [569.6, 220.4], [564.9, 221.8], [559, 224.1], [550.7, 226.3], [546, 226.3],
  [541.3, 228.7], [535.4, 230], [531.9, 231], [528.3, 233.5], [524.8, 235.9], [521.3, 236.9], [517.7, 239.4], [513, 241.8],
  [509.5, 246.4], [502.4, 249.9], [498.9, 253.6], [496.5, 255.8], [495.4, 260.5], [491.8, 265.3], [488.3, 272.3], [485.9, 278.2],
  [483.6, 280.7], [483.6, 284], [483.6, 291.1], [483.6, 295.8], [483.6, 299.4], [483.6, 304.2], [483.6, 311.1], [483.6, 316],
  [487.1, 324.2], [489.5, 328.8], [493, 332.3], [498.9, 337.2], [501.2, 339.6], [507.1, 340.6], [510.7, 341.9], [514.2, 341.9],
  [517.7, 341.9], [523.6, 341.9], [534.2, 341.9], [543.7, 341.9], [550.7, 340.6], [562.5, 337.2], [567.2, 334.7], [574.3, 333.7],
  [581.3, 332.3], [586.1, 330.1], [588.4, 326.5], [592, 324.2], [597.8, 318.4], [604.9, 314.7], [613.2, 307.6], [616.7, 305.3],
  [621.4, 299.4], [628.5, 291.1], [634.4, 286.6], [635.5, 283], [637.9, 280.7], [640.2, 275.8], [640.2, 272.3], [640.2, 268.9],
  [641.4, 265.3], [642.6, 261.7], [642.6, 258.1], [642.6, 254.6], [642.6, 251.2], [642.6, 247.7], [642.6, 241.8], [632, 230]
]
```

## 附录 B：可运行基线（HTML）

- 本节的 HTML 是保存时的可运行界面基线，包含第 2 节和第 7 节所述的初始构图。启动时由 `viewworker_render_app` 直接读取，不需要重新生成。
- 如果界面需求或用户要求保存的画面发生变化，应同步更新本节基线。

<!-- viewworker-runtime-html:start -->
```html
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>绘图界面</title>
<style>
  :root {
    color-scheme: light;
    --bg: #eef2f8;
    --card: #ffffff;
    --text: #17212b;
    --muted: #5d6a78;
    --border: #dbe2ec;
    --accent: #2f6fed;
    --accent-soft: rgba(47, 111, 237, 0.10);
    --shadow: 0 12px 30px rgba(29, 45, 74, 0.12);
  }
  @media (prefers-color-scheme: dark) {
    :root {
      color-scheme: dark;
      --bg: #0d1117;
      --card: #161b22;
      --text: #e6edf3;
      --muted: #9aa7b5;
      --border: #2b3440;
      --accent: #79a8ff;
      --accent-soft: rgba(121, 168, 255, 0.12);
      --shadow: 0 14px 34px rgba(0, 0, 0, 0.32);
    }
  }
  * { box-sizing: border-box; }
  html, body { min-height: 100%; }
  body {
    margin: 0;
    padding: 18px;
    background: var(--bg);
    color: var(--text);
    font: 14px/1.55 "Segoe UI", system-ui, -apple-system, sans-serif;
  }
  .app {
    max-width: 980px;
    margin: 0 auto;
    padding: 20px;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 18px;
    box-shadow: var(--shadow);
  }
  .header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }
  h1 { margin: 0; font-size: 20px; letter-spacing: -0.02em; }
  .subtitle { margin: 5px 0 0; color: var(--muted); font-size: 13px; }
  .status {
    flex: none;
    width: 190px;
    margin-left: auto;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    padding: 7px 11px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 13px;
    white-space: nowrap;
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 14px;
    margin: 14px 0 12px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 12px;
    background: var(--bg);
  }
  .group { display: flex; align-items: center; gap: 6px; }
  .colors { gap: 7px; }
  .grow { flex: 1 1 18px; }
  .tool {
    padding: 7px 12px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .tool:hover { background: var(--accent-soft); }
  .tool.active {
    background: var(--accent);
    border-color: var(--accent);
    color: #ffffff;
  }
  .swatch {
    width: 24px;
    height: 24px;
    padding: 0;
    border: 2px solid var(--card);
    border-radius: 50%;
    background: var(--swatch);
    box-shadow: 0 0 0 1px var(--border);
    cursor: pointer;
  }
  .swatch:hover { transform: scale(1.08); }
  .swatch.active {
    border-color: var(--text);
    box-shadow: 0 0 0 2px var(--card), 0 0 0 3px var(--accent);
  }
  .size { color: var(--muted); font-size: 13px; }
  .size input { width: 110px; accent-color: var(--accent); }
  .clear {
    padding: 7px 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: transparent;
    color: var(--text);
    font: inherit;
    cursor: pointer;
  }
  .clear:hover { border-color: #e5484d; color: #e5484d; }
  .tool:focus-visible, .swatch:focus-visible, .clear:focus-visible, .size input:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .canvas-wrap {
    position: relative;
    border: 1px solid var(--border);
    border-radius: 12px;
    overflow: hidden;
    background: #ffffff;
    box-shadow: inset 0 1px 2px rgba(23, 33, 43, 0.04);
  }
  .canvas {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 900 / 560;
    touch-action: none;
  }
  #board { cursor: crosshair; }
  #preview {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .hint { margin: 10px 0 0; color: var(--muted); font-size: 12px; }
</style>
</head>
<body>
<main class="app">
  <div class="header">
    <div>
      <h1>绘图界面</h1>
      <p class="subtitle">选择工具后在画布上绘制，蓝色外圆与红色内圆之间的环形区域已经填充绿色。</p>
    </div>
    <div id="status" class="status" role="status" aria-live="polite">红圈内部已留空</div>
  </div>
  <div class="toolbar" role="toolbar" aria-label="绘图工具">
    <div class="group">
      <button id="brushTool" class="tool active" type="button" data-tool="brush" aria-pressed="true">画笔</button>
      <button id="circleTool" class="tool" type="button" data-tool="circle" aria-pressed="false">圆形</button>
    </div>
    <div class="group colors" aria-label="颜色">
      <button id="color-blue" class="swatch active" type="button" data-color="#2f6fed" style="--swatch: #2f6fed" aria-label="蓝色" title="蓝色"></button>
      <button id="color-ink" class="swatch" type="button" data-color="#17212b" style="--swatch: #17212b" aria-label="黑色" title="黑色"></button>
      <button id="color-red" class="swatch" type="button" data-color="#e5484d" style="--swatch: #e5484d" aria-label="红色" title="红色"></button>
      <button id="color-green" class="swatch" type="button" data-color="#2f9e6f" style="--swatch: #2f9e6f" aria-label="绿色" title="绿色"></button>
      <button id="color-orange" class="swatch" type="button" data-color="#f59e0b" style="--swatch: #f59e0b" aria-label="橙色" title="橙色"></button>
    </div>
    <div class="group size">
      <label for="size">粗细</label>
      <input id="size" type="range" min="3" max="24" value="8" step="1">
      <span id="sizeValue">8</span>
    </div>
    <div class="grow"></div>
    <button id="clear" class="clear" type="button">清空画布</button>
  </div>
  <div class="canvas-wrap">
    <canvas id="board" class="canvas" width="900" height="560" role="img" aria-label="绘图画布"></canvas>
    <canvas id="preview" class="canvas" width="900" height="560" aria-hidden="true"></canvas>
  </div>
  <p class="hint">画笔工具拖拽绘制；圆形工具拖拽确定大小，单击可放置一个圆。拖拽和圈选的路径会记录坐标并自动通知我；清空画布会移除初始圆形和绿色填充。</p>
</main>
<script>
  (function () {
    var W = 900;
    var H = 560;
    var DPR = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    var board = document.getElementById('board');
    var preview = document.getElementById('preview');
    var status = document.getElementById('status');
    var brushSize = 8;
    var currentColor = '#2f6fed';
    var currentTool = 'brush';
    var circleCount = 2;
    var strokeCount = 0;
    var active = null;
    var eraseOutline = [
      [628.2, 221.8], [622.6, 220.4], [617.9, 220.4], [612, 220.4], [604.9, 220.4], [601.4, 220.4], [596.7, 220.4], [590.8, 220.4],
      [587.2, 220.4], [581.3, 220.4], [575.5, 220.4], [569.6, 220.4], [564.9, 221.8], [559, 224.1], [550.7, 226.3], [546, 226.3],
      [541.3, 228.7], [535.4, 230], [531.9, 231], [528.3, 233.5], [524.8, 235.9], [521.3, 236.9], [517.7, 239.4], [513, 241.8],
      [509.5, 246.4], [502.4, 249.9], [498.9, 253.6], [496.5, 255.8], [495.4, 260.5], [491.8, 265.3], [488.3, 272.3], [485.9, 278.2],
      [483.6, 280.7], [483.6, 284], [483.6, 291.1], [483.6, 295.8], [483.6, 299.4], [483.6, 304.2], [483.6, 311.1], [483.6, 316],
      [487.1, 324.2], [489.5, 328.8], [493, 332.3], [498.9, 337.2], [501.2, 339.6], [507.1, 340.6], [510.7, 341.9], [514.2, 341.9],
      [517.7, 341.9], [523.6, 341.9], [534.2, 341.9], [543.7, 341.9], [550.7, 340.6], [562.5, 337.2], [567.2, 334.7], [574.3, 333.7],
      [581.3, 332.3], [586.1, 330.1], [588.4, 326.5], [592, 324.2], [597.8, 318.4], [604.9, 314.7], [613.2, 307.6], [616.7, 305.3],
      [621.4, 299.4], [628.5, 291.1], [634.4, 286.6], [635.5, 283], [637.9, 280.7], [640.2, 275.8], [640.2, 272.3], [640.2, 268.9],
      [641.4, 265.3], [642.6, 261.7], [642.6, 258.1], [642.6, 254.6], [642.6, 251.2], [642.6, 247.7], [642.6, 241.8], [632, 230]
    ];

    board.width = Math.round(W * DPR);
    board.height = Math.round(H * DPR);
    preview.width = board.width;
    preview.height = board.height;
    var bctx = board.getContext('2d');
    var pctx = preview.getContext('2d');
    bctx.scale(DPR, DPR);
    pctx.scale(DPR, DPR);

    function emit(name, data) {
      if (window.viewworker && typeof window.viewworker.emit === 'function') {
        window.viewworker.emit(name, data);
      }
    }

    function hexToRgba(hex, alpha) {
      var value = parseInt(hex.slice(1), 16);
      return 'rgba(' + ((value >> 16) & 255) + ', ' + ((value >> 8) & 255) + ', ' + (value & 255) + ', ' + alpha + ')';
    }

    function paintGridLines(target) {
      target.save();
      target.strokeStyle = 'rgba(23, 33, 43, 0.055)';
      target.lineWidth = 1;
      var x;
      var y;
      for (x = 20; x < W; x += 40) {
        target.beginPath();
        target.moveTo(x + 0.5, 0);
        target.lineTo(x + 0.5, H);
        target.stroke();
      }
      for (y = 20; y < H; y += 40) {
        target.beginPath();
        target.moveTo(0, y + 0.5);
        target.lineTo(W, y + 0.5);
        target.stroke();
      }
      target.restore();
    }

    function paintGrid() {
      bctx.clearRect(0, 0, W, H);
      bctx.fillStyle = '#ffffff';
      bctx.fillRect(0, 0, W, H);
      paintGridLines(bctx);
    }

    function clearRedInterior() {
      var cx = W / 2;
      var cy = H / 2;
      // Remove the blue gradient that was painted inside the red ring, then
      // restore the grid on the now-empty interior.
      bctx.save();
      bctx.globalCompositeOperation = 'destination-out';
      bctx.beginPath();
      bctx.arc(cx, cy, 88, 0, Math.PI * 2);
      bctx.fillStyle = '#000000';
      bctx.fill();
      bctx.restore();
      bctx.save();
      bctx.beginPath();
      bctx.arc(cx, cy, 88, 0, Math.PI * 2);
      bctx.clip();
      paintGridLines(bctx);
      bctx.restore();
    }

    function drawInitialCircles() {
      var cx = W / 2;
      var cy = H / 2;
      var radius = 135;
      var gradient = bctx.createRadialGradient(cx - radius * 0.42, cy - radius * 0.48, radius * 0.12, cx, cy, radius);
      gradient.addColorStop(0, 'rgba(121, 168, 255, 0.4)');
      gradient.addColorStop(1, 'rgba(47, 111, 237, 0.08)');
      bctx.save();
      bctx.shadowColor = 'rgba(47, 111, 237, 0.22)';
      bctx.shadowBlur = 24;
      bctx.shadowOffsetY = 10;
      bctx.beginPath();
      bctx.arc(cx, cy, radius, 0, Math.PI * 2);
      bctx.fillStyle = gradient;
      bctx.fill();
      bctx.restore();

      clearRedInterior();

      var green = bctx.createRadialGradient(cx - radius * 0.32, cy - radius * 0.38, 28, cx, cy, radius);
      green.addColorStop(0, '#8ee6b6');
      green.addColorStop(1, '#2f9e6f');
      bctx.save();
      bctx.beginPath();
      bctx.arc(cx, cy, radius, 0, Math.PI * 2);
      bctx.arc(cx, cy, 88, 0, Math.PI * 2, true);
      bctx.fillStyle = green;
      bctx.fill('evenodd');
      bctx.restore();

      bctx.save();
      bctx.beginPath();
      bctx.arc(cx, cy, radius, 0, Math.PI * 2);
      bctx.lineWidth = 10;
      bctx.strokeStyle = '#2f6fed';
      bctx.stroke();
      bctx.restore();
      bctx.save();
      bctx.beginPath();
      bctx.arc(cx, cy, 88, 0, Math.PI * 2);
      bctx.lineWidth = 8;
      bctx.strokeStyle = '#e5484d';
      bctx.stroke();
      bctx.restore();
    }

    // The eraseOutline array above is the gesture trace of the user's orange
    // circle, mapped from the displayed canvas size to the 900x560 logical canvas.
    function eraseSelection() {
      if (eraseOutline.length < 3) return;
      bctx.save();
      bctx.beginPath();
      bctx.moveTo(eraseOutline[0][0], eraseOutline[0][1]);
      for (var index = 1; index < eraseOutline.length; index += 1) {
        bctx.lineTo(eraseOutline[index][0], eraseOutline[index][1]);
      }
      bctx.closePath();
      bctx.fillStyle = '#ffffff';
      bctx.fill();
      bctx.clip();
      paintGridLines(bctx);
      bctx.restore();
    }

    function drawCommittedCircle(cx, cy, radius, color, lineWidth) {
      bctx.save();
      bctx.beginPath();
      bctx.arc(cx, cy, radius, 0, Math.PI * 2);
      bctx.fillStyle = hexToRgba(color, 0.1);
      bctx.fill();
      bctx.lineWidth = lineWidth;
      bctx.strokeStyle = color;
      bctx.stroke();
      bctx.restore();
    }

    function pointFromEvent(event) {
      var rect = board.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) * (W / rect.width),
        y: (event.clientY - rect.top) * (H / rect.height)
      };
    }

    function updateStatus() {
      var parts = [];
      if (circleCount > 0) parts.push(circleCount + ' 个圆');
      if (strokeCount > 0) parts.push(strokeCount + ' 条笔迹');
      status.textContent = parts.length > 0 ? '已绘制 ' + parts.join('、') : '画布为空';
    }

    function clearPreview() {
      pctx.clearRect(0, 0, W, H);
    }

    function drawCirclePreview(start, current, color, lineWidth) {
      clearPreview();
      var dx = current.x - start.x;
      var dy = current.y - start.y;
      var radius = Math.sqrt(dx * dx + dy * dy);
      if (radius < 3) return;
      pctx.save();
      pctx.setLineDash([10, 8]);
      pctx.lineWidth = lineWidth;
      pctx.strokeStyle = color;
      pctx.globalAlpha = 0.82;
      pctx.beginPath();
      pctx.arc(start.x, start.y, radius, 0, Math.PI * 2);
      pctx.stroke();
      pctx.restore();
      if (radius >= 30) {
        var label = Math.round(radius) + ' px';
        pctx.save();
        pctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
        var textWidth = pctx.measureText(label).width;
        var boxX = Math.min(W - textWidth - 26, start.x + radius * 0.72);
        var boxY = Math.min(H - 34, start.y + radius * 0.72);
        pctx.fillStyle = 'rgba(17, 24, 39, 0.82)';
        pctx.fillRect(boxX, boxY, textWidth + 14, 25);
        pctx.fillStyle = '#ffffff';
        pctx.fillText(label, boxX + 7, boxY + 18);
        pctx.restore();
      }
    }

    function addBrushPoint(state, point) {
      bctx.save();
      bctx.strokeStyle = state.color;
      bctx.lineWidth = state.lineWidth;
      bctx.lineCap = 'round';
      bctx.lineJoin = 'round';
      bctx.beginPath();
      bctx.moveTo(state.last.x, state.last.y);
      bctx.lineTo(point.x, point.y);
      bctx.stroke();
      bctx.restore();
      state.last = point;
      state.count += 1;
      state.minX = Math.min(state.minX, point.x);
      state.maxX = Math.max(state.maxX, point.x);
      state.minY = Math.min(state.minY, point.y);
      state.maxY = Math.max(state.maxY, point.y);
    }

    function commitCircle(start, end, color, lineWidth) {
      clearPreview();
      var dx = end.x - start.x;
      var dy = end.y - start.y;
      var radius = Math.sqrt(dx * dx + dy * dy);
      var click = radius < 4;
      if (click) radius = 80;
      drawCommittedCircle(start.x, start.y, radius, color, lineWidth);
      circleCount += 1;
      updateStatus();
      emit('draw-circle', {
        color: color,
        lineWidth: lineWidth,
        radius: Math.round(radius),
        centerX: Math.round(start.x),
        centerY: Math.round(start.y),
        click: click
      });
    }

    function commitStroke(state) {
      strokeCount += 1;
      updateStatus();
      emit('draw-stroke', {
        color: state.color,
        lineWidth: state.lineWidth,
        points: state.count,
        boundsWidth: Math.max(0, Math.round(state.maxX - state.minX)),
        boundsHeight: Math.max(0, Math.round(state.maxY - state.minY))
      });
    }

    board.addEventListener('pointerdown', function (event) {
      if (event.isPrimary === false || event.button !== 0 || active !== null) return;
      var point = pointFromEvent(event);
      try { board.setPointerCapture(event.pointerId); } catch (ignore) {}
      event.preventDefault();
      if (currentTool === 'circle') {
        active = {
          tool: 'circle',
          pointerId: event.pointerId,
          start: point,
          current: point,
          color: currentColor,
          lineWidth: brushSize
        };
        return;
      }
      active = {
        tool: 'brush',
        pointerId: event.pointerId,
        last: point,
        color: currentColor,
        lineWidth: brushSize,
        count: 1,
        minX: point.x,
        maxX: point.x,
        minY: point.y,
        maxY: point.y
      };
      bctx.save();
      bctx.fillStyle = active.color;
      bctx.beginPath();
      bctx.arc(point.x, point.y, Math.max(0.5, active.lineWidth / 2), 0, Math.PI * 2);
      bctx.fill();
      bctx.restore();
    }, { passive: false });

    board.addEventListener('pointermove', function (event) {
      if (active === null || event.pointerId !== active.pointerId) return;
      var point = pointFromEvent(event);
      if (active.tool === 'brush') {
        var dx = point.x - active.last.x;
        var dy = point.y - active.last.y;
        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) addBrushPoint(active, point);
      } else {
        active.current = point;
        drawCirclePreview(active.start, point, active.color, active.lineWidth);
      }
      event.preventDefault();
    }, { passive: false });

    function finishPointer(event) {
      if (active === null || event.pointerId !== active.pointerId) return;
      var point = pointFromEvent(event);
      var state = active;
      active = null;
      if (state.tool === 'circle') {
        commitCircle(state.start, point, state.color, state.lineWidth);
      } else {
        var dx = point.x - state.last.x;
        var dy = point.y - state.last.y;
        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) addBrushPoint(state, point);
        commitStroke(state);
      }
      try { board.releasePointerCapture(event.pointerId); } catch (ignore) {}
      event.preventDefault();
    }

    board.addEventListener('pointerup', finishPointer, { passive: false });

    board.addEventListener('pointercancel', function (event) {
      if (active === null || event.pointerId !== active.pointerId) return;
      var state = active;
      active = null;
      if (state.tool === 'circle') {
        clearPreview();
      } else {
        commitStroke(state);
      }
      try { board.releasePointerCapture(event.pointerId); } catch (ignore) {}
      event.preventDefault();
    }, { passive: false });

    var toolButtons = Array.prototype.slice.call(document.querySelectorAll('.tool'));
    toolButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        currentTool = button.getAttribute('data-tool') === 'circle' ? 'circle' : 'brush';
        toolButtons.forEach(function (item) {
          var selected = item === button;
          item.classList.toggle('active', selected);
          item.setAttribute('aria-pressed', selected ? 'true' : 'false');
        });
      });
    });

    var swatches = Array.prototype.slice.call(document.querySelectorAll('.swatch'));
    swatches.forEach(function (swatch) {
      swatch.addEventListener('click', function () {
        currentColor = swatch.getAttribute('data-color') || '#2f6fed';
        swatches.forEach(function (item) {
          item.classList.toggle('active', item === swatch);
        });
      });
    });

    var sizeInput = document.getElementById('size');
    var sizeValue = document.getElementById('sizeValue');
    sizeInput.addEventListener('input', function () {
      var value = Number(sizeInput.value);
      if (Number.isFinite(value)) {
        brushSize = Math.min(24, Math.max(3, value));
        sizeValue.textContent = String(brushSize);
      }
    });

    document.getElementById('clear').addEventListener('click', function () {
      active = null;
      clearPreview();
      paintGrid();
      circleCount = 0;
      strokeCount = 0;
      updateStatus();
      emit('canvas-clear', { circles: 0, strokes: 0 });
    });

    paintGrid();
    drawInitialCircles();
    eraseSelection();
    clearPreview();
  })();
</script>
</body>
</html>
```
<!-- viewworker-runtime-html:end -->
