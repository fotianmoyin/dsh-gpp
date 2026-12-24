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
> 界面标题：<ViewWorker 界面标题>
> 保存时基线视图：<vw_...>

## 0. 快速启动

- 启动或执行本应用时，使用 `viewworker_render_app` 读取本文档末尾内嵌的可运行基线 HTML；不要重新生成或手工复制整份 HTML 到工具参数中。
- 如果界面需要运行数据，在基线的 `/*__VIEWWORKER_DATA_START__:key*/默认值/*__VIEWWORKER_DATA_END__:key*/` 块中声明，并在启动时通过 `replacements` 注入；不注入时使用默认值。

## 1. 应用目标

描述用户如何通过这个界面与 agent 交互，以及 agent 应该根据哪些输入执行什么操作。

## 2. 当前基线（初始画面）

描述执行应用时默认显示的初始画面/状态。包括关键尺寸、几何、颜色、已存在的修改和状态文本。

## 3. 界面结构

描述标题、工具栏、画布/内容区、状态区、按钮、输入项、响应式行为和无障碍要求。

## 4. 操作与行为

逐项描述用户操作（点击、输入、拖拽、圈选、表单提交等）的结果，以及页面或 agent 应执行的动作。

## 5. ViewWorker 数据契约

列出页面主动发送的自定义事件及字段，以及需要依赖 ViewWorker 自动捕获的事件类型（尤其是 `gesture`）。如果应用需要持久化运行数据，说明数据目录、文件格式，以及页面与 agent 的读写分工。

## 6. 验收标准

列出可检查的结果，确保执行应用时可以验证界面和行为符合需求。

## 7. 保存时实现参考

记录保存时的 ViewWorker 视图 ID、存储位置和必要的参考说明。可运行基线内嵌在附录 B，执行时应优先使用它，而不是依赖某个视图的当前快照。

## 8. 版本记录

- YYYY-MM-DD vX.Y：说明本次保存/修改的内容。

## 附录 A：初始画面数据

需要精确重建时，在这里记录坐标、路径点、颜色等原始数据。

## 附录 B：可运行基线（HTML）

本节内嵌可运行基线。启动时由 `viewworker_render_app` 直接读取；需求变更时同步更新本节。

<!-- viewworker-runtime-html:start -->
```html
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>示例界面</title>
<style>
  body { margin: 0; padding: 24px; font: 14px/1.6 system-ui, sans-serif; }
</style>
</head>
<body>
<h1>示例界面</h1>
<p id="output">等待交互。</p>
<script>
  var INITIAL_DATA = /*__VIEWWORKER_DATA_START__:data*/null/*__VIEWWORKER_DATA_END__:data*/;
  document.getElementById('output').textContent = INITIAL_DATA === null ? '没有数据。' : JSON.stringify(INITIAL_DATA);
</script>
</body>
</html>
```
<!-- viewworker-runtime-html:end -->
