---
gpp-app: true
app-id: drawing-app
app-name: "AI 画板"
app-title: "AI 画板"
app-version: "3.1"
app-icon: "🎨"
app-color: "#e26d3c"
app-summary: "AI 负责绘制画面，支持保存图片和画作首页"
app-order: 20
---
# AI 画板

> 应用 ID：drawing-app
> 文档版本：3.1
> 保存时间：2026-12-24
> 更新时间：2026-12-24
> 界面标题：AI 画板
> 保存时基线视图：无（打开时创建新视图）

## 0. 快速启动

- 使用 `gpp_open_app` 打开本应用（app 传 `AI 画板` 或 `drawing-app`），读取末尾内嵌的可运行基线。不要重新生成或手写整份 HTML。
- 打开后默认进入画板首页：顶部“我的画作”和“新建画作”，中间“当前画布”预览，下面“已保存的画作”画廊。点击“继续绘制”进入画布，点击“新建画作”创建空白画布，点击画布上的“保存图片”保存当前画作。
- 读取 `$DSH_HOME/gpp/app-data/drawing-app/artwork.json` 的 `artwork` 作为当前画布；读取 `works/*.json` 中所有已保存作品作为 `works`。调用 `gpp_open_app` 时传入：
  - `artwork`：当前画布形状数组；
  - `works`：已保存作品数组，每项含 `workId`、`title`、`createdAt`、`artwork`；
  - `flash`：可选的保存结果提示，如 `{ "kind": "success", "text": "图片已保存" }`。
  文件不存在时省略对应数据，页面使用默认画作和空画廊。
- 用户主要通过画布上的“标记笔”圈出需要调整的区域。标记只用于指示 AI，不是最终画作；页面会自动上报 GPP `gesture` 事件并额外发送 `board-annotate` 摘要事件。
- 画布支持鼠标滚轮缩放、双指捏合缩放和拖动平移。只有同时带 `board-annotate` 的 gesture 才是修改标记；`board-view` 或没有 `board-annotate` 的 gesture 只是视图导航，不要因此重绘画作。
- AI 以 `gpp_command` 原地更新画作（`replace-artwork`、`add-shapes`、`remove-shapes`、`clear-artwork`、`clear-annotations`、`set-status`、`save-image`、`new-canvas`、`show-home`），不要为了普通标记重绘整页或重新生成 HTML。页面会原地刷新图形并保留用户当前视图。
- AI 每次改变 `artwork` 后，把当前完整的 `artwork` 数组写入 `artwork.json`，使切换视图或重新打开后仍能保留画作。用户点击“新建画作”后，页面发送 `artwork-new`，agent 应把当前 `artwork.json` 的 `artwork` 写为空数组。
- 用户点击“保存图片”或 agent 发送 `save-image` 命令时，页面会生成作品数据并发送 `artwork-save-chunk` / `artwork-save-complete` 事件。agent 必须按第 4.7 节收集事件、写入作品 JSON 和 SVG 图片，再用同一个 `view_id` 重新打开首页，传入更新后的 `works`。不要在收到保存事件后只回复“已保存”而忽略文件写入。
- 用户明确要求“保存为新基线”时，才把新画作同步回本文档的默认 `DEFAULT_ARTWORK` 和版本记录。

## 1. 应用目标

- 提供一个由 AI 主笔的画板：AI 在画布上绘制和修改图形，用户像看 AI 画画一样观察画面变化；画板首页展示当前画布、已保存画作和新建入口，画布支持把作品保存为图片。
- 用户通常只使用标记笔画圈或指示区域来说明“这里要改”，也可以直接用对话告诉 AI 想画什么、改什么。
- 画面必须能通过 GPP 被 agent 读取和更新：用户标记产生可追踪的 gesture/摘要事件，AI 的绘制动作通过结构化命令落地。
- 页面必须是自包含 HTML，通过 `gpp_open_app` 展示，并遵守 GPP 的沙箱、事件上报和自动唤醒约定。

## 2. 初始画面（默认 AI 画作）

- 默认打开画板首页。首页显示当前画布预览、`新建画作` 按钮和已保存画作画廊；点击 `继续绘制` 后进入画布。
- 逻辑画布：`900 × 1200` 竖幅；画布元素铺满页面中除顶部控制条和底部操作行以外的可用区域。画布使用 `preserveAspectRatio="xMidYMid slice"`，当可用区域比例与画布不同时自动裁切边缘，不拉伸画作。
- 默认画作是由 AI 生成的竖幅风景画：大面积渐变天空、太阳与光晕、云、飞鸟、远山、近山、前后草地、树、带烟囱的小房子以及阴影；天空顶部有一行红色标语“我爱GPP”。
- 画作的层次顺序为：天空 → 太阳和云 → 飞鸟 → 标语 → 远山和近山 → 草地 → 树和房子及其阴影。
- 默认画作使用以下形状 ID，便于 agent 增删或替换：
  `sky`、`sun-halo`、`sun`、`cloud-a`、`cloud-b`、`birds`、`slogan`、`mountains-far`、`mountains-near`、`hills-mid`、`hills-front`、`tree-shadow`、`tree-trunk`、`tree-crown-back`、`tree-crown-left`、`tree-crown-right`、`house-shadow`、`house-chimney`、`house-body`、`house-roof`、`house-door`、`house-window`。
- 画布初始状态为 `AI 画作已就绪`；如果载入了当前画作，状态为 `已载入保存的画作`；如果当前画布是空数组，状态为 `画布为空，等待 AI 绘制`。
- 页面加载时不得主动发送任何交互事件，也不得自动唤醒 agent。

## 3. 界面结构

- 使用全高、全宽画室式页面，页面内容使用视口的全部可用区域，不再限制在 `1040px` 卡片内；支持浅色/暗色页面配色。
- 画板首页：
  - 顶部标题“我的画作”、说明和 `新建画作` 按钮；首页背景使用深色工作区。
  - “当前画布”卡片显示当前画布缩略图、形状数量、`继续绘制` 按钮。
  - “已保存的画作”画廊显示作品缩略图、标题和保存时间；没有作品时显示空状态。
  - 顶部可显示保存成功或失败的提示（`flash`）。
- 画布位于 GPP 设备边框内部，画板自身不再添加第二层外框：深色工作区没有圆角、边框、内边距或投影，画布白纸也没有单独的描边、圆角或投影；白色画布直接铺满上下控制条之间的区域。AI 画作和用户标记都显示在浅色画布内。
- 画布顶部保留一行画作信息：AI 画作状态点、形状数量、状态提醒、缩放比例按钮，以及 `首页` 和 `保存图片` 按钮。
  - 状态提醒使用 `role="status"`、`aria-live="polite"`；初始文本 `AI 画作已就绪`，文本过长时截断，避免画板布局跳动。
  - 状态之后显示缩放比例按钮（如 `100%`），点击可重置缩放和位置。
- 画布上方不再显示应用名、大标题或说明文字；应用标题由 GPP 标题栏提供，操作提示集中在画布下方的标记工具行。
- 画板区：
  - 主画布是 `#boardSvg`，使用 `viewBox="0 0 900 1200"` 和 `preserveAspectRatio="xMidYMid slice"`；图形层和标记层分离。
  - 画布外框通过 `flex` 占据台面剩余高度；画布宽高铺满外框，页面不使用固定比例空出大面积空白。
  - AI 图形层和用户标记层包在 `#worldLayer` 中；`#worldLayer` 通过 `translate(...) scale(...)` 承担缩放和平移，`#boardSvg` 始终铺满画布外框，白色画布边界不会随缩放移动。
  - 图形层显示 AI 画作，不接收指针事件。
  - 标记层显示用户标记，不接收指针事件。
  - 最上层是透明命中区域，接收主指针拖动；画布使用 `touch-action: none`，避免触摸滚动。
  - 用户画笔是固定样式的标记笔：暖白描边底座 + 亮粉色标记线，和 AI 画作明确区分。
- 画布下方的标记操作区：
  - 只有一行：左侧是 `标记` / `移动` 工具切换，中间是标记笔提醒，右侧是 `清除标记`。
  - 界面不提供用户画圆、用户调色、用户调粗细或用户清空 AI 画作的工具。

## 4. 操作与行为

### 4.1 用户标记笔

- 用户在画布上按下主指针并拖动，页面在标记层绘制连续标记；抬起或取消时结束这一笔。
- 标记路径通过 SVG 屏幕坐标矩阵映射到 `900 × 1200` 逻辑画布坐标（即使画布边缘被 `slice` 裁切也能正确定位）。标记保存为独立的 annotation 对象，不进入 AI 的 `artwork` 数据。
- 每次完成标记后：
  - 标记计数加 1，状态显示 `已标记区域，等待 AI 处理`。
  - 页面发送 `board-annotate` 应用级事件，包含标记 id、原始采样点数、最多 80 个画布坐标采样点 `path`、边界和当前标记数量。
  - GPP 同时自动捕获对应的 `gesture` 事件。`gesture` 是完整交互记录；`board-annotate.path` 已换算为 `900 × 1200` 画布坐标，是 AI 修改区域时最方便的直接输入。两者描述同一次标记。
- 用户可以在同一画作上多次标记，最多保留 60 条标记；超过上限时移除最早的标记。
- 标记层只供用户指示，不应被 AI 当成最终图形保留。AI 完成修改后应清理标记（命令默认会清理）。

### 4.2 画布缩放与移动

- 画布支持缩放和平移，操作只改变 `#worldLayer` 的视图变换，不改变 `900 × 1200` 画布坐标、AI 画作数据和标记数据。
- 工具切换：
  - `标记`（默认）：鼠标左键拖动、单指触摸拖动会绘制标记。
  - `移动`：鼠标左键拖动、单指触摸拖动会平移画布。
  - 工具切换按钮位于画布下方一行，激活项使用 `aria-pressed="true"`。
- 缩放：
  - 鼠标滚轮在画布上滚动时，以指针位置为中心缩放。
  - 触摸双指捏合时，以双指中点为锚点缩放并同时支持双指平移。
  - 缩放范围限制在 `25%` 到 `500%`。
- 平移：
  - 触摸双指拖动可平移，无论当前是 `标记` 还是 `移动` 工具。
  - 鼠标中键或右键在画布上拖动可平移，不受当前工具限制。
  - 画布外框的白色/纸张边界固定，平移和缩放只作用于其内部的画作与标记。
- 缩放比例按钮显示当前缩放百分比；点击后重置到 `100%` 并把画作移回初始位置。
- 双指手势开始时，如果已经用单指开始了一笔标记，应取消该笔标记，不发送 `board-annotate`；双指松开后，剩余的单指直到全部抬起前不再开始新的标记。
- 每次平移、缩放结束后，页面发送 `board-view` 应用级事件，包含当前缩放、位移、工具和触发原因（`wheel`、`pinch`、`pan`、`drag`、`reset`）。滚轮缩放使用短延迟合并连续事件，避免每次滚轮刻度都唤醒 agent。
- 缩放和平移是本地视图操作；`board-view` 不是修改画作的指令，agent 不应因为导航事件重绘画作。

### 4.3 清除标记

- 用户点击 `清除标记` 会清空全部标记，状态显示 `标记已清除`。
- 清除标记不会修改 AI 画作；按钮点击本身会被 GPP 自动捕获为 `click`。
- 如果没有标记，点击不会产生画面变化，只显示状态提示。

### 4.4 AI 绘制命令

页面通过 `window.gpp.onCommand(handler)` 接受以下命令。所有命令由 agent 用 `gpp_command` 发送，AI 是画作的唯一修改者。

| 命令 type | 其他字段 | 行为 |
| --- | --- | --- |
| `replace-artwork` | `shapes`: 完整形状数组；`clearAnnotations`: 可选，默认 `true` | 用新的 AI 画作替换全部图形。所有形状重新淡入显示。 |
| `add-shapes` | `shapes`: 形状数组；`clearAnnotations`: 可选，默认 `true` | 追加 AI 形状；新形状淡入显示。id 不能与现有形状重复。 |
| `remove-shapes` | `ids`: 要移除的形状 id 数组；`clearAnnotations`: 可选，默认 `true` | 删除指定 AI 形状，其余画作保留。 |
| `clear-artwork` | `clearAnnotations`: 可选，默认 `true` | 清空全部 AI 形状，画布变为空白。 |
| `clear-annotations` | — | 只清除用户标记。 |
| `set-status` | `text`: 状态文本 | 更新状态标签，用于反馈“AI 正在绘制…”或“画作已更新”。 |
| `save-image` | — | 触发当前画布保存；页面发送 `artwork-save-chunk` / `artwork-save-complete`，由 agent 写入图片和作品。 |
| `new-canvas` | — | 清空当前画布并进入空白画布，发送 `artwork-new`。 |
| `show-home` | — | 回到画板首页，保留当前画布。 |

- 命令失败时返回 `ok:false`，页面状态和画作保持不变；agent 根据 `data.error` 修正后重试。
- 成功的命令返回 `message` 和 `state`，`state` 包含 `screen`、`artworkCount`、`annotationCount`、`worksCount`、`saving`、`status`。
- 命令只允许操作 AI 画作与标记，不允许脚本或外部资源。

### 4.5 形状数据约定

每个形状对象至少包含 `id` 和 `type`。`id` 在整幅画作中必须唯一，长度不超过 80；命令中的形状必须提供 `id`。

- 公共字段：`fill`、`stroke`、`strokeWidth`、`opacity`、`transform`。
- 支持的 `type`：
  - `circle`：`cx`、`cy`、`r`。
  - `ellipse`：`cx`、`cy`、`rx`、`ry`。
  - `rect`：`x`、`y`、`width`、`height`、可选 `rx`。
  - `line`：`x1`、`y1`、`x2`、`y2`。
  - `path`：`d`（SVG 路径数据）。
  - `text`：`x`、`y`、`text`，可选 `fontSize`、`fontWeight`、`textAnchor`、`fontFamily`。
- 颜色支持十六进制、`rgb/rgba`、`hsl/hsla`、安全颜色名、`none`、`transparent` 和形如 `url(#gradientId)` 的页内渐变引用。页面内置渐变 `gpp-sky` 和 `gpp-sun`。
- 未提供 `fill` 时：圆形/椭圆/矩形/路径若提供了 `stroke` 则填充为 `none`，否则为深色；线段默认只描边。未提供 `strokeWidth` 且存在描边时默认宽度为 2。建议 AI 显式提供 `fill` 和 `stroke`。
- 单个画作最多 180 个形状；`text` 最长 200 字符。坐标使用 `900 × 1200` 逻辑画布单位。

示例：

```json
{
  "type": "add-shapes",
  "shapes": [
    { "id": "moon", "type": "circle", "cx": 744, "cy": 300, "r": 34, "fill": "#fff0b8", "opacity": 0.92 },
    { "id": "roof-light", "type": "path", "d": "M660 972 Q714 910 768 972", "fill": "none", "stroke": "#fff3d6", "strokeWidth": 3 }
  ],
  "clearAnnotations": true
}
```

### 4.6 AI 工作流

- 收到用户标记后，agent 调用 `gpp_events` 读取 `board-annotate`（含 `path` 画布坐标点）和 `gesture`（完整交互记录、边界、目标显示尺寸、画布 intrinsic 尺寸）。修改区域时优先使用 `board-annotate.path`。
- 如果只收到没有 `board-annotate` 的 gesture 或 `board-view` 事件，说明用户正在平移或缩放视图，不应把这当成修改画作的标记请求。
- 结合用户文字，判断要修改的区域。执行“删除圈选范围”这类请求时，以圈选路径闭合出的区域为范围；保留区域外图形，不要凭空猜测范围。
- 用 `gpp_command` 更新画作。可以一次 `replace-artwork` 修改整幅画，也可以用多条 `add-shapes`/`remove-shapes` 让 AI 逐步绘制并让用户看到变化。
- 用户标记是操作指令的范围提示，不是最终画面；AI 修改后应清理标记。需要逐步绘制时，可在最后一条指令设置 `clearAnnotations: true`。
- 修改完成后，把当前完整的 `artwork` 写入应用数据文件，并可通过 `set-status` 显示结果。保存图片、新建画布和返回首页等操作由首页/画布按钮或对应命令触发，不要因为普通 `click`、`scroll` 或 `board-view` 事件重绘。
- 调用 `gpp_events` 查看 `gpp-command-result`，只有在 `data.ok` 为 true 或收到成功回执后才向用户说明画作已更新。
- 收到 `artwork-new` 时，说明用户已新建空白画布：把 `artwork.json` 的 `artwork` 写为空数组即可，不要重新渲染正在显示的画布，保留 AI 刚收到的后续绘制指令。
- 收到 `artwork-save-chunk` / `artwork-save-complete` 时，按 4.7 节保存图片和作品文件，然后用同一个 `view_id` 重新打开画板首页；不要把保存图片事件当成修改画作的命令。
- 普通标记事件不得触发整页重绘；只有确实需要修改页面结构时才使用 `gpp_render`。

### 4.7 保存图片与画板首页

#### 4.7.1 首页与新建画布

- 页面默认显示画板首页，包含当前画布、`新建画作` 按钮和已保存画作画廊。
- `新建画作`：
  - 当前画布为空时，直接进入空白画布。
  - 当前画布非空时，页面先显示确认对话框；用户确认后清空当前画布并进入空白画布。
  - 页面发送 `artwork-new` 事件。agent 收到后把 `artwork.json` 的 `artwork` 写为空数组；已保存的作品不受影响。
- `继续绘制` / 画布的 `首页` 按钮只在页面本地切换视图，不发送保存事件，也不应触发 agent 整页重绘。

#### 4.7.2 保存图片

- 用户点击画布顶部 `保存图片`，或在聊天中由 agent 发送 `save-image` 命令时，页面把当前 `artwork` 导出为完整 `900 × 1200` SVG 快照（只包含 AI 画作，不包含用户标记、缩放和平移）。
- 页面生成以下保存数据：
  - `workId`：本次保存的作品 ID；
  - `title`：如 `画作 2026-12-24 14:30`；
  - `createdAt`：ISO 时间；
  - `artwork`：当前完整形状数组；
  - `imageSvg`：带 XML 声明的完整 SVG 图片文本。
- 页面把上述对象序列化为 JSON、做 UTF-8 Base64 后切片发送事件：
  - 每个切片为 1700 个 Base64 字符；每条 `artwork-save-chunk` 事件包含最多 3 个切片：
    `{ "saveId": "...", "title": "...", "createdAt": "...", "total": 切片总数, "start": 首个切片序号, "chunks": ["...", "...", "..."] }`。
  - 所有分片发送完成后发送 `artwork-save-complete`：`{ "saveId", "title", "createdAt", "total" }`。
  - 保存期间 `保存图片` 按钮禁用；页面显示 `正在保存图片…`。
- agent 处理流程：
  1. 用 `gpp_events` 读取同一 `saveId` 的全部 `artwork-save-chunk`，按 `start` 和 `chunks` 顺序拼接 Base64，再 UTF-8 解码并解析 JSON。
  2. 校验 `artwork` 是合法形状数组、`imageSvg` 以 `<svg` 开头且包含 `viewBox`。
  3. 写入 `works/<workId>.json`（见 4.8 节），并写入 `images/<workId>.svg` 图片文件。
  4. 用当前画布形状写回 `artwork.json`。
  5. 读取所有 `works/*.json` 和当前 `artwork.json`，用同一个 `view_id` 调用 `gpp_open_app`，传入更新后的 `artwork`、`works` 和 `flash`（例如 `{ "kind": "success", "text": "图片已保存" }`）。页面会回到画板首页，新作品出现在画廊中。
- 每个保存请求是一个新的作品；不覆盖之前保存的作品。当前画布内容保持不变。
- 保存图片的 SVG 是独立图片文件，可在文件系统中打开；画板首页通过作品 JSON 中的 `artwork` 形状绘制缩略图。

### 4.8 运行数据与持久化

- 画作数据目录：`$DSH_HOME/gpp/app-data/drawing-app/`。
- 画作文件：`artwork.json`，格式为：

```json
{
  "schemaVersion": 1,
  "appId": "drawing-app",
  "artwork": []
}
```

- 已保存作品文件：`works/<workId>.json`，格式为：

```json
{
  "schemaVersion": 1,
  "appId": "drawing-app",
  "workId": "work-...",
  "title": "画作 2026-12-24 14:30",
  "createdAt": "2026-12-24T06:30:00.000Z",
  "artwork": []
}
```

- 已保存图片文件：`images/<workId>.svg`，即保存时导出的完整 `900 × 1200` SVG 图片。
- 打开应用时，agent 读取 `artwork.json` 的 `artwork` 作为当前画布，读取 `works/*.json` 作为 `works`，并把它们作为 `replacements` 传入；文件不存在时使用默认 AI 画作和空画廊。
- AI 每次修改画作后，把当前完整的 `artwork` 数组写回 `artwork.json`；用户新建画布时写入空数组。建议先写临时文件再重命名，避免中断产生不完整 JSON。
- 用户保存图片时，agent 按 4.7.2 节写入新的 `works/<workId>.json` 和 `images/<workId>.svg`，并重新打开首页。
- 标记是临时的用户指示，不写入画作文件，也不需要跨视图保留。
- 若用户明确要求保存为新的默认画面，则同步更新本文档的默认画作和版本号。

## 5. GPP 数据契约

- 页面通过 `window.gpp.emit(name, data)` 发送应用级事件：
  - `board-annotate`：`annotationId`、`points`（原始采样点数）、`path`（最多 80 个 `{x,y}` 画布坐标点，已换算到 `900 × 1200`）、`bounds`（`x`、`y`、`width`、`height`）、`annotationCount`、`canvas`（`width`、`height`）。
  - `board-view`：`scale`、`tx`、`ty`、`tool`、`reason`（`wheel`、`pinch`、`pan`、`drag`、`reset`）、`canvas`（`width`、`height`）。它只表示本地视图变化，不表示画作修改。
  - `artwork-new`：用户新建空白画布；`{ artworkCount: 0, canvas: { width, height } }`。agent 把 `artwork.json` 当前画作写为空数组。
  - `artwork-save-chunk`：保存图片的 Base64 分片，及 `saveId`、`title`、`createdAt`、`total`、`start`、`chunks`。
  - `artwork-save-complete`：保存图片分片发送完成，`{ saveId, title, createdAt, total }`。
- 以上事件在 GPP 中表现为 `custom` 类型；GPP 同时自动捕获画布上的 `gesture`、`click` 等事件。
- 画布上的主指针拖拽必须产生 `gesture` 事件；手势数据包含完整采样路径、路径边界、目标显示尺寸、画布 intrinsic 尺寸、指针类型和持续时间。`gesture` 是完整交互记录；`board-annotate.path` 是同一笔在画布逻辑坐标中的采样，便于直接用于修改区域。
- 只有同时伴随 `board-annotate` 的 gesture 才代表用户标记了待修改区域；平移、缩放和双指手势产生的 gesture 没有对应的 `board-annotate`，agent 应将其视为视图导航，不要修改画作。
- 页面通过 `window.gpp.onCommand(handler)` 接受第 4.4 节的命令；命令回执通过 `gpp-command-result` 事件返回。
- 页面所有交互事件均应被 GPP 捕获并可按需读取；页面加载、内部初始化、命令处理和状态更新不得主动调用 `emit`，避免自动唤醒循环。

## 6. 验收标准

- 打开后默认显示画板首页：当前画布预览、`新建画作` 按钮、`已保存的画作` 画廊和空状态；点击 `继续绘制` 进入当前画布。
- 首页 `新建画作` 可创建空白画布；当前画布非空时先显示确认对话框。
- 画布上的 `保存图片` 会发送保存分片，agent 保存 SVG 图片和作品 JSON 后，画板首页展示新作品缩略图。
- 打开画布后显示由 AI 绘制的初始竖幅风景画；白色画布铺满上下控制条之间的可用高度和宽度，画板内部没有额外边框或边距。
- 界面没有用户画圆、用户调色、粗细或清空 AI 画作的工具。
- 用户可以在“标记”模式下用单指或鼠标左键绘制标记，在“移动”模式下拖动平移画布；鼠标滚轮和双指捏合可缩放，鼠标中键/右键拖动可平移。
- 缩放时以指针或双指中点为锚点；缩放比例按钮可重置到 `100%` 和初始位置。
- 用户只能在画布上用标记笔圈出区域，并可点击清除标记；标记样式与 AI 画作明显不同。
- 用户完成标记后，GPP 能读取到 gesture 路径和 `board-annotate` 摘要（含画布坐标 `path`）；页面不会主动重绘。
- AI 可以通过 `gpp_command` 的 `replace-artwork`、`add-shapes`、`remove-shapes` 修改画作，页面原地更新；新形状有淡入反馈；成功后返回状态。
- 页面在浅色和暗色页面环境中都可读，标记在彩色画作上清晰可见。
- 画作可通过 `artwork.json` 在切换视图或重新打开后保留；已保存作品可通过 `works/*.json` 和 `images/*.svg` 保留。
- 页面加载时没有自动事件。

## 7. 实现参考

- 基线视图：无固定视图 ID；由 `gpp_open_app` 首次打开时创建。
- 画布：`#boardSvg` 的 viewBox 为 `0 0 900 1200`，使用 `preserveAspectRatio="xMidYMid slice"`；AI 图形层为 `#artworkLayer`，标记层为 `#annotationLayer`，二者包在 `#worldLayer` 中；透明命中层为 `#hitArea`。
- 页面高度：`body` 为 `height: 100%`、隐藏横向滚动；`.workspace` 使用纵向 `flex`，首页 `#homeView` 和画布 `#canvasView` 是同级视图，`#boardSvg` 外框在最外层 `flex` 中铺满画布视图剩余空间。
- 首页：`#homeView` 显示当前画布 `#currentPreview`、已保存画廊 `#worksGrid`；`state.works` 来自 `works` replacement，`state.flash` 来自 `flash` replacement。
- 视图：`state.view` 保存画布缩放 `scale`、`tx`、`ty`，`applyView()` 将 `translate(tx ty) scale(scale)` 应用到 `#worldLayer`；缩放比例按钮 `#viewBadge` 显示百分比并重置视图。`state.screen` 区分首页和画布，另有 `state.saving`。
- 图片导出：`buildArtworkSvgElement()` 把当前形状转成完整 SVG（含渐变、白色画布和所有 AI 形状）；`saveWorkImage()` 生成 JSON、Base64 分片并发送保存事件。
- 工具：`state.tool` 为 `mark` 或 `move`；按钮 `#markTool` / `#moveTool` 切换。多指触摸使用 `touches`、`pinchState` 和 `panState` 分流，鼠标中键/右键拖动始终平移。
- 默认画作和内置渐变位于末尾可运行基线中。默认画作的形状 ID 见第 2 节。
- 应用数据默认路径：`$DSH_HOME/gpp/app-data/drawing-app/`，含 `artwork.json`、`works/<workId>.json` 和 `images/<workId>.svg`。
- 页面不依赖 localStorage、sessionStorage、Cookie 或网络请求；全部图形由页内 JavaScript 生成。

## 8. 版本记录

- `2026-12-24` v3.1：默认画作顶部标语从“中国，我爱你”改为“我爱GPP”，形状 ID 保持 `slogan`。
- `2026-12-24` v3.0：新增画板首页、当前画布预览、已保存画作画廊和新建空白画布；新增保存图片为 SVG 文件与作品 JSON，并通过分片事件交给 agent 保存。
- `2026-12-24` v2.7：默认画作天空顶部新增红色标语“中国，我爱你”，形状 ID 为 `slogan`。
- `2026-12-24` v2.6：移除画板上方的说明文字，画板从 GPP 标题栏下方直接开始，操作提示保留在底部标记工具行。
- `2026-12-24` v2.5：移除画板内部的工作区边框、圆角、内边距、投影，以及白色画布的独立描边和投影；画布铺满 GPP 设备边框内的可用区域，只保留上下控制条。
- `2026-12-24` v2.4：移除应用内部的应用名和大标题，只保留一行操作提示；标题统一由 GPP 标题栏提供。
- `2026-12-24` v2.3：新增 `标记` / `移动` 工具切换、鼠标滚轮缩放、双指捏合缩放、双指/鼠标中键右键拖动平移、缩放比例复位按钮，以及 `board-view` 视图导航事件。
- `2026-12-24` v2.2：画布改为竖幅 `900 × 1200` 并铺满页面剩余空间；新增深色画室台面和清晰画布边框；标记坐标改用屏幕矩阵换算，`board-annotate` 新增画布坐标采样路径。
- `2026-12-24` v2.1：把状态提醒移动到形状数量之后；标记笔提醒和清除标记按钮合并到画布下方一行。
- `2026-12-24` v2.0：重做为 AI 画板。移除用户画圆、调色、粗细和清空画作工具；新增 AI 形状引擎、标记笔、AI 绘制命令和运行数据持久化。
- `2026-12-23` v1.1：原用户绘图工具版本（已由 v2.0 取代）。

## 9. 可运行基线（HTML）

<!-- gpp-runtime-html:start -->
```html
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI 画板</title>
<style>
  :root {
    color-scheme: light;
    --page: #f4f0e9;
    --panel: #fffdf8;
    --panel-soft: #f8f2e7;
    --ink: #1f242b;
    --muted: #6f7682;
    --line: #e6dccd;
    --accent: #e26d3c;
    --accent-soft: rgba(226, 109, 60, 0.12);
    --marker: #ff3d6e;
    --board-edge: #e8dfd2;
    --desk: #242b35;
    --desk-soft: #303945;
    --desk-line: #495463;
    --desk-ink: #f1f5fa;
    --desk-muted: #aeb8c6;
    --desk-accent: #ff9b6a;
    --canvas-edge: #10151c;
    --canvas-highlight: rgba(255, 255, 255, 0.14);
    --shadow: 0 24px 60px rgba(0, 0, 0, 0.28);
  }
  @media (prefers-color-scheme: dark) {
    :root {
      color-scheme: dark;
      --page: #14171c;
      --panel: #1c2027;
      --panel-soft: #232832;
      --ink: #eef2f6;
      --muted: #9ca5b2;
      --line: #323a45;
      --accent: #ff8a57;
      --accent-soft: rgba(255, 138, 87, 0.14);
      --marker: #ff5a82;
      --board-edge: #3a3f48;
      --desk: #171d25;
      --desk-soft: #232c37;
      --desk-line: #384453;
      --desk-ink: #f1f5fa;
      --desk-muted: #a7b3c2;
      --desk-accent: #ff9b6a;
      --canvas-edge: #05070a;
      --canvas-highlight: rgba(255, 255, 255, 0.10);
      --shadow: 0 28px 70px rgba(0, 0, 0, 0.55);
    }
  }
  * { box-sizing: border-box; }
  html, body { height: 100%; }
  body {
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
    overflow: hidden;
    background:
      radial-gradient(circle at 15% 0%, var(--accent-soft), transparent 32rem),
      var(--page);
    color: var(--ink);
    font: 14px/1.5 "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  }
  button { font: inherit; }
  [hidden] { display: none !important; }
  .workspace {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    min-height: 0;
    width: 100%;
    max-width: none;
    margin: 0 auto;
  }
  .home-view {
    flex: 1 1 auto;
    min-height: 0;
    overflow-y: auto;
    padding: 18px 18px 22px;
    background:
      radial-gradient(circle at 0% 0%, rgba(255, 155, 106, 0.14), transparent 24rem),
      var(--desk);
    color: var(--desk-ink);
  }
  .home-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
  }
  .home-title { margin: 0; font-size: 24px; line-height: 1.2; color: var(--desk-ink); }
  .home-subtitle { margin: 6px 0 0; max-width: 34ch; color: var(--desk-muted); font-size: 12px; }
  .home-new {
    flex: none;
    padding: 10px 16px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 999px;
    background: var(--accent);
    color: #fff;
    font-weight: 700;
    cursor: pointer;
  }
  .home-new:hover { filter: brightness(1.06); }
  .home-new:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
  .home-flash {
    margin: 14px 0 0;
    padding: 10px 12px;
    border: 1px solid rgba(84, 212, 156, 0.32);
    border-radius: 12px;
    background: rgba(84, 212, 156, 0.14);
    color: #c9f7df;
    font-size: 12px;
  }
  .home-flash.error {
    border-color: rgba(255, 120, 120, 0.34);
    background: rgba(255, 120, 120, 0.14);
    color: #ffd4d4;
  }
  .home-section { margin-top: 22px; }
  .home-section-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 10px;
  }
  .home-section-title { margin: 0; font-size: 15px; color: var(--desk-ink); }
  .home-section-meta { color: var(--desk-muted); font-size: 11px; }
  .current-card {
    display: grid;
    grid-template-columns: minmax(92px, 132px) minmax(0, 1fr);
    gap: 14px;
    align-items: end;
    padding: 12px;
    border: 1px solid var(--desk-line);
    border-radius: 18px;
    background: rgba(255, 255, 255, 0.04);
  }
  .art-preview {
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 12px;
    background: #fffdf8;
  }
  .art-preview svg { display: block; width: 100%; height: 100%; }
  .current-preview { width: 100%; aspect-ratio: 3 / 4; }
  .current-copy { min-width: 0; }
  .current-copy p { margin: 0 0 12px; color: var(--desk-muted); font-size: 12px; }
  .home-secondary {
    padding: 8px 14px;
    border: 1px solid var(--desk-line);
    border-radius: 999px;
    background: var(--desk-soft);
    color: var(--desk-ink);
    cursor: pointer;
  }
  .home-secondary:hover { border-color: var(--desk-accent); color: #fff; }
  .home-secondary:focus-visible { outline: 2px solid var(--desk-accent); outline-offset: 2px; }
  .works-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(116px, 1fr));
    gap: 12px;
  }
  .work-card {
    min-width: 0;
    padding: 8px;
    border: 1px solid var(--desk-line);
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.04);
  }
  .work-preview { aspect-ratio: 3 / 4; }
  .work-title {
    margin: 8px 0 0;
    overflow: hidden;
    color: var(--desk-ink);
    font-size: 12px;
    font-weight: 650;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .work-date { margin: 2px 0 0; color: var(--desk-muted); font-size: 11px; }
  .home-empty {
    margin: 0;
    padding: 18px;
    border: 1px dashed var(--desk-line);
    border-radius: 14px;
    color: var(--desk-muted);
    font-size: 12px;
    text-align: center;
  }
  .canvas-view {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .canvas-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .canvas-action {
    padding: 6px 12px;
    border: 1px solid var(--desk-line);
    border-radius: 999px;
    background: var(--desk-soft);
    color: var(--desk-ink);
    font-size: 12px;
    cursor: pointer;
  }
  .canvas-action:hover { border-color: var(--desk-accent); }
  .canvas-action:focus-visible { outline: 2px solid var(--desk-accent); outline-offset: 2px; }
  .canvas-action.primary { border-color: transparent; background: var(--accent); color: #fff; font-weight: 700; }
  .canvas-action:disabled { opacity: 0.55; cursor: default; }
  .modal {
    position: fixed;
    inset: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: rgba(5, 8, 12, 0.62);
  }
  .modal-card {
    width: min(100%, 360px);
    padding: 20px;
    border-radius: 20px;
    background: var(--panel);
    color: var(--ink);
    box-shadow: var(--shadow);
  }
  .modal-card h2 { margin: 0 0 8px; font-size: 18px; }
  .modal-card p { margin: 0; color: var(--muted); font-size: 13px; }
  .modal-actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; margin-top: 18px; }
  .modal-button {
    padding: 8px 14px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--panel-soft);
    color: var(--ink);
    cursor: pointer;
  }
  .modal-button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .modal-button.danger { border-color: transparent; background: var(--accent); color: #fff; font-weight: 700; }
  .status {
    flex: 0 1 auto;
    min-width: 0;
    max-width: 320px;
    padding: 3px 9px;
    border: 1px solid var(--desk-line);
    border-radius: 999px;
    background: var(--desk-soft);
    color: var(--desk-muted);
    font-size: 11px;
    line-height: 1.5;
    text-align: left;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .view-badge {
    flex: none;
    min-width: 44px;
    border: 1px solid var(--desk-line);
    border-radius: 999px;
    padding: 3px 9px;
    background: transparent;
    color: var(--desk-muted);
    font-size: 11px;
    cursor: pointer;
    white-space: nowrap;
  }
  .view-badge:hover { border-color: var(--desk-accent); color: var(--desk-ink); }
  .view-badge:focus-visible { outline: 2px solid var(--desk-accent); outline-offset: 2px; }
  .studio {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    margin-top: 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    background:
      radial-gradient(circle at 18% 0%, rgba(255, 255, 255, 0.06), transparent 26rem),
      var(--desk);
    box-shadow: none;
  }
  .studio-bar {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    padding: 8px 14px 10px;
  }
  .art-meta {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    min-width: 0;
    color: var(--desk-muted);
    font-size: 12px;
  }
  .art-meta strong { color: var(--desk-ink); }
  .ai-pulse {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--desk-accent);
    box-shadow: 0 0 0 4px rgba(255, 155, 106, 0.16);
  }
  .count { color: var(--desk-muted); }
  .mark-row {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 14px 12px;
    flex-wrap: nowrap;
  }
  .tool-switch {
    display: inline-flex;
    flex: none;
    padding: 2px;
    border: 1px solid var(--desk-line);
    border-radius: 999px;
    background: var(--desk-soft);
  }
  .tool-button {
    border: 0;
    border-radius: 999px;
    padding: 5px 10px;
    background: transparent;
    color: var(--desk-muted);
    font-size: 12px;
    cursor: pointer;
    white-space: nowrap;
  }
  .tool-button[aria-pressed="true"] {
    background: var(--desk-ink);
    color: var(--desk);
  }
  .tool-button:hover { color: var(--desk-ink); }
  .tool-button[aria-pressed="true"]:hover { color: var(--desk); }
  .tool-button:focus-visible { outline: 2px solid var(--desk-accent); outline-offset: 2px; }
  .marker-chip {
    display: inline-flex;
    align-items: center;
    flex: 1 1 auto;
    gap: 7px;
    min-width: 0;
    padding: 7px 11px;
    border: 1px solid var(--desk-line);
    border-radius: 999px;
    background: var(--desk-soft);
    color: var(--desk-muted);
    font-size: 12px;
  }
  .marker-text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .mark-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--marker);
    box-shadow: 0 0 0 3px rgba(255, 61, 110, 0.15);
    flex: none;
  }
  .clear-button {
    flex: none;
    border: 1px solid var(--desk-line);
    border-radius: 999px;
    padding: 7px 12px;
    background: transparent;
    color: var(--desk-ink);
    cursor: pointer;
    font-size: 12px;
    white-space: nowrap;
  }
  .clear-button:hover { border-color: var(--desk-accent); color: var(--desk-accent); }
  .clear-button:focus-visible { outline: 2px solid var(--desk-accent); outline-offset: 2px; }
  .board-frame {
    flex: 1 1 auto;
    min-height: 0;
    position: relative;
    overflow: hidden;
    border: 0;
    border-radius: 0;
    background: #fffdf8;
    box-shadow: none;
  }
  #boardSvg {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    cursor: crosshair;
    user-select: none;
    -webkit-user-select: none;
  }
  #boardSvg[data-tool="move"] { cursor: grab; }
  #boardSvg.panning { cursor: grabbing; }
  .ai-shape-new { animation: ai-reveal 0.44s ease-out both; }
  @keyframes ai-reveal {
    from { opacity: 0; filter: blur(3px); }
    to { opacity: 1; filter: blur(0); }
  }
  @media (max-width: 620px) {
    .home-view { padding: 14px 12px 18px; }
    .current-card { grid-template-columns: 96px minmax(0, 1fr); }
    .works-grid { grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); }
    .studio-bar { padding: 8px 10px; }
    .mark-row { padding: 8px 10px 10px; }
    .status { max-width: 200px; }
  }
</style>
</head>
<body>
<main class="workspace">
  <section id="homeView" class="home-view" aria-labelledby="homeTitle">
    <header class="home-head">
      <div>
        <h2 id="homeTitle" class="home-title">我的画作</h2>
        <p class="home-subtitle">AI 负责绘制；保存图片后，画作会出现在这里。</p>
      </div>
      <button id="newCanvasButton" class="home-new" type="button">＋ 新建画作</button>
    </header>
    <p id="flashMessage" class="home-flash" role="status" hidden></p>
    <section class="home-section" aria-labelledby="currentSectionTitle">
      <div class="home-section-head">
        <h3 id="currentSectionTitle" class="home-section-title">当前画布</h3>
        <span id="currentMeta" class="home-section-meta"></span>
      </div>
      <div class="current-card">
        <div id="currentPreview" class="art-preview current-preview" role="img" aria-label="当前画布预览"></div>
        <div class="current-copy">
          <p>继续当前画布，或新建一幅空白画布交给 AI 绘制。</p>
          <button id="continueButton" class="home-secondary" type="button">继续绘制</button>
        </div>
      </div>
    </section>
    <section class="home-section" aria-labelledby="worksSectionTitle">
      <div class="home-section-head">
        <h3 id="worksSectionTitle" class="home-section-title">已保存的画作</h3>
        <span id="worksCount" class="home-section-meta"></span>
      </div>
      <div id="worksGrid" class="works-grid"></div>
      <p id="worksEmpty" class="home-empty" hidden>还没有保存的画作。打开画布并点击“保存图片”后，它会出现在这里。</p>
    </section>
  </section>

  <section id="canvasView" class="canvas-view" hidden>
  <section class="studio" aria-label="AI 画布">
    <div class="studio-bar">
      <div class="art-meta">
        <span class="ai-pulse" aria-hidden="true"></span>
        <strong>AI 画作</strong>
        <span id="shapeCount" class="count"></span>
        <span id="status" class="status" role="status" aria-live="polite">AI 画作已就绪</span>
        <button id="viewBadge" class="view-badge" type="button" title="点击重置缩放和位置" aria-label="当前缩放 100%，点击重置视图">100%</button>
      </div>
      <div class="canvas-actions">
        <button id="homeButton" class="canvas-action" type="button">首页</button>
        <button id="saveImageButton" class="canvas-action primary" type="button">保存图片</button>
      </div>
    </div>

    <div class="board-frame">
      <svg id="boardSvg" viewBox="0 0 900 1200" preserveAspectRatio="xMidYMid slice" role="img" aria-label="AI 画布">
        <defs>
          <linearGradient id="gpp-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#e8f3ff"/>
            <stop offset="1" stop-color="#f8ecdf"/>
          </linearGradient>
          <radialGradient id="gpp-sun" cx="38%" cy="38%" r="74%">
            <stop offset="0" stop-color="#ffe7a4"/>
            <stop offset="1" stop-color="#ff9b42"/>
          </radialGradient>
        </defs>
        <g id="worldLayer" pointer-events="none">
          <g id="artworkLayer" pointer-events="none"></g>
          <g id="annotationLayer" pointer-events="none"></g>
        </g>
        <rect id="hitArea" x="0" y="0" width="900" height="1200" fill="transparent" pointer-events="all"></rect>
      </svg>
    </div>

    <div class="mark-row">
      <div class="tool-switch" role="group" aria-label="画布工具">
        <button id="markTool" class="tool-button" type="button" aria-pressed="true">标记</button>
        <button id="moveTool" class="tool-button" type="button" aria-pressed="false">移动</button>
      </div>
      <span class="marker-chip"><span class="mark-dot" aria-hidden="true"></span><span id="toolHint" class="marker-text">标记笔 · 圈出需要修改的区域</span></span>
      <button id="clearMarks" class="clear-button" type="button">清除标记</button>
    </div>
  </section>
  </section>
</main>
<div id="newCanvasModal" class="modal" role="dialog" aria-modal="true" aria-labelledby="newCanvasTitle" hidden>
  <div class="modal-card">
    <h2 id="newCanvasTitle">新建空白画布？</h2>
    <p>当前画布上的画作不会进入“已保存的画作”；如果需要保留，请先点击“保存图片”。</p>
    <div class="modal-actions">
      <button id="newCanvasCancel" class="modal-button" type="button">留在当前画布</button>
      <button id="newCanvasConfirm" class="modal-button danger" type="button">新建空白画布</button>
    </div>
  </div>
</div>
<script>
  (function () {
    // APP_DATA_START
    var INJECTED_ARTWORK = /*__GPP_DATA_START__:artwork*/null/*__GPP_DATA_END__:artwork*/;
    var INJECTED_WORKS = /*__GPP_DATA_START__:works*/[]/*__GPP_DATA_END__:works*/;
    var INJECTED_FLASH = /*__GPP_DATA_START__:flash*/null/*__GPP_DATA_END__:flash*/;
    // APP_DATA_END

    var SVG_NS = 'http://www.w3.org/2000/svg';
    var VIEW_W = 900;
    var VIEW_H = 1200;
    var MAX_SHAPES = 180;
    var MAX_ANNOTATIONS = 60;
    var MARKER_COLOR = '#ff3d6e';

    var DEFAULT_ARTWORK = [
      { id: 'sky', type: 'rect', x: 0, y: 0, width: 900, height: 1200, fill: 'url(#gpp-sky)' },
      { id: 'sun-halo', type: 'circle', cx: 700, cy: 220, r: 130, fill: '#ffcf8a', opacity: 0.28 },
      { id: 'sun', type: 'circle', cx: 700, cy: 220, r: 88, fill: 'url(#gpp-sun)' },
      { id: 'cloud-a', type: 'path', d: 'M92 239 C92 219 110 202 132 202 C138 184 157 172 178 172 C196 172 212 183 219 199 C239 195 260 208 262 228 C276 231 286 241 286 251 L92 251 Z', fill: 'rgba(255, 255, 255, 0.76)' },
      { id: 'cloud-b', type: 'path', d: 'M500 172 C506 156 522 145 540 145 C551 131 570 123 589 123 C612 123 631 139 638 160 C659 158 677 173 680 192 L500 192 Z', fill: 'rgba(255, 255, 255, 0.62)' },
      { id: 'birds', type: 'path', d: 'M310 382 C320 372 330 372 340 382 C350 372 360 372 370 382 M400 352 C407 345 414 345 421 352 C428 345 435 345 442 352', fill: 'none', stroke: '#455a75', strokeWidth: 3, opacity: 0.62 },
      { id: 'slogan', type: 'text', x: 450, y: 112, text: '我爱GPP', fontSize: 58, fontWeight: '800', textAnchor: 'middle', fill: '#c81e1e', stroke: '#fff7e6', strokeWidth: 4, fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif' },
      { id: 'mountains-far', type: 'path', d: 'M0 840 L132 680 L232 780 L374 630 L498 800 L642 680 L772 820 L900 720 L900 1200 L0 1200 Z', fill: '#a9c2dc', opacity: 0.72 },
      { id: 'mountains-near', type: 'path', d: 'M0 960 L160 820 L312 930 L482 790 L628 970 L760 850 L900 970 L900 1200 L0 1200 Z', fill: '#7892b2', opacity: 0.85 },
      { id: 'hills-mid', type: 'path', d: 'M0 1010 C150 940 300 965 444 1005 C600 1048 744 975 900 1010 L900 1200 L0 1200 Z', fill: '#8ab89b' },
      { id: 'hills-front', type: 'path', d: 'M0 1110 C160 1058 320 1080 482 1110 C640 1140 770 1085 900 1105 L900 1200 L0 1200 Z', fill: '#5e9d79' },
      { id: 'tree-shadow', type: 'ellipse', cx: 228, cy: 1138, rx: 86, ry: 14, fill: 'rgba(30, 80, 50, 0.18)' },
      { id: 'tree-trunk', type: 'rect', x: 208, y: 990, width: 22, height: 132, rx: 7, fill: '#6b4a36' },
      { id: 'tree-crown-back', type: 'circle', cx: 222, cy: 954, r: 72, fill: '#3f8f68' },
      { id: 'tree-crown-left', type: 'circle', cx: 178, cy: 986, r: 48, fill: '#4da477' },
      { id: 'tree-crown-right', type: 'circle', cx: 270, cy: 986, r: 52, fill: '#2e7c59' },
      { id: 'house-shadow', type: 'ellipse', cx: 714, cy: 1138, rx: 102, ry: 14, fill: 'rgba(70, 55, 40, 0.18)' },
      { id: 'house-chimney', type: 'rect', x: 752, y: 918, width: 20, height: 56, fill: '#9c6a47' },
      { id: 'house-body', type: 'rect', x: 648, y: 974, width: 130, height: 134, rx: 8, fill: '#f7e2bd', stroke: '#a77a4e', strokeWidth: 4 },
      { id: 'house-roof', type: 'path', d: 'M622 980 L714 908 L806 980 Z', fill: '#c75f47', stroke: '#8b3d2f', strokeWidth: 3 },
      { id: 'house-door', type: 'rect', x: 700, y: 1032, width: 36, height: 76, rx: 4, fill: '#8a5b3d' },
      { id: 'house-window', type: 'rect', x: 750, y: 1022, width: 32, height: 32, rx: 3, fill: '#a8d7f2', stroke: '#7d593c', strokeWidth: 3 }
    ];

    var boardSvg = document.getElementById('boardSvg');
    var worldLayer = document.getElementById('worldLayer');
    var artworkLayer = document.getElementById('artworkLayer');
    var annotationLayer = document.getElementById('annotationLayer');
    var statusEl = document.getElementById('status');
    var shapeCountEl = document.getElementById('shapeCount');
    var viewBadge = document.getElementById('viewBadge');
    var markToolButton = document.getElementById('markTool');
    var moveToolButton = document.getElementById('moveTool');
    var toolHint = document.getElementById('toolHint');
    var clearMarksButton = document.getElementById('clearMarks');
    var homeView = document.getElementById('homeView');
    var canvasView = document.getElementById('canvasView');
    var currentPreview = document.getElementById('currentPreview');
    var currentMeta = document.getElementById('currentMeta');
    var worksGrid = document.getElementById('worksGrid');
    var worksCount = document.getElementById('worksCount');
    var worksEmpty = document.getElementById('worksEmpty');
    var flashMessage = document.getElementById('flashMessage');
    var newCanvasButton = document.getElementById('newCanvasButton');
    var continueButton = document.getElementById('continueButton');
    var homeButton = document.getElementById('homeButton');
    var saveImageButton = document.getElementById('saveImageButton');
    var newCanvasModal = document.getElementById('newCanvasModal');
    var newCanvasCancel = document.getElementById('newCanvasCancel');
    var newCanvasConfirm = document.getElementById('newCanvasConfirm');

    var MIN_SCALE = 0.25;
    var MAX_SCALE = 5;
    var state = {
      artwork: [],
      works: [],
      annotations: [],
      status: 'AI 画作已就绪',
      flash: null,
      drawing: null,
      markSerial: 0,
      shapeSerial: 0,
      tool: 'mark',
      screen: 'home',
      saving: false,
      view: { scale: 1, tx: 0, ty: 0 }
    };
    var touches = new Map();
    var panState = null;
    var pinchState = null;
    var suppressTouchMark = false;
    var viewEmitTimer = 0;

    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value));
    }

    function finiteNumber(value) {
      if (typeof value === 'number' && isFinite(value)) return value;
      if (typeof value === 'string' && value.trim() !== '') {
        var parsed = Number(value);
        if (isFinite(parsed)) return parsed;
      }
      return null;
    }

    function cleanPaint(value) {
      if (typeof value !== 'string') return null;
      var text = value.trim();
      if (text === '') return null;
      if (/^(?:#[0-9a-fA-F]{3,8}|none|transparent|currentColor)$/i.test(text)) return text;
      if (/^[a-zA-Z]+$/.test(text)) return text;
      if (/^(?:rgb|rgba|hsl|hsla)\([0-9a-zA-Z.,%\s+\-/]+\)$/.test(text)) return text;
      if (/^url\(#[-a-zA-Z0-9_]+\)$/.test(text)) return text;
      return null;
    }

    function normalizeShapes(value, options) {
      if (!Array.isArray(value)) throw new Error('artwork 必须是形状数组');
      if (value.length > MAX_SHAPES) throw new Error('形状数量超过 ' + MAX_SHAPES + ' 个');
      var settings = options || {};
      var used = new Set(settings.reserved ? settings.reserved : []);
      var result = [];
      for (var index = 0; index < value.length; index += 1) {
        var raw = value[index];
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
          if (settings.strict) throw new Error('第 ' + (index + 1) + ' 个形状格式无效');
          continue;
        }
        var shape = normalizeShape(raw, index, used, settings);
        if (shape !== null) {
          used.add(shape.id);
          result.push(shape);
        }
      }
      return result;
    }

    function normalizeShape(raw, index, used, options) {
      var type = typeof raw.type === 'string' ? raw.type : '';
      if (['circle', 'ellipse', 'rect', 'line', 'path', 'text'].indexOf(type) === -1) {
        if (options.strict) throw new Error('第 ' + (index + 1) + ' 个形状的 type 无效');
        return null;
      }
      var id = typeof raw.id === 'string' ? raw.id.trim() : '';
      if (id === '') {
        if (!options.autoId) {
          if (options.strict) throw new Error('第 ' + (index + 1) + ' 个形状缺少 id');
          return null;
        }
        do {
          state.shapeSerial += 1;
          id = 'ai-' + state.shapeSerial;
        } while (used.has(id));
      }
      if (id.length > 80) id = id.slice(0, 80);
      if (used.has(id)) {
        if (options.strict) throw new Error('形状 id 重复：' + id);
        if (!options.autoId) return null;
        do {
          state.shapeSerial += 1;
          id = 'ai-' + state.shapeSerial;
        } while (used.has(id));
      }

      var shape = { id: id, type: type };
      var fill = cleanPaint(raw.fill);
      var stroke = cleanPaint(raw.stroke);
      var strokeWidth = finiteNumber(raw.strokeWidth);
      var opacity = finiteNumber(raw.opacity);
      if (typeof raw.transform === 'string' && raw.transform.trim() !== '' && raw.transform.length <= 220) {
        shape.transform = raw.transform.trim();
      }
      if (opacity !== null) shape.opacity = clamp(opacity, 0, 1);
      if (strokeWidth !== null && strokeWidth > 0) shape.strokeWidth = Math.min(strokeWidth, 80);

      function invalid(message) {
        if (options.strict) throw new Error(message);
        return null;
      }

      if (type === 'circle') {
        var r = finiteNumber(raw.r);
        if (r === null || r <= 0) return invalid('圆形 ' + id + ' 的 r 无效');
        shape.cx = finiteNumber(raw.cx) === null ? 0 : finiteNumber(raw.cx);
        shape.cy = finiteNumber(raw.cy) === null ? 0 : finiteNumber(raw.cy);
        shape.r = r;
        shape.fill = fill !== null ? fill : (stroke !== null ? 'none' : '#1f2933');
        shape.stroke = stroke !== null ? stroke : 'none';
      } else if (type === 'ellipse') {
        var rx = finiteNumber(raw.rx);
        var ry = finiteNumber(raw.ry);
        if (rx === null || ry === null || rx <= 0 || ry <= 0) return invalid('椭圆 ' + id + ' 的半径无效');
        shape.cx = finiteNumber(raw.cx) === null ? 0 : finiteNumber(raw.cx);
        shape.cy = finiteNumber(raw.cy) === null ? 0 : finiteNumber(raw.cy);
        shape.rx = rx;
        shape.ry = ry;
        shape.fill = fill !== null ? fill : (stroke !== null ? 'none' : '#1f2933');
        shape.stroke = stroke !== null ? stroke : 'none';
      } else if (type === 'rect') {
        var width = finiteNumber(raw.width);
        var height = finiteNumber(raw.height);
        if (width === null || height === null || width <= 0 || height <= 0) return invalid('矩形 ' + id + ' 的宽高无效');
        shape.x = finiteNumber(raw.x) === null ? 0 : finiteNumber(raw.x);
        shape.y = finiteNumber(raw.y) === null ? 0 : finiteNumber(raw.y);
        shape.width = width;
        shape.height = height;
        var radius = finiteNumber(raw.rx);
        if (radius !== null && radius > 0) shape.rx = radius;
        shape.fill = fill !== null ? fill : (stroke !== null ? 'none' : '#1f2933');
        shape.stroke = stroke !== null ? stroke : 'none';
      } else if (type === 'line') {
        shape.x1 = finiteNumber(raw.x1) === null ? 0 : finiteNumber(raw.x1);
        shape.y1 = finiteNumber(raw.y1) === null ? 0 : finiteNumber(raw.y1);
        shape.x2 = finiteNumber(raw.x2) === null ? 0 : finiteNumber(raw.x2);
        shape.y2 = finiteNumber(raw.y2) === null ? 0 : finiteNumber(raw.y2);
        shape.fill = 'none';
        shape.stroke = stroke !== null ? stroke : '#1f2933';
        if (shape.strokeWidth === undefined) shape.strokeWidth = 2;
      } else if (type === 'path') {
        if (typeof raw.d !== 'string' || raw.d.trim() === '') return invalid('路径 ' + id + ' 的 d 无效');
        shape.d = raw.d;
        shape.fill = fill !== null ? fill : (stroke !== null ? 'none' : '#1f2933');
        shape.stroke = stroke !== null ? stroke : 'none';
        if (stroke !== null && shape.strokeWidth === undefined) shape.strokeWidth = 2;
      } else if (type === 'text') {
        var label = typeof raw.text === 'string' ? raw.text.trim() : '';
        if (label === '') return invalid('文字 ' + id + ' 的 text 为空');
        shape.x = finiteNumber(raw.x) === null ? 0 : finiteNumber(raw.x);
        shape.y = finiteNumber(raw.y) === null ? 0 : finiteNumber(raw.y);
        shape.text = label.slice(0, 200);
        var fontSize = finiteNumber(raw.fontSize);
        shape.fontSize = fontSize !== null && fontSize > 0 ? Math.min(fontSize, 160) : 24;
        if (typeof raw.fontWeight === 'string' && raw.fontWeight.length <= 20) shape.fontWeight = raw.fontWeight;
        if (typeof raw.fontFamily === 'string' && raw.fontFamily.trim() !== '' && raw.fontFamily.length <= 80) shape.fontFamily = raw.fontFamily.trim();
        if (raw.textAnchor === 'start' || raw.textAnchor === 'middle' || raw.textAnchor === 'end') shape.textAnchor = raw.textAnchor;
        shape.fill = fill !== null ? fill : '#1f2933';
        shape.stroke = stroke !== null ? stroke : 'none';
      }
      return shape;
    }

    function shapeElement(shape) {
      var element = document.createElementNS(SVG_NS, shape.type);
      element.setAttribute('data-shape-id', shape.id);
      element.setAttribute('class', 'ai-shape');

      if (shape.type === 'circle') {
        element.setAttribute('cx', String(shape.cx));
        element.setAttribute('cy', String(shape.cy));
        element.setAttribute('r', String(shape.r));
      } else if (shape.type === 'ellipse') {
        element.setAttribute('cx', String(shape.cx));
        element.setAttribute('cy', String(shape.cy));
        element.setAttribute('rx', String(shape.rx));
        element.setAttribute('ry', String(shape.ry));
      } else if (shape.type === 'rect') {
        element.setAttribute('x', String(shape.x));
        element.setAttribute('y', String(shape.y));
        element.setAttribute('width', String(shape.width));
        element.setAttribute('height', String(shape.height));
        if (shape.rx !== undefined) element.setAttribute('rx', String(shape.rx));
      } else if (shape.type === 'line') {
        element.setAttribute('x1', String(shape.x1));
        element.setAttribute('y1', String(shape.y1));
        element.setAttribute('x2', String(shape.x2));
        element.setAttribute('y2', String(shape.y2));
        element.setAttribute('stroke-linecap', 'round');
      } else if (shape.type === 'path') {
        element.setAttribute('d', shape.d);
        element.setAttribute('stroke-linecap', 'round');
        element.setAttribute('stroke-linejoin', 'round');
      } else if (shape.type === 'text') {
        element.setAttribute('x', String(shape.x));
        element.setAttribute('y', String(shape.y));
        element.setAttribute('font-size', String(shape.fontSize));
        if (shape.fontWeight !== undefined) element.setAttribute('font-weight', shape.fontWeight);
        if (shape.fontFamily !== undefined) element.setAttribute('font-family', shape.fontFamily);
        if (shape.textAnchor !== undefined) element.setAttribute('text-anchor', shape.textAnchor);
        element.textContent = shape.text;
      }

      if (shape.fill !== undefined) element.setAttribute('fill', shape.fill);
      if (shape.stroke !== undefined) element.setAttribute('stroke', shape.stroke);
      if (shape.strokeWidth !== undefined) element.setAttribute('stroke-width', String(shape.strokeWidth));
      if (shape.opacity !== undefined) element.setAttribute('opacity', String(shape.opacity));
      if (shape.transform !== undefined) element.setAttribute('transform', shape.transform);
      return element;
    }

    function formatWorkDate(value) {
      if (!value) return '';
      var date = new Date(value);
      if (isNaN(date.getTime())) return String(value);
      return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      });
    }

    function normalizeWorks(value) {
      if (!Array.isArray(value)) return [];
      var result = [];
      value.forEach(function (raw, index) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
        var artwork;
        try {
          artwork = normalizeShapes(raw.artwork, { strict: false, autoId: true });
        } catch (error) {
          return;
        }
        var workId = typeof raw.workId === 'string' && raw.workId.trim() !== ''
          ? raw.workId.trim().slice(0, 80)
          : 'work-' + (index + 1);
        var title = typeof raw.title === 'string' && raw.title.trim() !== ''
          ? raw.title.trim().slice(0, 120)
          : '未命名画作';
        var createdAt = typeof raw.createdAt === 'string' ? raw.createdAt : '';
        result.push({ workId: workId, title: title, createdAt: createdAt, artwork: artwork });
      });
      return result;
    }

    function buildArtworkSvgElement(shapes) {
      var svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('xmlns', SVG_NS);
      svg.setAttribute('viewBox', '0 0 ' + VIEW_W + ' ' + VIEW_H);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
      var defs = boardSvg.querySelector('defs');
      if (defs) svg.appendChild(defs.cloneNode(true));
      var background = document.createElementNS(SVG_NS, 'rect');
      background.setAttribute('x', '0');
      background.setAttribute('y', '0');
      background.setAttribute('width', String(VIEW_W));
      background.setAttribute('height', String(VIEW_H));
      background.setAttribute('fill', '#fffdf8');
      svg.appendChild(background);
      var group = document.createElementNS(SVG_NS, 'g');
      shapes.forEach(function (shape) {
        group.appendChild(shapeElement(shape));
      });
      svg.appendChild(group);
      return svg;
    }

    function renderArtworkPreview(container, shapes, label) {
      container.textContent = '';
      if (!shapes || shapes.length === 0) {
        container.setAttribute('aria-label', label + '（空白）');
        return;
      }
      var svg = buildArtworkSvgElement(shapes);
      svg.setAttribute('aria-label', label);
      container.appendChild(svg);
    }

    function renderHome() {
      renderArtworkPreview(currentPreview, state.artwork, '当前画布预览');
      currentMeta.textContent = state.artwork.length === 0
        ? '空白画布'
        : state.artwork.length + ' 个形状';

      worksGrid.textContent = '';
      state.works.forEach(function (work) {
        var card = document.createElement('article');
        card.className = 'work-card';
        var preview = document.createElement('div');
        preview.className = 'art-preview work-preview';
        preview.setAttribute('role', 'img');
        preview.setAttribute('aria-label', work.title + ' 的画作预览');
        renderArtworkPreview(preview, work.artwork, work.title + ' 的画作预览');
        card.appendChild(preview);

        var title = document.createElement('p');
        title.className = 'work-title';
        title.textContent = work.title;
        title.title = work.title;
        card.appendChild(title);

        var date = document.createElement('p');
        date.className = 'work-date';
        date.textContent = formatWorkDate(work.createdAt);
        card.appendChild(date);
        worksGrid.appendChild(card);
      });
      worksCount.textContent = state.works.length === 0 ? '' : state.works.length + ' 幅';
      worksEmpty.hidden = state.works.length > 0;

      if (state.flash && typeof state.flash === 'object' && typeof state.flash.text === 'string' && state.flash.text.trim() !== '') {
        flashMessage.textContent = state.flash.text.trim().slice(0, 240);
        flashMessage.className = 'home-flash' + (state.flash.kind === 'error' ? ' error' : '');
        flashMessage.hidden = false;
      } else {
        flashMessage.hidden = true;
      }
    }

    function showHome() {
      if (state.drawing) cancelDrawing();
      state.screen = 'home';
      homeView.hidden = false;
      canvasView.hidden = true;
      renderHome();
    }

    function showCanvas() {
      state.screen = 'canvas';
      homeView.hidden = true;
      canvasView.hidden = false;
      renderArtwork(null);
      updateMeta();
      applyView();
    }

    function updateHomeAfterBoardChange() {
      if (state.screen === 'home') renderHome();
    }

    function makeWorkTitle() {
      var now = new Date();
      function pad(value) { return String(value).padStart(2, '0'); }
      return '画作 ' + now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()) +
        ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
    }

    function makeWorkId() {
      return 'work-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    }

    function utf8Base64(text) {
      var bytes = new TextEncoder().encode(text);
      var binary = '';
      for (var index = 0; index < bytes.length; index += 0x8000) {
        binary += String.fromCharCode.apply(null, bytes.subarray(index, index + 0x8000));
      }
      return btoa(binary);
    }

    function emitArtworkNew() {
      var bridge = window.gpp || window.viewworker;
      if (!bridge || typeof bridge.emit !== 'function') return;
      bridge.emit('artwork-new', { artworkCount: 0, canvas: { width: VIEW_W, height: VIEW_H } });
    }

    function startNewCanvas() {
      if (state.drawing) cancelDrawing();
      state.artwork = [];
      state.annotations = [];
      annotationLayer.textContent = '';
      state.view.scale = 1;
      state.view.tx = 0;
      state.view.ty = 0;
      applyView();
      setStatus('画布为空，等待 AI 绘制');
      renderArtwork(null);
      updateMeta();
      setTool('mark');
      showCanvas();
      emitArtworkNew();
    }

    function saveWorkImage() {
      if (state.saving) return { message: '保存请求正在处理中', state: boardSummary() };
      if (state.artwork.length === 0) {
        setStatus('画布为空，暂无可保存的图片');
        return { message: '画布为空，暂无可保存的图片', state: boardSummary() };
      }
      var bridge = window.gpp || window.viewworker;
      if (!bridge || typeof bridge.emit !== 'function') {
        setStatus('当前环境无法发送保存请求');
        return { message: '当前环境无法发送保存请求', state: boardSummary() };
      }
      var workId = makeWorkId();
      var title = makeWorkTitle();
      var createdAt = new Date().toISOString();
      var serializer = new XMLSerializer();
      var imageSvg = '<?xml version="1.0" encoding="UTF-8"?>\n' +
        serializer.serializeToString(buildArtworkSvgElement(state.artwork));
      var payload = {
        workId: workId,
        title: title,
        createdAt: createdAt,
        artwork: state.artwork,
        imageSvg: imageSvg
      };
      var encoded = utf8Base64(JSON.stringify(payload));
      var chunkSize = 1700;
      var chunksPerEvent = 3;
      var total = Math.ceil(encoded.length / chunkSize);
      state.saving = true;
      saveImageButton.disabled = true;
      setStatus('正在保存图片…');
      for (var start = 0; start < total; start += chunksPerEvent) {
        var chunks = [];
        for (var offset = 0; offset < chunksPerEvent && start + offset < total; offset += 1) {
          var chunkIndex = start + offset;
          chunks.push(encoded.slice(chunkIndex * chunkSize, (chunkIndex + 1) * chunkSize));
        }
        bridge.emit('artwork-save-chunk', {
          saveId: workId,
          title: title,
          createdAt: createdAt,
          total: total,
          start: start,
          chunks: chunks
        });
      }
      bridge.emit('artwork-save-complete', {
        saveId: workId,
        title: title,
        createdAt: createdAt,
        total: total
      });
      window.setTimeout(function () {
        if (!state.saving) return;
        state.saving = false;
        saveImageButton.disabled = false;
        setStatus('保存请求已发送，等待 AI 保存图片');
      }, 8000);
      return { message: '已发送保存图片请求', state: boardSummary(), saveId: workId, title: title };
    }

    function renderArtwork(animateIds) {
      artworkLayer.textContent = '';
      state.artwork.forEach(function (shape) {
        var element = shapeElement(shape);
        if (animateIds && animateIds.has(shape.id)) element.classList.add('ai-shape-new');
        artworkLayer.appendChild(element);
      });
      updateMeta();
    }

    function updateMeta() {
      shapeCountEl.textContent = state.artwork.length === 0
        ? '等待 AI 绘制'
        : state.artwork.length + ' 个形状';
      clearMarksButton.textContent = state.annotations.length > 0
        ? '清除标记 (' + state.annotations.length + ')'
        : '清除标记';
    }

    function setStatus(text) {
      state.status = String(text).slice(0, 160);
      statusEl.textContent = state.status;
    }

    function clearAnnotations() {
      state.annotations = [];
      state.drawing = null;
      annotationLayer.textContent = '';
      updateMeta();
    }

    function annotationPath(points) {
      if (!points || points.length === 0) return '';
      var round = function (value) { return Math.round(value * 10) / 10; };
      var text = 'M ' + round(points[0].x) + ' ' + round(points[0].y);
      if (points.length === 1) {
        text += ' L ' + round(points[0].x + 0.1) + ' ' + round(points[0].y);
        return text;
      }
      for (var index = 1; index < points.length; index += 1) {
        text += ' L ' + round(points[index].x) + ' ' + round(points[index].y);
      }
      return text;
    }

    function createAnnotationGroup(points, id) {
      var group = document.createElementNS(SVG_NS, 'g');
      group.setAttribute('data-annotation-id', id);
      var halo = document.createElementNS(SVG_NS, 'path');
      halo.setAttribute('fill', 'none');
      halo.setAttribute('stroke', 'rgba(255, 255, 255, 0.68)');
      halo.setAttribute('stroke-width', '19');
      halo.setAttribute('stroke-linecap', 'round');
      halo.setAttribute('stroke-linejoin', 'round');
      var core = document.createElementNS(SVG_NS, 'path');
      core.setAttribute('fill', 'none');
      core.setAttribute('stroke', MARKER_COLOR);
      core.setAttribute('stroke-width', '9');
      core.setAttribute('stroke-linecap', 'round');
      core.setAttribute('stroke-linejoin', 'round');
      core.setAttribute('opacity', '0.82');
      group.appendChild(halo);
      group.appendChild(core);
      updateAnnotationGroup(group, points);
      return group;
    }

    function updateAnnotationGroup(group, points) {
      var d = annotationPath(points);
      var children = group.children;
      if (children.length >= 2) {
        children[0].setAttribute('d', d);
        children[1].setAttribute('d', d);
      }
    }

    function canvasPoint(event) {
      var matrix = worldLayer.getScreenCTM && worldLayer.getScreenCTM();
      if (matrix && boardSvg.createSVGPoint) {
        var source = boardSvg.createSVGPoint();
        source.x = Number(event.clientX);
        source.y = Number(event.clientY);
        var local = source.matrixTransform(matrix.inverse());
        return { x: clamp(local.x, 0, VIEW_W), y: clamp(local.y, 0, VIEW_H) };
      }
      var rect = boardSvg.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return null;
      var viewX = ((Number(event.clientX) - rect.left) / rect.width) * VIEW_W;
      var viewY = ((Number(event.clientY) - rect.top) / rect.height) * VIEW_H;
      return {
        x: clamp((viewX - state.view.tx) / state.view.scale, 0, VIEW_W),
        y: clamp((viewY - state.view.ty) / state.view.scale, 0, VIEW_H)
      };
    }

    function screenToView(clientX, clientY) {
      if (!boardSvg.getScreenCTM || !boardSvg.createSVGPoint) return null;
      var matrix = boardSvg.getScreenCTM();
      if (!matrix) return null;
      var point = boardSvg.createSVGPoint();
      point.x = Number(clientX);
      point.y = Number(clientY);
      var local = point.matrixTransform(matrix.inverse());
      return { x: local.x, y: local.y };
    }

    function applyView() {
      worldLayer.setAttribute(
        'transform',
        'translate(' + state.view.tx + ' ' + state.view.ty + ') scale(' + state.view.scale + ')'
      );
      var percent = Math.round(state.view.scale * 100);
      viewBadge.textContent = percent + '%';
      viewBadge.setAttribute('aria-label', '当前缩放 ' + percent + '%，点击重置视图');
    }

    function setView(scale, tx, ty) {
      state.view.scale = clamp(scale, MIN_SCALE, MAX_SCALE);
      state.view.tx = tx;
      state.view.ty = ty;
      applyView();
    }

    function zoomAt(clientX, clientY, factor) {
      var view = screenToView(clientX, clientY);
      if (!view) return false;
      var nextScale = clamp(state.view.scale * factor, MIN_SCALE, MAX_SCALE);
      if (Math.abs(nextScale - state.view.scale) < 0.0001) return false;
      var worldX = (view.x - state.view.tx) / state.view.scale;
      var worldY = (view.y - state.view.ty) / state.view.scale;
      state.view.scale = nextScale;
      state.view.tx = view.x - worldX * nextScale;
      state.view.ty = view.y - worldY * nextScale;
      applyView();
      return true;
    }

    function emitView(reason) {
      var bridge = window.gpp || window.viewworker;
      if (!bridge || typeof bridge.emit !== 'function') return;
      bridge.emit('board-view', {
        scale: Math.round(state.view.scale * 1000) / 1000,
        tx: Math.round(state.view.tx * 10) / 10,
        ty: Math.round(state.view.ty * 10) / 10,
        tool: state.tool,
        reason: reason,
        canvas: { width: VIEW_W, height: VIEW_H }
      });
    }

    function scheduleViewEmit(reason) {
      if (viewEmitTimer) window.clearTimeout(viewEmitTimer);
      viewEmitTimer = window.setTimeout(function () {
        viewEmitTimer = 0;
        emitView(reason);
      }, 280);
    }

    function resetView() {
      state.view.scale = 1;
      state.view.tx = 0;
      state.view.ty = 0;
      applyView();
      emitView('reset');
    }

    function cancelDrawing() {
      var drawing = state.drawing;
      if (!drawing) return;
      state.drawing = null;
      drawing.group.remove();
      try { boardSvg.releasePointerCapture(drawing.pointerId); } catch (error) {}
      updateMeta();
    }

    function setTool(tool) {
      if (tool !== 'mark' && tool !== 'move') return;
      state.tool = tool;
      markToolButton.setAttribute('aria-pressed', String(tool === 'mark'));
      moveToolButton.setAttribute('aria-pressed', String(tool === 'move'));
      toolHint.textContent = tool === 'mark'
        ? '标记笔 · 圈出需要修改的区域'
        : '移动画布 · 拖动平移，滚轮或双指缩放';
      boardSvg.setAttribute('data-tool', tool);
      boardSvg.classList.remove('panning');
    }

    function sampleAnnotationPath(points, limit) {
      if (points.length <= limit) return points.map(function (point) {
        return { x: Math.round(point.x * 10) / 10, y: Math.round(point.y * 10) / 10 };
      });
      var sampled = [];
      var step = (points.length - 1) / (limit - 1);
      for (var index = 0; index < limit; index += 1) {
        var point = points[Math.min(points.length - 1, Math.round(index * step))];
        sampled.push({ x: Math.round(point.x * 10) / 10, y: Math.round(point.y * 10) / 10 });
      }
      return sampled;
    }

    function annotationBounds(points) {
      var minX = VIEW_W;
      var minY = VIEW_H;
      var maxX = 0;
      var maxY = 0;
      points.forEach(function (point) {
        if (point.x < minX) minX = point.x;
        if (point.y < minY) minY = point.y;
        if (point.x > maxX) maxX = point.x;
        if (point.y > maxY) maxY = point.y;
      });
      return {
        x: Math.round(minX * 10) / 10,
        y: Math.round(minY * 10) / 10,
        width: Math.round((maxX - minX) * 10) / 10,
        height: Math.round((maxY - minY) * 10) / 10
      };
    }

    function emitAnnotation(annotation) {
      var bridge = window.gpp || window.viewworker;
      if (!bridge || typeof bridge.emit !== 'function') return;
      bridge.emit('board-annotate', {
        annotationId: annotation.id,
        points: annotation.points.length,
        path: sampleAnnotationPath(annotation.points, 80),
        bounds: annotationBounds(annotation.points),
        annotationCount: state.annotations.length,
        canvas: { width: VIEW_W, height: VIEW_H }
      });
    }

    function finishDrawing(event, cancelled) {
      var drawing = state.drawing;
      if (!drawing || event.pointerId !== drawing.pointerId) return;
      state.drawing = null;
      try { boardSvg.releasePointerCapture(event.pointerId); } catch (error) {}
      if (cancelled) {
        drawing.group.remove();
        updateMeta();
        return;
      }
      state.annotations.push({ id: drawing.id, points: drawing.points.slice() });
      if (state.annotations.length > MAX_ANNOTATIONS) {
        state.annotations.shift();
        if (annotationLayer.firstElementChild) annotationLayer.firstElementChild.remove();
      }
      setStatus('已标记区域，等待 AI 处理');
      updateMeta();
      emitAnnotation(state.annotations[state.annotations.length - 1]);
    }

    function startMarking(event) {
      if (state.drawing) return;
      var point = canvasPoint(event);
      if (point === null) return;
      event.preventDefault();
      state.markSerial += 1;
      var id = 'mark-' + state.markSerial;
      var group = createAnnotationGroup([point], id);
      annotationLayer.appendChild(group);
      state.drawing = {
        id: id,
        pointerId: event.pointerId,
        points: [point],
        group: group
      };
      try { boardSvg.setPointerCapture(event.pointerId); } catch (error) {}
      updateMeta();
    }

    function moveMarking(event) {
      var drawing = state.drawing;
      if (!drawing || event.pointerId !== drawing.pointerId) return;
      var point = canvasPoint(event);
      if (point === null) return;
      var last = drawing.points[drawing.points.length - 1];
      if (Math.abs(point.x - last.x) + Math.abs(point.y - last.y) < 1.5) return;
      drawing.points.push(point);
      updateAnnotationGroup(drawing.group, drawing.points);
    }

    function startPan(event) {
      var view = screenToView(event.clientX, event.clientY);
      if (!view) return false;
      panState = {
        pointerId: event.pointerId,
        kind: event.pointerType === 'touch' ? 'touch' : 'mouse',
        startViewX: view.x,
        startViewY: view.y,
        startTx: state.view.tx,
        startTy: state.view.ty,
        moved: false
      };
      boardSvg.classList.add('panning');
      try { boardSvg.setPointerCapture(event.pointerId); } catch (error) {}
      return true;
    }

    function updatePan(event) {
      if (!panState || panState.pointerId !== event.pointerId) return;
      var view = screenToView(event.clientX, event.clientY);
      if (!view) return;
      var dx = view.x - panState.startViewX;
      var dy = view.y - panState.startViewY;
      if (Math.abs(dx) + Math.abs(dy) > 0.01) panState.moved = true;
      setView(state.view.scale, panState.startTx + dx, panState.startTy + dy);
    }

    function finishPan(event) {
      if (!panState || panState.pointerId !== event.pointerId) return false;
      var moved = panState.moved;
      var kind = panState.kind;
      panState = null;
      boardSvg.classList.remove('panning');
      try { boardSvg.releasePointerCapture(event.pointerId); } catch (error) {}
      if (moved) emitView(kind === 'touch' ? 'pan' : 'drag');
      return true;
    }

    function startPinch() {
      var list = [];
      touches.forEach(function (entry) { list.push(entry); });
      if (list.length < 2) return;
      var a = screenToView(list[0].clientX, list[0].clientY);
      var b = screenToView(list[1].clientX, list[1].clientY);
      if (!a || !b) return;
      var midX = (a.x + b.x) / 2;
      var midY = (a.y + b.y) / 2;
      var distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (distance < 1) return;
      pinchState = {
        startDistance: distance,
        startScale: state.view.scale,
        worldMidX: (midX - state.view.tx) / state.view.scale,
        worldMidY: (midY - state.view.ty) / state.view.scale,
        moved: false
      };
      panState = null;
      boardSvg.classList.remove('panning');
      list.slice(0, 2).forEach(function (entry) {
        try { boardSvg.setPointerCapture(entry.pointerId); } catch (error) {}
      });
    }

    function updatePinch() {
      if (!pinchState) return;
      var list = [];
      touches.forEach(function (entry) { list.push(entry); });
      if (list.length < 2) return;
      var a = screenToView(list[0].clientX, list[0].clientY);
      var b = screenToView(list[1].clientX, list[1].clientY);
      if (!a || !b) return;
      var midX = (a.x + b.x) / 2;
      var midY = (a.y + b.y) / 2;
      var distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (distance < 1) return;
      var nextScale = clamp(
        pinchState.startScale * (distance / pinchState.startDistance),
        MIN_SCALE,
        MAX_SCALE
      );
      setView(
        nextScale,
        midX - pinchState.worldMidX * nextScale,
        midY - pinchState.worldMidY * nextScale
      );
      pinchState.moved = true;
    }

    function finishPinch(cancelled) {
      if (!pinchState) return;
      var moved = pinchState.moved;
      pinchState = null;
      boardSvg.classList.remove('panning');
      if (moved && !cancelled) emitView('pinch');
      suppressTouchMark = touches.size > 0;
    }

    boardSvg.addEventListener('pointerdown', function (event) {
      var isTouch = event.pointerType === 'touch';

      if (isTouch) {
        touches.set(event.pointerId, {
          pointerId: event.pointerId,
          clientX: Number(event.clientX),
          clientY: Number(event.clientY)
        });
        try { boardSvg.setPointerCapture(event.pointerId); } catch (error) {}

        if (touches.size >= 2) {
          cancelDrawing();
          panState = null;
          boardSvg.classList.remove('panning');
          startPinch();
          event.preventDefault();
          return;
        }

        if (suppressTouchMark) return;
        if (state.tool === 'move') {
          if (startPan(event)) event.preventDefault();
        } else {
          startMarking(event);
        }
        return;
      }

      if (event.pointerType === 'mouse' && (event.button === 1 || event.button === 2)) {
        if (startPan(event)) event.preventDefault();
        return;
      }
      if (event.button !== 0) return;
      if (state.tool === 'move') {
        if (startPan(event)) event.preventDefault();
      } else {
        startMarking(event);
      }
    });

    boardSvg.addEventListener('pointermove', function (event) {
      if (event.pointerType === 'touch') {
        if (touches.has(event.pointerId)) {
          var entry = touches.get(event.pointerId);
          entry.clientX = Number(event.clientX);
          entry.clientY = Number(event.clientY);
        }
        if (pinchState) {
          updatePinch();
          event.preventDefault();
          return;
        }
        if (panState && panState.kind === 'touch' && panState.pointerId === event.pointerId) {
          updatePan(event);
          event.preventDefault();
          return;
        }
        moveMarking(event);
        return;
      }
      if (panState && panState.pointerId === event.pointerId) {
        updatePan(event);
        return;
      }
      moveMarking(event);
    });

    function endPointer(event, cancelled) {
      if (event.pointerType === 'touch') {
        touches.delete(event.pointerId);
        if (pinchState && touches.size < 2) finishPinch(cancelled);
        if (panState && panState.kind === 'touch' && panState.pointerId === event.pointerId) finishPan(event);
        if (state.drawing && state.drawing.pointerId === event.pointerId) finishDrawing(event, cancelled);
        if (touches.size === 0) {
          suppressTouchMark = false;
          if (pinchState) finishPinch(cancelled);
        }
        return;
      }
      if (panState && panState.pointerId === event.pointerId) {
        finishPan(event);
        return;
      }
      if (state.drawing && state.drawing.pointerId === event.pointerId) {
        finishDrawing(event, cancelled);
      }
    }

    boardSvg.addEventListener('pointerup', function (event) {
      endPointer(event, false);
    });

    boardSvg.addEventListener('pointercancel', function (event) {
      endPointer(event, true);
    });

    boardSvg.addEventListener('wheel', function (event) {
      event.preventDefault();
      var delta = Number(event.deltaY);
      if (event.deltaMode === 1) delta *= 16;
      else if (event.deltaMode === 2) delta *= 240;
      if (!delta) delta = event.deltaX;
      if (!delta) return;
      var factor = Math.exp(-delta * 0.0015);
      if (zoomAt(event.clientX, event.clientY, factor)) {
        scheduleViewEmit('wheel');
      }
    }, { passive: false });

    boardSvg.addEventListener('contextmenu', function (event) {
      event.preventDefault();
    });

    clearMarksButton.addEventListener('click', function () {
      if (state.annotations.length === 0 && state.drawing === null) {
        setStatus('没有可清除的标记');
        return;
      }
      clearAnnotations();
      setStatus('标记已清除');
    });

    markToolButton.addEventListener('click', function () {
      if (state.drawing) cancelDrawing();
      setTool('mark');
    });

    moveToolButton.addEventListener('click', function () {
      if (state.drawing) cancelDrawing();
      setTool('move');
    });

    viewBadge.addEventListener('click', function () {
      resetView();
    });

    newCanvasButton.addEventListener('click', function () {
      if (state.artwork.length === 0) {
        startNewCanvas();
        return;
      }
      newCanvasModal.hidden = false;
      newCanvasConfirm.focus();
    });

    newCanvasCancel.addEventListener('click', function () {
      newCanvasModal.hidden = true;
      newCanvasButton.focus();
    });

    newCanvasConfirm.addEventListener('click', function () {
      newCanvasModal.hidden = true;
      startNewCanvas();
    });

    continueButton.addEventListener('click', function () {
      showCanvas();
    });

    homeButton.addEventListener('click', function () {
      showHome();
    });

    saveImageButton.addEventListener('click', function () {
      saveWorkImage();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !newCanvasModal.hidden) {
        newCanvasModal.hidden = true;
        newCanvasButton.focus();
      }
    });

    function boardSummary() {
      return {
        screen: state.screen,
        artworkCount: state.artwork.length,
        annotationCount: state.annotations.length,
        worksCount: state.works.length,
        saving: state.saving,
        status: state.status
      };
    }

    function runAgentCommand(command) {
      if (!command || typeof command !== 'object') throw new Error('无效的命令');
      var type = typeof command.type === 'string' ? command.type : '';
      var shapes;
      var ids;
      var before;
      var added;
      var removed;

      if (type === 'replace-artwork') {
        shapes = normalizeShapes(command.shapes, { strict: true, autoId: false });
        state.artwork = shapes;
        if (command.clearAnnotations !== false) clearAnnotations();
        renderArtwork(new Set(shapes.map(function (shape) { return shape.id; })));
        setStatus('AI 已更新画面');
        updateMeta();
        updateHomeAfterBoardChange();
        return { message: '已替换画作，共 ' + shapes.length + ' 个形状', state: boardSummary() };
      }

      if (type === 'add-shapes') {
        var reserved = new Set();
        state.artwork.forEach(function (shape) { reserved.add(shape.id); });
        added = normalizeShapes(command.shapes, { strict: true, autoId: false, reserved: reserved });
        state.artwork = state.artwork.concat(added);
        if (command.clearAnnotations !== false) clearAnnotations();
        renderArtwork(new Set(added.map(function (shape) { return shape.id; })));
        setStatus('AI 已添加画面元素');
        updateMeta();
        updateHomeAfterBoardChange();
        return { message: '已添加 ' + added.length + ' 个形状', state: boardSummary() };
      }

      if (type === 'remove-shapes') {
        if (!Array.isArray(command.ids) || command.ids.some(function (id) { return typeof id !== 'string' || id.trim() === ''; })) {
          throw new Error('remove-shapes 需要 ids 字符串数组');
        }
        ids = new Set(command.ids.map(function (id) { return id.trim(); }));
        before = state.artwork.length;
        state.artwork = state.artwork.filter(function (shape) { return !ids.has(shape.id); });
        removed = before - state.artwork.length;
        if (command.clearAnnotations !== false) clearAnnotations();
        renderArtwork(new Set());
        setStatus('AI 已移除画面元素');
        updateMeta();
        updateHomeAfterBoardChange();
        return { message: '已移除 ' + removed + ' 个形状', state: boardSummary() };
      }

      if (type === 'clear-artwork') {
        state.artwork = [];
        if (command.clearAnnotations !== false) clearAnnotations();
        renderArtwork(new Set());
        setStatus('画布已清空');
        updateMeta();
        updateHomeAfterBoardChange();
        return { message: '已清空 AI 画作', state: boardSummary() };
      }

      if (type === 'clear-annotations') {
        clearAnnotations();
        setStatus('标记已清除');
        return { message: '已清除标记', state: boardSummary() };
      }

      if (type === 'set-status') {
        if (typeof command.text !== 'string' || command.text.trim() === '') {
          throw new Error('set-status 需要 text');
        }
        setStatus(command.text.trim());
        return { message: '已更新状态', state: boardSummary() };
      }

      if (type === 'save-image') {
        return saveWorkImage();
      }

      if (type === 'new-canvas') {
        startNewCanvas();
        return { message: '已新建空白画布', state: boardSummary() };
      }

      if (type === 'show-home') {
        showHome();
        return { message: '已返回画板首页', state: boardSummary() };
      }

      throw new Error('不支持的命令类型：' + type);
    }

    var initialArtwork;
    var initialStatus;
    if (INJECTED_ARTWORK === null || INJECTED_ARTWORK === undefined) {
      initialArtwork = normalizeShapes(DEFAULT_ARTWORK, { strict: false, autoId: true });
      initialStatus = 'AI 画作已就绪';
    } else {
      try {
        initialArtwork = normalizeShapes(INJECTED_ARTWORK, { strict: true, autoId: true });
        initialStatus = initialArtwork.length === 0 ? '画布为空，等待 AI 绘制' : '已载入保存的画作';
      } catch (error) {
        initialArtwork = normalizeShapes(DEFAULT_ARTWORK, { strict: false, autoId: true });
        initialStatus = '无法读取已保存的画作，已载入默认画面';
      }
    }
    state.artwork = initialArtwork;
    state.works = normalizeWorks(INJECTED_WORKS);
    state.flash = INJECTED_FLASH && typeof INJECTED_FLASH === 'object' ? INJECTED_FLASH : null;
    setStatus(initialStatus);
    renderArtwork(null);
    updateMeta();
    setTool('mark');
    applyView();
    showHome();

    if (window.gpp && typeof window.gpp.onCommand === 'function') {
      window.gpp.onCommand(runAgentCommand);
    }
  })();
</script>
</body>
</html>
```
<!-- gpp-runtime-html:end -->
