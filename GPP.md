# GPP 设计与实现

> GPP = Genuine People Personalities  
> GPP 是系统层；一份应用文档就是一份可执行任务清单。

## 1. 目标形态

- **GPP** 是一个基于 AI 的应用系统。
- 启动 GPP 后，显示类似移动操作系统的主屏：应用屏在前、概览屏在后，带页面指示器、底部 dock、时钟、日期和系统品牌；主屏和应用统一位于 GPP 标签页的圆角设备边框内。
- 每个 GPP 应用是一份 Markdown 应用文档，也就是一份可执行任务清单；同时可以携带内嵌的可运行界面。
- GPP 应用以图标形式陈列在主屏上：
  - 用户点击图标时，主屏发出 `gpp-open-app` 事件，由 Agent 用 `gpp_open_app` 打开对应应用；
  - 用户也可以直接在对话中让 Agent 启动应用。
- 应用打开时显示 GPP 应用标题栏，返回或关闭会回到 GPP 主屏。
- 界面透传层负责渲染应用文档内嵌的 HTML、采集交互事件、投递结构化命令并唤醒 Agent。

## 2. 已实现

### GPP 主屏和应用

- 主屏资源位于 [system/gpp-home.md](system/gpp-home.md)，包含设备化边框、应用网格、概览、分页和底部 dock。
- 应用打开后显示返回、应用图标和标题、交互次数和关闭按钮组成的 GPP 应用标题栏。
- GPP 首页和应用共享同一个圆角设备边框，应用内容不会溢出设备边框。
- 内置应用：
  - 调查问卷：[apps/survey-app.md](apps/survey-app.md)，v1.7，5 种模板、跳题/补答、历史答卷和聊天操作。
  - AI 画板：[apps/drawing-app.md](apps/drawing-app.md)，v3.1，AI 绘制、标记笔、缩放/平移、画板首页、保存 SVG 图片、作品画廊和新建画布。

### 工具和技能

- 插件提供 9 个 `gpp_*` 工具：
  - `gpp_start`
  - `gpp_list_apps`
  - `gpp_open_app`
  - `gpp_render`
  - `gpp_render_app`
  - `gpp_open`
  - `gpp_close`
  - `gpp_events`
  - `gpp_command`
- 运行时注册 `gpp-apps` 技能，指导 Agent 启动 GPP 主屏和 GPP 应用。
- 点击主屏图标、应用返回主屏等交互都会自动唤醒 Agent。

### 应用文档和数据

- 应用文档开头使用 YAML 元数据：`gpp-app: true`、`app-id`、`app-name`、`app-title`、`app-version`、`app-icon`、`app-color`、`app-summary`、`app-order`。
- 应用内嵌 HTML 使用 `<!-- gpp-runtime-html:start/end -->` 包裹；运行数据使用 `/*__GPP_DATA_START__:key*/.../*__GPP_DATA_END__:key*/` 标记。
- 页面桥提供 `window.gpp.emit(name, data)` 和 `window.gpp.onCommand(handler)`。
- 视图和应用数据存储在 `$DSH_HOME/gpp/`。
- 当前应用由会话投影承载，命令通过投影和 `postMessage` 投递到实时页面，不会重新加载 iframe。

### 安全

- 应用页面运行在沙箱 iframe 中，脚本允许，浏览器存储、弹窗、下载、顶层导航和同源访问被阻止。
- 网络请求不会被交互采集器捕获。
- 单个视图最多接受 10000 个事件和 2 MiB HTML。

## 3. 发布和插件市场

- 包名：`dsh-gpp`。
- 仓库：`fotianmoyin/dsh-gpp`。
- Release：`https://github.com/fotianmoyin/dsh-gpp/releases/latest/download/gpp.tgz`。
- 插件市场提交：`awesome-dsh-plugin/awesome-dsh-plugin#25764`，当前 open，等待仓库 24 小时年龄门槛（`2026-12-24 14:55` Asia/Shanghai）通过后由维护者合并。
- 插件包版本：`2.2.1`。

## 4. 验收标准

- 用户说“启动GPP”或调用 `gpp_start` 后，能在 DSH 右侧看到 OS 风格主屏。
- 主屏至少显示调查问卷和 AI 画板两个 GPP 应用；工作区里的其他 GPP 应用也能自动出现。
- 点击主屏图标能触发启动流程，并看到对应应用；用户也可以用 AI 直接启动任意应用。
- 包名、仓库名、主要工具名、元数据和文档都使用 GPP 名称。
- 界面渲染、交互采集、事件轨迹、结构化命令和自动唤醒正常工作。
- 插件市场条目能从新仓库和新版本安装 GPP。
