# GPP（Genuine People Personalities）

[English](README.md) | **简体中文**

> GPP 是本项目面向用户的应用系统。ViewWorker 仍是位于其下的内部界面透传层。

GPP 是一个基于 AI 的应用系统。它在右侧栏的 **GPP** 视图中呈现操作系统风格的主屏：GPP 应用以图标形式陈列，用户可以通过点击图标或在对话中要求 Agent 来启动应用。每个 GPP 应用都是一份可执行任务清单文档（一份 Markdown 应用文档，包含可运行基线，并在需要时包含持久化运行数据）。GPP 主屏还会显示时钟、系统品牌、当前应用数量、底部 dock，以及带页面指示器、可水平滑动的概览屏和应用屏。

界面透传层（ViewWorker）为 GPP 渲染界面并传输交互。会话的当前界面显示在右侧栏中。Agent 可以使用专用工具打开已存储的界面或关闭该标签页。标签页关闭后，输入框上方的界面打开器仍可重新打开当前界面。点击、输入、变更、焦点、表单提交、滚动、指针拖动以及页面自身发出的事件都会被记录，每个捕获到的交互都会自动回传给 Agent；当 Agent 空闲时，这会开启一个新的 GPP 通知回合。在 canvas、SVG 和带标记表面上的指针拖动会携带目标本地坐标和采样路径，因此 Agent 可以解释视觉选择和草图。这些事件也可以随时通过 `gpp_events` 读取。

## 命名与兼容性

- **GPP** 是产品、系统层、标签页名称和公开工具前缀（`gpp_*`）。
- **ViewWorker** 仍是内部界面透传实现。没有单独的 ViewWorker 插件；这个 bundle 同时包含这两层。
- 兼容名称继续保留，使现有文档、技能和会话仍可工作：已弃用的 `viewworker_*` 工具别名、`window.viewworker` 桥接别名、`data-viewworker-gesture` 和 `viewworker-app: true` 元数据。
- 部分内部会话投影和旧存储路径仍使用 `viewworker` 名称。GPP 存储位于 `$DSH_HOME/gpp`，并从 `$DSH_HOME/viewworker` 迁移。

## 安装

GPP 以 DSH 插件 bundle 的形式发布，包含 GPP 系统层和 ViewWorker 透传层。通过 DSH 插件管理器从最新 Release 的 tarball 安装：

```sh
dsh plugin add https://github.com/fotianmoyin/dsh-gpp/releases/latest/download/gpp.tgz
```

也可以从本仓库 URL 或已配置的插件市场安装。如果 profile 支持热重载，安装后会立即应用 bundle；否则安装后重启 DSH。安装完成后，会话中即可使用 GPP 系统工具、`gpp-apps` 技能和界面透传工具。

## GPP 系统

GPP 在界面透传层之上增加了三个系统级工具：

### `gpp_start`

启动 GPP 并渲染带应用图标的操作系统风格主屏。它会发现当前工作区中包含 `gpp-app: true` 元数据的 Markdown 文档，也会发现 GPP 内置的应用（旧标志 `viewworker-app: true` 仍可识别）。主屏会列出本包内置的调查问卷和 AI 画板，以及工作区中发现的所有应用。每个应用磁贴会显示元数据中的图标、标题和颜色。

### `gpp_list_apps`

列出发现的 GPP 应用，包括 id、名称、文档路径、版本、图标、颜色、摘要和来源（工作区或内置）。每个应用文档都是一份可执行任务清单；Agent 可以使用该列表定位应用并读取其运行数据契约。

### `gpp_open_app`

按 id、名称、标题或文件名打开 GPP 应用。可以通过应用基线的数据标记注入运行数据。它复用同一个界面透传层，因此交互、命令和事件流的工作方式与其他 GPP 界面完全相同。

点击 GPP 主屏上的应用图标会产生带应用 id 的 `gpp-open-app` 自定义事件。自动唤醒通知会将其识别为 GPP 启动器请求，Agent 或 `gpp-apps` 技能会通过调用 `gpp_open_app` 响应。AI 也可以直接用 `gpp_open_app` 启动同一个应用。

GPP 标签页内容位于共享的设备化边框内：圆角边框、阴影和内缩边距同时包住 GPP 主屏以及应用标题栏与应用内容，应用被限制在该边框内，而不是铺满整个标签页。打开 GPP 应用时，GPP 标签页会在应用上方显示 GPP 应用标题栏：返回按钮、应用图标和标题、交互次数以及关闭按钮。返回和关闭都会发出 `gpp-return-home` 自定义事件。自动唤醒通知会将其识别为 GPP 返回主屏请求，Agent 会调用 `gpp_start`，并在事件带有 `homeViewId` 时传入它，以复用已保存的 GPP 主屏。因此关闭应用会回到 GPP 主屏；关闭 DSH 标签页本身仍然是关闭 GPP 界面。该标题栏由视图的 GPP 元数据驱动，主屏本身和通用界面不显示应用标题栏。GPP 主屏还会隐藏标签页内部的通用界面标题栏，只保留外层 GPP 标签页标题；通用非 GPP 界面仍保留紧凑标题栏。

GPP 主屏资源位于 [system/gpp-home.md](system/gpp-home.md)。应用元数据支持 `gpp-app: true`、`app-id`、`app-name`、`app-title`、`app-version`、`app-icon`、`app-color`、`app-summary` 和 `app-order`。

## 界面透传工具（GPP 名称）

界面透传工具使用 GPP 的 `gpp_*` 名称。ViewWorker 仍是内部透传实现名；旧名 `viewworker_*` 继续注册为已弃用的兼容别名，因此现有技能、文档和会话仍可继续调用它们。

### `gpp_render`

渲染或更新一个完整 HTML 文档界面。

- `title`：显示在界面打开器中并用作界面页头/应用标题的简短标题；GPP 标签页标题始终为 GPP。
- `html`：自包含 HTML，内含 CSS 和 JavaScript，最大 2 MiB。
- `view_id`：可选，要更新的现有视图。省略则创建新界面。

新的渲染会尽力将 GPP 标签页带到前面，但不会在输入框中有非空文本时抢走焦点：没有打开的标签页时会打开一个；标签页已存在但所在侧栏列折叠时会展开侧栏。自动打开只在渲染时评估一次。如果因为用户正在输入而跳过，输入框上方的界面打开器会打开标签页、展开折叠的侧栏并聚焦当前界面。在已展开的侧栏中，如果一个已打开的标签页位于另一个标签页之后，它会保持原位，直到使用该打开器。结果会标明视图标识及其当前事件游标。Agent 可以在渲染后结束回合；新的交互会自动投递。

### `gpp_render_app`

从工作区文件渲染或更新界面，无需通过模型发送 HTML。

- `path`：带有内嵌基线的 Markdown GPP 应用文档，或自包含 HTML 文件。相对路径相对于会话工作区解析，文件必须位于工作区内。
- `title`：可选，覆盖标题。否则使用文档的 `app-title`、第一个标题，或 HTML 标题/文件名。
- `view_id`：可选，要更新的现有视图。省略则创建新界面。
- `replacements`：可选 JSON 值，键对应基线中的运行数据标记。标记以 `/*__GPP_DATA_START__:key*/value/*__GPP_DATA_END__:key*/` 包裹当前默认值；提供的键会替换对应值，省略的键保留默认值，未知键会被拒绝。

对于 Markdown 文档，该工具读取 `<!-- gpp-runtime-html:start -->` 和 `<!-- gpp-runtime-html:end -->` 标记之间的内容块。如果文档没有这些标记，也可以改为恰好包含一个 `html` 代码块。这是“启动xxx应用”的快速路径：模型定位文档、读取需求和运行数据，然后只传入路径和一个小型 `replacements` 对象。它不会重新生成界面 HTML，而这通常是新环境首次启动较慢的原因。渲染、存储、投影、自动打开和交互捕获与 `gpp_render` 完全相同。带有 `gpp-app: true`（旧标志 `viewworker-app: true` 仍可识别）的 Markdown 文档会把 GPP 应用元数据带入视图，因此通过该路径启动的应用也共享同一个 GPP 应用标题栏；带有 `gpp-system: home` 的文档会被标记为 GPP 主屏视图。

### `gpp_open`

在 GPP 标签页中打开或展示已存储的界面，而不渲染新的 HTML。

- `view_id`：可选，要打开的已存储界面。省略则打开会话的当前界面。

打开当前界面会保留其实时页面状态，不会重新加载页面。打开其他界面会将其设为会话的当前界面；已经打开的 GPP 标签页会加载该已存储的 HTML，从而重置上一个页面的本地状态。标签页会被打开或聚焦，折叠的侧栏会被展开。只有属于所属会话的界面才能被打开。已存储的 HTML 和事件历史不会被修改；要改变界面，请使用 `gpp_render` 或 `gpp_render_app`。

### `gpp_close`

关闭该会话的整个 GPP 标签页。这会关闭 GPP 界面，而不只是当前打开的应用；要从应用返回 GPP 主屏，请使用 `gpp_start`。已存储的视图、HTML 和事件历史保持不变，可以通过 `gpp_open` 或界面打开器重新打开。如果没有打开的 GPP 标签页，该请求不执行任何操作。关闭操作绝不会删除界面或其数据。

### `gpp_events`

读取一个视图的交互事件。

- `view_id`：由 `gpp_render` 或 `gpp_render_app` 返回的视图。
- `after`：已读取的最后一个事件序号；默认为 0。
- `wait_ms`：可选，等待新事件的毫秒数，最大 300000；默认为 0。
- `limit`：可选，返回事件的最大数量，1 到 100；默认为 50。

结果包含事件、下一个游标、已存储总数、是否被截断的标记，以及等待是否超时。使用返回的游标再次调用，可以只读取新事件。该工具返回的事件会被标记为已读，因此不会在自动通知中重复出现。

### `gpp_command`

向会话的当前实时界面发送应用定义的结构化命令，而不重新加载或替换它。这是 Agent 在支持命令的界面上执行“选择选项 2”这类聊天请求的方式；页面会保留其内存状态。

- `view_id`：可选的当前视图标识符。只有会话的当前界面才能接收命令。
- `command`：一个带有非空字符串 `type` 以及可选应用自定义字段的对象。每个命令类型的含义由应用定义。

命令排入实时页面队列后，该调用返回。只有当 HTML 注册了 `window.gpp.onCommand(handler)` 时，页面才会处理该命令；旧的 `window.viewworker.onCommand(handler)` 别名仍可接受。每次尝试都会产生一个自定义 `gpp-command-result` 事件，包含 `data.commandId`、`data.ok`，以及 `data.error`（被拒绝）或 `data.result`（处理函数的返回值）。使用返回的游标继续读取 `gpp_events`，以确认回执并查看命令引起的点击、变更、输入或自定义事件。没有命令处理器的页面会返回 `ok:false`；如果没有成功回执，Agent 不得声称操作已成功。

例如，页面可以注册一个复用其正常 UI 行为的处理函数：

```js
window.gpp.onCommand(function (command) {
  if (command.type === 'select') {
    const option = document.querySelector(`[data-value="${command.value}"]`)
    if (!option) throw new Error('No such option')
    option.click()
    return { selected: command.value }
  }
  throw new Error('Unsupported command: ' + command.type)
})
```

### 自动唤醒

每个被接受的交互事件——点击、输入、变更、焦点、提交、滚动、手势以及页面发出的自定义事件——都会通过一条长度受限的 GPP 通知，作为新的回合回传给该视图所属的 Agent。通知会标明视图、汇总事件范围、列出最近的事件 JSON，并提示 Agent 通过 `gpp_events` 获取完整轨迹。通知中的手势记录会显示目标、边界、尺寸和点数，但会省略完整点列表以控制通知长度；完整路径仍保留在已存储的事件中。该通知由系统自动生成，不是用户输入的消息。

连续的交互事件会被合并：通知会等待 350 ms 的静默期；在空闲期间持续交互时，仍至少每 1.5 秒投递一次。当 Agent 已有一个回合正在执行时，未读过的事件会保留到该回合结束，然后一起投递。如果当前回合自己通过 `gpp_events` 读取了这些事件，它们会从待发送通知中移除，因此 Agent 不会两次收到同一个交互。Host 重启后，自动唤醒会从已存储事件的尾部开始；旧事件仍可读取，但不会重放。

现在典型的 Agent 循环是：调用 `gpp_render`，然后结束回合。新的交互会作为合并后的通知自动投递；当 Agent 空闲时，每条通知都会开启一个新的回合，Agent 可以响应或再次调用 `gpp_render`。只有 Agent 明确需要在当前回合内阻塞等待交互到来时，才使用带 `wait_ms` 的 `gpp_events`。自动唤醒投递是尽力而为；如果回合被取消或通知无法投递，已存储的事件轨迹仍然是最终依据。

## 应用文档与启动技能

应用可以作为单个 Markdown 文档分享，放入 DSH 工作区。GPP 应用文档以 YAML 前置元数据开头：

```yaml
---
gpp-app: true
app-id: survey-app
app-name: 调查问卷应用
app-title: 调查问卷
app-version: "1.3"
app-icon: "📋"
app-color: "#2f6fed"
app-summary: "5 种调查模板，支持跳过、补答和历史答卷"
app-order: 10
---
```

文档还会在 `<!-- gpp-runtime-html:start -->` 和 `<!-- gpp-runtime-html:end -->` 之间嵌入可运行基线 HTML。运行期数据可以在该 HTML 中用 `/*__GPP_DATA_START__:key*/default/*__GPP_DATA_END__:key*/` 块标记。

插件会在运行时注册面向模型的 `gpp-apps` 技能。当用户说“启动GPP”“打开GPP”“进入GPP”“回到GPP主屏”“启动xxx应用”“执行应用 xxx”“运行xxx应用”或“打开xxx应用”时，该技能会引导 Agent 启动 GPP 或启动匹配的应用。Agent 可以调用 `gpp_start` 打开主屏、调用 `gpp_list_apps` 查看应用列表，并使用应用 id/名称和一个小型 `replacements` 对象调用 `gpp_open_app`。HTML 由 Host 从文件读取，而不是由模型重新生成。文档级的应用数据和可执行任务清单语义保留在应用文档中。文档中保存的视图 ID 是本地引用，不能在不同会话之间移植；分享的文档会在接收环境中执行，并生成自己的视图。完整工作流、元数据规则、快速启动标记以及可选的数据分享方式记录在 [apps/README.md](apps/README.md)。

## 生成界面的约定

生成的页面会加载到带有 `sandbox="allow-scripts allow-forms"` 的 iframe 中。它无法读取 DSH 页面、其存储或其已认证的 API 响应。浏览器存储（`localStorage`、`sessionStorage`、cookie）、`alert`/`confirm`/`prompt`、弹窗、下载和顶层导航均不可用。页面是自包含的：相对资源 URL 会相对于 DSH 页面而不是生成的文档解析，因此外部资源应使用绝对 URL 或 data URL。

注入的桥提供 `window.gpp.emit(name, data)` 用于应用级事件；`window.viewworker.emit` 继续作为现有生成页面的兼容别名。这些事件会以 `type: "custom"`、给定名称和受限 JSON 值到达 Agent。自动事件使用这些类型：`click`、`input`、`change`、`focus`、`submit`、`scroll`、`gesture` 和 `custom`。密码字段的值会被脱敏。输入值会被截断，输入事件按字段防抖，滚动事件会被节流。在点击、变更、焦点、提交、页面隐藏或自定义事件之前，会先刷新待处理的输入，以保持记录的事件顺序可读。只在响应用户操作或一次性主动提示时调用 `emit`；在每次加载或更新时调用可能让自动唤醒触发一次渲染，而渲染又发出事件，从而形成循环。由于焦点和滚动也会被捕获，自动聚焦输入框或滚动页面本身也可能唤醒 Agent。

桥还提供 `window.gpp.onCommand(handler)`，让页面接受由 `gpp_command` 发送的结构化命令；`window.viewworker.onCommand` 仍然是兼容别名。处理函数在沙箱页面中同步运行，接收命令对象。其返回值会成为 `gpp-command-result` 事件中的 `data.result`；抛出的错误会变成 `ok:false`，错误消息位于 `data.error`。再次注册处理函数会替换之前的处理函数。桥在页面生命周期内会忽略同一命令 id 的重复投递。发送给其他视图或超过时效窗口的命令会被忽略。需要聊天驱动操作的应用应校验命令，复用正常的 UI 状态转换和校验，并返回一个小型可 JSON 序列化的摘要。处理函数不得在页面加载时发送应用级事件。

点击事件包含元素本地坐标（`localX`、`localY`）和目标显示尺寸；当目标是 canvas 时，还包含 canvas 固有尺寸。这样 Agent 可以把点击映射到它生成的界面上。

当主指针在 `canvas`、`svg` 或带有 `data-gpp-gesture` 属性的元素上按下时，指针拖动会变成 `gesture` 事件；旧的 `data-viewworker-gesture` 属性仍可识别。桥最多以 80 个点采样路径，坐标相对于该表面，并报告目标显示尺寸、canvas 固有尺寸、路径边界、指针类型和持续时间。手势在指针释放或取消时发出。它不会阻止页面自己的指针处理函数运行，也不会记录未按下时的悬停。对于由普通元素构建的视觉交互表面，请在其容器上添加 `data-gpp-gesture`，这样圈选、拖动和选择手势会带有可解释的路径。页面自己的 `window.gpp.emit` 事件仍然是提供语义标签、颜色和值的地方。

界面透传层报告交互几何信息，而不是截图或 canvas 像素。由于界面是 Agent 生成的，Agent 可以把本地坐标映射到它创建的元素上。如果页面需要让 Agent 知道几何信息之外的值，还应通过 `window.gpp.emit` 发送这些值。

## 存储与生命周期

视图及其事件轨迹存储在 `$DSH_HOME/gpp/views/<viewId>/` 下：

- `meta.json`：标题、所属会话、HTML、时间戳，以及可选的 GPP 应用或主屏元数据。
- `events.jsonl`：每行一个记录的事件。

GPP 迁移后的首次启动中，Host 会把 `$DSH_HOME/viewworker` 复制到 `$DSH_HOME/gpp`，不会覆盖新位置已存在的文件，并在那里写入 `.gpp-storage-migrated`。旧目录保留在原处作为可恢复备份。这会把视图历史以及问卷答卷等应用数据一并复制到 GPP 存储根目录。

当前界面由 `viewworker` 会话投影承载，因此页面刷新或 Host 重启后 GPP 标签页和打开器仍然存在，无需重放 HTML。第二个投影 `viewworkerControl` 传递一次性的打开/关闭请求；客户端按命令 id 每个命令只应用一次，并忽略过期请求。`viewworkerCommand` 投影通过 `postMessage` 把 `gpp_command` 发送的一次性结构化命令投递到已挂载的实时页面；它绝不会重新加载 iframe。界面本身在标签页挂载时从 Host 获取。标签页头部的交互计数在视图加载时以及每批事件被接受后从 Host 读取；界面打开器只显示标题。单个视图最多接受 10000 个事件和 2 MiB 的 HTML。当浏览器无法连接 Host 时，事件批次会重试。

GPP 标签页始终显示当前会话的当前界面。新的渲染，或者显式打开另一个界面，会原地替换它的完整文档，从而重置页面本地状态，例如输入值、焦点、滚动位置和定时器。打开当前界面和关闭标签页不会重新加载它。关闭后界面仍是当前界面，所以界面打开器仍然可用。旧视图仍保留在存储中，可通过其标识符访问，但没有专门的历史界面。

## 安全与限制

- 界面是不可信的 Agent 生成内容。沙箱阻止同源访问、浏览器存储、模态对话框、顶层导航、弹窗和下载。
- 提供视图 HTML 和接收事件的端点属于已认证的 `/api` 通道。只有经过认证的所属连接才能访问它们。
- 视图端点会添加严格的 `Content-Security-Policy: sandbox; default-src 'none'; ...` 头，因此直接导航到该 URL 不能运行生成的脚本或嵌入页面。在标签页内，生成页面的脚本会在沙箱 iframe 中运行，并且可以发起网络请求；这些请求不会被捕获。
- 更改主题设置不会自动重新设置生成界面的样式。生成页面可以使用自己的 CSS；标签页和打开器外壳使用 DSH 主题令牌。
- 按下指针之前的悬停不会被记录；生成的页面把 iframe 导航离开后，后续交互不会被捕获。表单提交会被记录，但表单导航到的页面不在捕获流程内。
- 标签页头部的交互计数由 Host 确认：它从视图已存储的数量初始化，并在事件批次被接受后更新。界面打开器只显示标题，不显示数量。
- `gpp_command` 只能指向所属会话的当前界面。投递是单向的：页面决定是否接受命令，其处理函数在页面脚本相同的沙箱限制下执行。命令结果作为普通自定义事件记录，因此会共享事件大小和数量限制。

## 许可证

MIT。参见 [LICENSE](LICENSE)。
