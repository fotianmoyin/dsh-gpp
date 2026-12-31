---
gpp-app: true
app-id: drawing-app
app-name: "AI 画板"
app-title: "AI 画板"
app-version: "3.3"
app-icon: "🎨"
app-color: "#e26d3c"
app-summary: "AI 负责绘制画面，支持保存图片和画作首页"
app-order: 20
---
# AI 画板

> 应用 ID：drawing-app
> 文档版本：3.3
> 保存时间：2026-12-24
> 更新时间：2026-12-31
> 界面标题：AI 画板
> 页面模板：由 GPP 宿主内置提供（本文档不内嵌 HTML）

## 0. 快速启动

- 使用 `gpp_open_app` 打开本应用（app 传 `AI 画板` 或 `drawing-app`），默认显示 `drawing-app.home`。页面实现在宿主 `runtime/drawing-app.html`，文档不内嵌 HTML；不要读取、重新生成或传送整页 HTML。
- 页面文字契约见第 5.1 节。展示固定页面用 `gpp_show_page`：`page` 传下面两个页面标识之一，`replacements` 传页面数据，已在视图中时传当前 `view_id`。不要用 `gpp_render` 或 `gpp_render_app` 展示固定页面。
- 打开后默认进入画板首页：顶部“我的画作”和“新建画作”，中间“当前画布”预览，下面“已保存的画作”画廊。点击“继续绘制”进入画布，点击“新建画作”创建空白画布，点击画布上的“保存图片”保存当前画作。用户在对话中说“继续绘制”“进入画布”或“开始绘制”时，用 `gpp_command` 发送 `continue-drawing` 原地进入当前画布；不要只回复已经开始绘制。
- 读取 `$DSH_HOME/gpp/app-data/drawing-app/artwork.json` 的 `artwork` 作为当前画布；读取 `works/*.json` 中所有已保存作品作为 `works`。调用 `gpp_open_app` 或 `gpp_show_page` 时通过 `replacements` 传入：
  - `artwork`：当前画布形状数组；
  - `works`：已保存作品数组，每项含 `workId`、`title`、`createdAt`、`artwork`；
  - `flash`：可选的保存结果提示，如 `{ "kind": "success", "text": "图片已保存" }`。
  文件不存在时省略对应数据，页面使用默认画作和空画廊。在 `drawing-app.home` 与 `drawing-app.canvas` 之间切换时传同一个 `view_id` 和当前数据。
- 用户主要通过画布上的“标记笔”圈出需要调整的区域。标记只用于指示 AI，不是最终画作；页面会自动上报 GPP `gesture` 事件并额外发送 `board-annotate` 摘要事件。
- 画布支持鼠标滚轮缩放、双指捏合缩放和拖动平移。只有同时带 `board-annotate` 的 gesture 才是修改标记；`board-view` 或没有 `board-annotate` 的 gesture 只是视图导航，不要因此重绘画作。
- AI 以 `gpp_command` 原地更新画作（`replace-artwork`、`add-shapes`、`remove-shapes`、`clear-artwork`、`clear-annotations`、`set-status`、`save-image`、`new-canvas`、`show-home`、`continue-drawing`），不要为了普通标记重绘整页或重新生成 HTML。页面会原地刷新图形并保留用户当前视图；需要保留缩放、标记等本地状态时也只能用 `gpp_command`，不要用 `gpp_show_page` 重载。
- AI 每次改变 `artwork` 后，把当前完整的 `artwork` 数组写入 `artwork.json`，使切换视图或重新打开后仍能保留画作。用户点击“新建画作”后，页面发送 `artwork-new`，agent 应把当前 `artwork.json` 的 `artwork` 写为空数组。
- 用户点击“保存图片”或 agent 发送 `save-image` 命令时，页面会生成作品数据并发送 `artwork-save-chunk` / `artwork-save-complete` 事件。agent 必须按第 4.7 节收集事件、写入作品 JSON 和 SVG 图片，然后用 `gpp_show_page` 在同一个 `view_id` 上展示 `drawing-app.home` 并传入更新后的 `works`（以及 `flash`）。不要在收到保存事件后只回复“已保存”而忽略文件写入。
- 用户明确要求“保存为新基线”时，才把新画作同步回宿主绘画模板的默认 `DEFAULT_ARTWORK`，并更新本文档第 2 节和版本记录；不要向文档添加 HTML。

## 1. 应用目标

- 提供一个由 AI 主笔的画板：AI 在画布上绘制和修改图形，用户像看 AI 画画一样观察画面变化；画板首页展示当前画布、已保存画作和新建入口，画布支持把作品保存为图片。
- 用户通常只使用标记笔画圈或指示区域来说明“这里要改”，也可以直接用对话告诉 AI 想画什么、改什么。
- 画面必须能通过 GPP 被 agent 读取和更新：用户标记产生可追踪的 gesture/摘要事件，AI 的绘制动作通过结构化命令落地。
- 宿主页面必须是自包含 HTML，并遵守 GPP 的沙箱、事件上报和自动处理约定；AI 通过页面标识展示它。

## 2. 初始画面（默认 AI 画作）

- 默认打开画板首页。首页显示当前画布预览、`新建画作` 按钮和已保存画作画廊；点击 `继续绘制` 后进入画布。用户直接用对话要求继续绘制时，agent 用 `continue-drawing` 命令完成同样的切换。
- 逻辑画布：`900 × 1200` 竖幅；画布元素铺满页面中除顶部控制条和底部操作行以外的可用区域。画布使用 `preserveAspectRatio="xMidYMid slice"`，当可用区域比例与画布不同时自动裁切边缘，不拉伸画作。
- 默认画作是由 AI 生成的竖幅风景画：大面积渐变天空、太阳与光晕、云、飞鸟、远山、近山、前后草地、树、带烟囱的小房子以及阴影；天空顶部有一行红色标语“我爱GPP”。
- 画作的层次顺序为：天空 → 太阳和云 → 飞鸟 → 标语 → 远山和近山 → 草地 → 树和房子及其阴影。
- 默认画作使用以下形状 ID，便于 agent 增删或替换：
  `sky`、`sun-halo`、`sun`、`cloud-a`、`cloud-b`、`birds`、`slogan`、`mountains-far`、`mountains-near`、`hills-mid`、`hills-front`、`tree-shadow`、`tree-trunk`、`tree-crown-back`、`tree-crown-left`、`tree-crown-right`、`house-shadow`、`house-chimney`、`house-body`、`house-roof`、`house-door`、`house-window`。
- 画布初始状态为 `AI 画作已就绪`；如果载入了当前画作，状态为 `已载入保存的画作`；如果当前画布是空数组，状态为 `画布为空，等待 AI 绘制`。
- 页面加载时不得主动发送任何交互事件，也不得自动触发 operator 回合。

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
- 每次平移、缩放结束后，页面发送 `board-view` 应用级事件，包含当前缩放、位移、工具和触发原因（`wheel`、`pinch`、`pan`、`drag`、`reset`）。滚轮缩放使用短延迟合并连续事件，避免每次滚轮刻度都触发 operator。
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
| `continue-drawing` | — | 从画板首页原地进入当前画布，保留当前画作、标记和视图状态。 |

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
- 修改完成后，把当前完整的 `artwork` 写入应用数据文件，并可通过 `set-status` 显示结果。继续绘制、保存图片、新建画布和返回首页等操作由首页/画布按钮或对应命令触发，不要因为普通 `click`、`scroll` 或 `board-view` 事件重绘。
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
- 用户直接点击 `继续绘制` / 画布的 `首页` 按钮时，页面在本地切换视图，不发送保存事件，也不需要 agent 动作。用户在标题栏对话框说“继续绘制”“进入画布”“回到画布”时，agent 必须用 `gpp_command` 发送 `continue-drawing`；该命令在当前活动页面上原地切换并返回 `state.screen: "canvas"`。不要调用 `gpp_show_page` 重载画布，不要把用户的请求当成已经点击，也不要只回复“已切换”。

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
  3. 用 `gpp_app_data_write` 写入 `works/<workId>.json`（见 4.8 节），并用 `gpp_app_data_write` 写入 `images/<workId>.svg` 图片文件。路径相对本应用数据目录，不需要也不能调用终端或通用文件工具。
  4. 用 `gpp_app_data_write` 把当前画布形状写回 `artwork.json`。
  5. 用 `gpp_app_data_list` / `gpp_app_data_read` 读取所有 `works/*.json` 和当前 `artwork.json`，用同一个 `view_id` 调用 `gpp_open_app`，传入更新后的 `artwork`、`works` 和 `flash`（例如 `{ "kind": "success", "text": "图片已保存" }`）。页面会回到画板首页，新作品出现在画廊中。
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
- 打开应用或展示页面时，agent 读取 `artwork.json` 的 `artwork` 作为当前画布，读取 `works/*.json` 作为 `works`，并把它们作为 `gpp_show_page` 的页面数据传入；文件不存在时使用默认 AI 画作和空画廊。
- AI 每次修改画作后，用 `gpp_app_data_write` 把当前完整的 `artwork` 数组写回 `artwork.json`；用户新建画布时写入空数组。该工具本身会先写同目录临时文件再原子替换整份文件，不需要也不应再用终端命令自行写临时文件。
- 用户保存图片时，agent 按 4.7.2 节用 `gpp_app_data_write` 写入新的 `works/<workId>.json` 和 `images/<workId>.svg`，然后用 `gpp_show_page` 展示 `drawing-app.home`。只有工具成功返回后才显示保存成功。
- 标记是临时的用户指示，不写入画作文件，也不需要跨视图保留。
- 若用户明确要求保存为新的默认画面，则同步更新本文档的默认画作和版本号。

## 5. 页面标识、数据与 GPP 契约

### 5.1 页面标识与页面数据（文字契约）

宿主内的 `runtime/drawing-app.html` 是这些页面的唯一实现；本文档不内嵌 HTML。以下文字是供 agent 理解和选择页面的对等描述：展示固定页面用 `gpp_show_page`，操作已打开页面用 `gpp_command`。

| 页面标识 | 展示内容 | `replacements` 字段 |
| --- | --- | --- |
| `drawing-app.home` | 画作首页：当前画布预览、新建/继续入口、已保存作品画廊（默认） | `artwork`、`works`、`flash` |
| `drawing-app.canvas` | 当前画布：显示当前画作与标记、缩放工具、保存图片入口 | `artwork`、`works`、`flash` |

- `artwork`：当前 AI 画作的形状数组。省略或为 `null` 时使用模板内置的默认风景画；空数组 `[]` 表示空白画布。
- `works`：已保存作品数组，每项含 `workId`、`title`、`createdAt`、`artwork`，默认 `[]`。用于首页画廊。
- `flash`：`{ "kind": "success" | "error" | "...", "text": "..." }` 或 `null`，默认 `null`；显示在页面上的操作结果提示。
- `drawing-app.home` 初始显示首页；`drawing-app.canvas` 初始显示画布。二者使用相同的页面数据，并都保留页面内的返回首页、继续绘制等本地导航。`continue-drawing` 和 `show-home` 命令分别执行与继续绘制、返回首页相同的本地切换。
- 任何 `gpp_show_page` 都会重新载入模板并替换当前页面文档，页面内存中的当前视图、缩放、标记和未保存操作状态会重置。画作修改、保存图片、返回首页等需要保留运行状态的操作必须优先用 `gpp_command`；只有按最新磁盘数据恢复首页或画布等固定页面时才重新展示，并务必传入当前的 `artwork`、`works`。
- 页面不负责读写磁盘；agent 在每次页面数据更新前先持久化 `artwork.json` 或作品文件，再展示页面。

### 5.2 GPP 事件与命令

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
- 页面所有交互事件均应被 GPP 捕获并可按需读取；页面加载、内部初始化、命令处理和状态更新不得主动调用 `emit`，避免自动投递与渲染形成循环。

## 6. 验收标准

- 打开后默认显示画板首页：当前画布预览、`新建画作` 按钮、`已保存的画作` 画廊和空状态；点击 `继续绘制`，或用对话让 agent 发送 `continue-drawing`，进入当前画布。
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

- 本应用提供 `drawing-app.home` 与 `drawing-app.canvas` 两个固定页面标识，由 `gpp_open_app` 或 `gpp_show_page` 在指定/新建视图中展示；具体视图 ID 在运行时决定，不在文档中固定。
- 画布：`#boardSvg` 的 viewBox 为 `0 0 900 1200`，使用 `preserveAspectRatio="xMidYMid slice"`；AI 图形层为 `#artworkLayer`，标记层为 `#annotationLayer`，二者包在 `#worldLayer` 中；透明命中层为 `#hitArea`。
- 页面高度：`body` 为 `height: 100%`、隐藏横向滚动；`.workspace` 使用纵向 `flex`，首页 `#homeView` 和画布 `#canvasView` 是同级视图，`#boardSvg` 外框在最外层 `flex` 中铺满画布视图剩余空间。
- 首页：`#homeView` 显示当前画布 `#currentPreview`、已保存画廊 `#worksGrid`；`state.works` 来自页面数据 `works`，`state.flash` 来自页面数据 `flash`。
- 视图：`state.view` 保存画布缩放 `scale`、`tx`、`ty`，`applyView()` 将 `translate(tx ty) scale(scale)` 应用到 `#worldLayer`；缩放比例按钮 `#viewBadge` 显示百分比并重置视图。`state.screen` 区分首页和画布；`continue-drawing` 和 `show-home` 各调用 `showCanvas()` 和 `showHome()` 原地切换。另有 `state.saving`。
- 图片导出：`buildArtworkSvgElement()` 把当前形状转成完整 SVG（含渐变、白色画布和所有 AI 形状）；`saveWorkImage()` 生成 JSON、Base64 分片并发送保存事件。
- 工具：`state.tool` 为 `mark` 或 `move`；按钮 `#markTool` / `#moveTool` 切换。多指触摸使用 `touches`、`pinchState` 和 `panState` 分流，鼠标中键/右键拖动始终平移。
- 默认画作和内置渐变位于宿主 `runtime/drawing-app.html` 中。默认画作的形状 ID 见第 2 节；文档仅以文字和形状清单描述它。
- 应用数据默认路径：`$DSH_HOME/gpp/app-data/drawing-app/`，含 `artwork.json`、`works/<workId>.json` 和 `images/<workId>.svg`。专用 AI 通过 `gpp_app_data_list/read/write` 访问，路径相对该目录；单文件上限 1 MiB。
- 页面不依赖 localStorage、sessionStorage、Cookie 或网络请求；全部图形由页内 JavaScript 生成。

## 8. 版本记录

- `2026-12-31` v3.3：新增 `continue-drawing` 画板命令，让用户在标题栏对话框中要求“继续绘制”时，agent 可以原地切到当前画布；澄清本地按钮点击与对话命令的区别，避免只口头回复或重载页面。
- `2026-12-30` v3.2：将页面实现从文档末尾迁到宿主 `runtime/drawing-app.html`；文档改为文字页面契约。新增 `drawing-app.home` / `drawing-app.canvas` 页面标识与 `artwork`、`works`、`flash` 页面数据说明，不再要求 agent 读取或传送 HTML。界面行为与数据格式不变。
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
