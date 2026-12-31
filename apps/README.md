# GPP 应用与任务清单库

**一份 GPP 应用文档就是一份可执行任务清单，也是应用的文字说明**。启动 GPP 后，应用以图标陈列在主屏上；点击图标或在对话中让 AI 启动应用。本目录集中保存应用文档，也可以把一份自定义应用文档单独分享到其他人的 DSH 工作区。

内置应用的每个固定页面都把**说明**和**模板**分开：

- **说明在文档里**：本目录和 [system/gpp-home.md](../system/gpp-home.md) 用文字说明页面标识、画面内容、状态、可执行操作、命令、事件以及可注入的运行数据。这些说明进入模型上下文。
- **模板在宿主里**：`runtime/*.html` 是插件自带的页面模板，由宿主按页面标识加载和保存，不进入模型上下文。
- **AI 决定展示什么**：AI 根据用户意图、当前页面和运行数据，选择页面标识、注入数据或发送命令。页面标识只是可选项，不是写死的流程；用户每次提出要求时，仍由 AI 决定下一步展示和操作。

## 文档约定

- 每个应用一个 Markdown 文件，文件名使用小写英文和连字符（例如 `drawing-app.md`）。
- [_template.md](_template.md) 是新应用模板，不是应用。
- 文档以中文书写，包含应用目标、页面目录、各页面的画面与状态说明、操作与行为、GPP 数据契约、验收标准、实现参考和版本记录。
- 文档开头必须有 YAML 元数据块：`gpp-app: true`、`app-id`、`app-name`、`app-title`、`app-version`、`app-icon`、`app-color`、`app-summary`、`app-order`；格式见 [_template.md](_template.md)。YAML 之后的中文元数据块继续保留，两处内容保持一致。
- 每个可由宿主直接展示的固定页面都要有一个稳定、全局唯一的页面标识，并在文档中列出：页面标题、一句话用途、模板文件、初始状态、`replacements` 允许的键和默认值、`gpp_command` 可执行操作及结果、页面主动发出的自定义事件。页面标识登记在 `index.js` 的 `BUILTIN_PAGE_DEFINITIONS` 中，模板登记在 `runtime/`。
- 内置应用的页面说明文档**不复制页面 HTML**。`gpp_list_apps` 会返回页面标识和允许的数据键；AI 读对应文档的文字契约，然后用 `gpp_open_app`、`gpp_show_page` 或 `gpp_command` 操作。只有需要 AI 现场设计新页面时才用 `gpp_render` 提交新的 HTML。
- `gpp_show_page` 的 `replacements` 是按页面声明的运行数据；工具会拒绝文档与登记中未声明的键。不需要注入数据的页面（例如 GPP 主屏）省略 `replacements`。页面已经在显示时，优先用 `gpp_command` 完成下一步交互，以保留页面里的临时状态并避免无谓重载。
- 应用如果需要持久化运行数据，默认保存到 `$DSH_HOME/gpp/app-data/<应用ID>/`。页面不能直接读写磁盘；由应用专用 AI 通过 `gpp_app_data_list/read/write` 读取和保存数据，并把当前数据通过 `replacements` 注入，或通过 `gpp_command` 传给实时页面。这三个工具只对当前应用会话开放，只能访问该应用自己的目录；`write` 是整文件原子覆盖并在成功时表示已落盘，应用文档应据此决定何时显示“已保存”。
- 执行过程中产生的新画面或新状态，只有在用户明确要求“保存/更新应用”时才写回说明或模板；否则视为本次运行中的临时变化。更新内置页面时，同时更新说明文档、宿主模板和版本号。
- 文档里的 GPP 视图 ID 是“打开应用”时的界面入口记录，只对生成它的会话和环境有效，不随文档迁移；运行数据仍以应用数据目录为准。

## 内置页面目录

| 应用 | 页面标识 | 模板 | 说明 |
| --- | --- | --- | --- |
| GPP 主屏 | `gpp.home.apps` | `runtime/gpp-home.html` | 应用图标、dock 和页面指示器；默认入口。宿主自动发现并注入应用列表，不接受 `replacements`。 |
| GPP 主屏 | `gpp.home.overview` | `runtime/gpp-home.html` | 概览屏：时钟、日期、GPP 品牌卡片和页面指示器。不接受 `replacements`。 |
| 调查问卷 | `survey-app.home` | `runtime/survey-app.html` | 模板列表、已提交答卷和新建调查入口。 |
| 调查问卷 | `survey-app.question` | `runtime/survey-app.html` | 一次一题的答题页，可指定调查、题号、阶段和已填答案。 |
| 调查问卷 | `survey-app.review` | `runtime/survey-app.html` | 提交确认页；不完整时引导补答。 |
| 调查问卷 | `survey-app.detail` | `runtime/survey-app.html` | 只读查看一份已提交答卷。 |
| AI 画板 | `drawing-app.home` | `runtime/drawing-app.html` | 当前画布、继续绘制、新建画作和作品画廊。 |
| AI 画板 | `drawing-app.canvas` | `runtime/drawing-app.html` | 当前画作、AI 绘图命令、用户标记和保存操作。 |

各页面的状态、命令参数、事件和 `replacements` 字段以 [survey-app.md](survey-app.md)、[drawing-app.md](drawing-app.md) 和 [gpp-home.md](../system/gpp-home.md) 中的文字契约为准。`gpp_list_apps` 返回运行时真实登记的页面、标题、摘要和允许的数据键；两者必须同步维护。

## 执行方式

当用户说“启动GPP”“打开GPP”时，AI 调用 `gpp_start` 展示 GPP 主屏。当用户说“启动应用 <名称>”、“启动<名称>应用”、“运行<名称>应用”、“运行应用 <名称>”或“执行应用 <名称>”时，AI 应：

1. 用 `gpp_list_apps` 获取当前工作区和内置的 GPP 应用列表与页面目录；必要时找到并读取对应应用的文字文档。每个应用文档就是一份可执行任务清单。先按应用名、标题或文件名匹配，再核对 YAML 元数据，不要通读所有 Markdown 文件。
2. 读取文档中的页面标识、状态说明、操作规则和运行数据契约。对于内置应用，文档说明已经足够决定展示；不要为了调用工具去读取 `runtime/` 里的 HTML 模板。
3. 调用 `gpp_open_app` 显示该应用的登记入口页；要进入或切换某个固定页面时调用 `gpp_show_page`，传页面标识和该页面声明的 `replacements`。不要重新生成、改写或粘贴模板 HTML。
4. 使用自动采集的交互事件和 `gpp_events` 了解用户做了什么；需要 AI 执行一个已定义操作时，调用 `gpp_command` 并核对 `gpp-command-result`。只在值得跳转页面时调用 `gpp_show_page`；能继续操作当前页面时不要重载。
5. 根据文字契约和用户要求决定下一步：填写、跳过、补答、切换页面、更新数据或回到主屏。是否跳转和如何回应用户仍由 AI 实时判断，文档不把交互写死成脚本。
6. 需要持久化时，由应用专用 AI 使用 `gpp_app_data_list/read/write` 读写它自己的 `$DSH_HOME/gpp/app-data/<应用ID>/`（工具路径相对该目录），再把最新数据注入页面或发送给实时页面。只有写入工具返回成功后才算保存完成。
7. 工作区自定义应用没有宿主登记的固定页面时，才走自定义路径：为它编写 HTML 并调用 `gpp_render`，或读取文档末尾的兼容基线和调用 `gpp_render_app`。用户要求保存新版本时再更新对应文档和版本号。

点击 GPP 主屏上的应用图标会产生 `gpp-open-app` 事件（包含 `appId`），AI 应将其视为明确启动请求并调用 `gpp_open_app`；AI 也可以直接调用 `gpp_open_app` 启动应用。应用标题栏的返回/关闭会产生 `gpp-return-home`；AI 调用 `gpp_start`（带事件里的 `homeViewId` 时可复用原主屏视图）回到主屏。

## 打开与关闭应用

- “打开应用 <名称>”若是已有应用，调用 `gpp_open` 打开它并保留已有界面的实时状态；要打开具体固定页面，用 `gpp_open_app` 或 `gpp_show_page`。`gpp_open` 不带 `view_id` 时打开会话当前界面。
- “启动/执行/运行应用 <名称>”按上面的执行方式，读取文字契约和运行数据，用 `gpp_open_app` / `gpp_show_page` 显示合适的登记页面。
- “关闭应用”“关闭当前应用”或“返回主屏”在 GPP 应用中时，按返回 GPP 主屏处理：调用 `gpp_start`（传入应用视图记录的 `homeViewId` 以复用主屏）。它不会删除文档、模板、交互记录或应用数据；需要时可以再次打开。
- 只有用户明确要求关闭 GPP 标签页时，才调用 `gpp_close`；它关闭整个 GPP 界面标签页，而不只是退出当前应用。
- 切换到另一应用的视图会替换 GPP 标签页的内容；原页面中尚未保存的临时状态会丢失，但已经写入应用数据目录的内容不受影响。`gpp_command` 不重载页面，`gpp_show_page` 会选中或更新固定页面。

## 分享与启动

- **内置应用**：分享或安装包含 `index.js`、`runtime/*.html`、`apps/*.md` 和 `system/gpp-home.md` 的插件包；对方安装或在市场更新插件后，页面标识、模板和文字说明一起生效。仅发送内置应用的 Markdown 文档到旧版插件不够，因为旧版没有这些页面标识。
- **工作区自定义应用**：可以发送一份带有兼容基线的 Markdown 文档（见 [_template.md](_template.md)），放到对方任意 DSH 工作区。它不需要固定目录，`gpp_render_app` 会从文档读取基线。它不会被登记成宿主的固定页面；需要先用 `gpp_list_apps` 确认。
- 对方需要安装并启用带 `gpp_open_app`、`gpp_show_page`、`gpp_command` 和 `gpp_render_app` 的 GPP 插件。插件安装或更新一次后，多个应用共用同一套宿主模板。
- 文档里的视图 ID、交互记录和运行数据属于原环境，不会随文档迁移；对方会得到自己的视图。需要附带当前画面或数据时，另附 `$DSH_HOME/gpp/app-data/<应用ID>/`，并先确认其中没有不应外传的内容。
- 如果对方没有 GPP，仅有 DSH 或普通浏览器不能直接运行这些应用；需要另做独立页面并部署数据服务。

## 应用列表

| 应用 | 文档 | 说明 |
| --- | --- | --- |
| AI 画板 | [drawing-app.md](drawing-app.md) | AI 主笔的画板；有作品首页和画布两个登记页面。首页显示当前画布、已保存画作和新建入口；画布支持 AI 绘图命令、标记笔、缩放和平移。模板位于 `runtime/drawing-app.html`。 |
| 调查问卷应用 | [survey-app.md](survey-app.md) | 客户满意度、产品体验、员工满意度、活动反馈、客户服务回访 5 种调查；有首页、答题、提交确认、答卷详情四个登记页面。模板位于 `runtime/survey-app.html`。 |
| GPP 主屏 | [gpp-home.md](../system/gpp-home.md) | 系统主屏的应用页和概览页；应用图标由宿主自动发现。模板位于 `runtime/gpp-home.html`。 |
