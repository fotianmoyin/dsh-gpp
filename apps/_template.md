---
gpp-app: true
app-id: <slug>
app-name: <应用名称>
app-title: <界面标题>
app-version: "1.0"
app-icon: "<emoji或短字形>"
app-color: "#2f6fed"
app-summary: "<一句话说明这份可执行任务清单>"
app-order: 100
---

# <应用名称>

> 应用 ID：<slug>
> 文档版本：<版本>
> 保存时间：<YYYY-MM-DD>
> 界面标题：<GPP 界面标题>
> 页面登记方式：宿主固定页面 / 工作区自定义应用（二选一）

## 0. 快速启动与页面目录

- 宿主固定页面：页面模板登记在 `index.js` 的 `BUILTIN_PAGE_DEFINITIONS`，模板文件位于 `runtime/`。本说明不复制 HTML；AI 读取本文字契约后，用 `gpp_open_app`、`gpp_show_page` 或 `gpp_command` 操作。不要读取模板 HTML 来调用工具。
- 工作区自定义应用：如果宿主没有登记这些页面，可按需求设计页面并调用 `gpp_render`，或提供本文档末尾的兼容基线并调用 `gpp_render_app`。两种方式都会得到真实视图 ID。
- 页面标识是宿主查模板和注入数据的稳定名字，不是写死的用户流程；AI 根据当前意图和状态决定展示哪个页面、是否留在当前页面继续操作以及下一步如何回应。

| 页面标识 | 标题 | 用途与何时选择 | `replacements` 可用字段 | 默认入口 |
| --- | --- | --- | --- | --- |
| `<app-id>.home` | 首页 | 说明这一页展示什么、何时进入 | `items`、`flash`（仅列本页真正接受的键） | 是 |
| `<app-id>.detail` | 详情 | 说明这一页展示什么、何时进入 | `item`、`flash` | 否 |

## 1. 应用目标

描述用户怎样通过文字或界面与 AI 一起完成任务，AI 可以作出哪些实时决定，以及哪些行为必须由用户确认。

## 2. 页面说明（每页一份对等文字）

对页面目录中的每个页面分别写清以下内容。这里的文字是模型执行应用时看到的页面契约，必须与宿主模板保持一致。

### `<app-id>.home`

- **画面**：标题、主要区域、列表/表单、按钮、空状态和加载状态分别展示什么，以及固定页面布局的尺寸、颜色、文案等要点。
- **状态**：进入页面时有哪些内存状态；哪些由 `replacements` 初始化；哪些只存在于当前页面直到重载。
- **可用操作与结果**：逐项说明点击、输入、选择、拖拽等用户操作会怎样改变画面，会发出哪些事件/命令结果，何时需要 AI 决定下一步。
- **AI 的职责**：在什么情况下调用 `gpp_command` 操作当前页面，什么情况下调用 `gpp_show_page` 跳转，什么情况下调用 `gpp_render` 创建真正的新界面。优先不要重载已有页面。

### `<app-id>.detail`

- 同样写清画面、状态、可用操作与结果、AI 的职责；同时写清本页接受的 `replacements` 字段类型、必填/可选和默认行为，以及收到无效数据时的反馈。

## 3. GPP 数据契约

- **页面注入**：逐页列出 `replacements` 字段、JSON 类型、默认值、业务含义、合法范围及未知键处理。宿主固定页面的未知键会被拒绝；字段必须与 `BUILTIN_PAGE_DEFINITIONS` 的 `dataKeys` 一致。
- **`gpp_command`**：列出每个命令的 `type`、参数、成功后的状态、`data.result` 示例、失败条件和错误信息。命令处理应复用页面正常的交互逻辑，不能只改文字假装成功。
- **`window.gpp.emit` 自定义事件**：列出事件名、触发时机和 JSON 字段。
- **自动采集事件**：说明本页有关键意义的点击、输入、`change`、`submit`、`scroll`、`gesture` 等，尤其是需要坐标/路径说明的拖拽或圈选；页面仍在活动的那个视图里。
- **持久化**：如有，写明 `$DSH_HOME/gpp/app-data/<应用ID>/` 下的文件、JSON 结构、由 AI 还是用户操作触发、页面与 AI 的读写分工，以及失败时如何提示。应用专用会话使用 `gpp_app_data_list/read/write`（相对该应用数据目录的路径，单文件上限 1 MiB）读写，不依赖通用终端或桌面工具；只有写入成功返回才显示保存完成。

## 4. 验收标准

列出可检查的结果：页面标识与入口正确；每个页面的文字说明与实际模板一致；运行数据注入正确；命令成功/失败均有可核对的 `gpp-command-result`；交互能自动交给当前应用的专用 GPP AI 并由 AI 实时处理；持久化数据能通过该应用的 `gpp_app_data_*` 工具保存和重新读取；出现异常或空数据时有合理反馈；不需要向模型提供页面 HTML，也不为了展示固定页面临时生成 HTML。

## 5. 实现参考

- 固定页面：登记位置（`index.js`）、模板（`runtime/*.html`）、模板特有的实现说明（不粘贴模板源码）。页面标识变更时必须同步说明文档、登记表、模板及版本。
- 兼容或临时自定义页面：记录保存时的视图 ID（仅本会话有效）、所需数据来源，以及 `gpp_render` / `gpp_render_app` 的入口约定。视图 ID 不可跨环境移植。

## 6. 版本记录

- YYYY-MM-DD vX.Y：说明本次保存/修改的页面契约、模板或兼容基线。

## 附录 A：初始画面数据

仅记录文字难以表达的精确几何、路径点、颜色等数据及含义，供 AI 理解或重建参考。固定的展示模板仍以 `runtime/` 文件为准，AI 不必把本附录贴进工具参数。

## 附录 B：工作区自定义应用的兼容基线（可选）

仅当这个应用要在没有宿主页面登记的 DSH 工作区运行、需要通过 `gpp_render_app` 直接加载时，才保留本节。宿主固定页面必须删除本节，不能复制模板 HTML。

<!-- gpp-runtime-html:start -->
```html
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>示例界面</title>
</head>
<body>
<h1>示例界面</h1>
<p id="output">等待交互。</p>
<script>
  var INITIAL_DATA = /*__GPP_DATA_START__:data*/null/*__GPP_DATA_END__:data*/;
  document.getElementById('output').textContent = INITIAL_DATA === null ? '没有数据。' : JSON.stringify(INITIAL_DATA);
</script>
</body>
</html>
```
<!-- gpp-runtime-html:end -->

兼容基线同样应注册 `window.gpp.onCommand(handler)`，并把自己的操作与事件写进上面的页面契约。若只需 AI 每次现场设计新页面，可以不留本文档中的 HTML，改用 `gpp_render`。
