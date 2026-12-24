# GPP 设计与迁移计划

> GPP = Genuine People Personalities  
> 对这个项目来说：**GPP 是系统层，ViewWorker 是界面透传组件，一份应用文档就是一份可执行任务清单。**

## 1. 目标形态

- **GPP** 是基于 AI 的应用系统。
- 启动 GPP 后，显示类似移动操作系统的主屏：概览屏、可水平滑动的应用屏、页面指示器、底部 dock、时钟、日期和系统品牌；主屏和应用统一位于 GPP 标签页的圆角设备边框内。
- 每个 GPP 应用是一份 Markdown 应用文档，也就是一份可执行任务清单；同时可以携带内嵌的可运行界面。
- GPP 应用以图标形式陈列在主屏上：
  - 用户点击图标时，主屏发出 `gpp-open-app` 事件，由 AI 用 `gpp_open_app` 打开对应应用；
  - 用户也可以直接在对话中让 AI 启动应用。
- ViewWorker 继续作为底层界面透传：渲染 HTML、采集交互、转发命令、在会话中唤醒 Agent。

## 2. 已落地的第一阶段

第一阶段的改动位于本地 `gpp` 分支：

- 新增 GPP 主屏资源 [system/gpp-home.md](system/gpp-home.md)：
  - 响应式、深色/浅色外观；
  - 时钟、日期、GPP 品牌和 `Genuine People Personalities` 标语；
  - 概览屏与应用屏；应用每页最多 8 个，支持滑动、页面指示器和方向键切换；
  - 应用图标网格，显示应用图标、标题、颜色；
  - 底部固定 dock，显示排序靠前的应用图标，支持从 dock 直接启动应用；
  - 点击图标只产生一次 `gpp-open-app` 事件，不在加载时发送事件。
- 新增三个 GPP 系统工具：
  - `gpp_start`：发现应用并打开 GPP 主屏；
  - `gpp_list_apps`：列出当前工作区和内置的 GPP 应用；
  - `gpp_open_app`：按 ID、名称、标题或文件名打开 GPP 应用，可注入运行数据。
- 新增运行时技能 `gpp-apps`，覆盖“启动GPP”、启动应用和点击主屏图标后的启动流程。
- 应用文档开始使用新的元数据：
  - `gpp-app: true`
  - `app-icon`
  - `app-color`
  - `app-summary`
  - `app-order`
  - 旧文档的 `viewworker-app: true` 仍然兼容。
- 界面桥增加 `window.gpp`，并保留 `window.viewworker` 作为旧页面别名。
- 右侧 ViewWorker 标签页/打开器的显示名改为 **GPP**，插件描述改为 GPP 系统说明。
- 插件版本提升到 `2.1.0`。

插件市场提交已更新为 `dsh-gpp`，`v2.1.0` 发布后现有 PR 仍使用 `latest/download/gpp.tgz`，并需通过仓库 24 小时年龄门槛后等待维护者合并。

ViewWorker 作为界面透传层，仍保留少量内部传输标识：会话投影键（`viewworker`、`viewworkerControl`、`viewworkerCommand`）、右侧标签页 ID/kind、会话控制存储键、传输路由，以及桥脚本自身的属性标记。这些标识不面向用户，保留它们可以让既有会话、旧视图和已生成页面继续工作。GPP 的包、仓库、工具、应用元数据、存储根目录、运行时/数据标记、桥 API 和文档已经以 GPP 为主。

## 3. 迁移原则

- **先兼容，再改名**：保留旧接口、旧元数据、旧存储和旧桥名作为别名，避免现有应用和已有答卷失效。
- **ViewWorker 透传层不消失**：GPP 需要的是系统层和产品层；底层渲染、交互事件、命令投递能力继续复用。
- **应用文档是任务清单**：本次不为每个应用再建一套重复的任务定义；应用文档本身就是执行依据。
- **旧视图 ID 不迁移**：视图 ID 属于会话环境；GPP 迁移后重新打开应用即可产生新的视图。

## 4. 后续阶段

### 阶段 2：工具的彻底改名与兼容别名（已完成）

- 主工具名已改为 `gpp_*`：
  - `gpp_render`
  - `gpp_render_app`
  - `gpp_events`
  - `gpp_open`
  - `gpp_close`
  - `gpp_command`
- `viewworker_*` 保留为兼容别名，并在工具描述中标记为旧名。
- Agent 技能、自动唤醒文字、README 和工具输出文本已同步为 GPP 名称。
- projection guard 已同时接受新旧工具名，当前视图/控制/命令投影均可正常工作。
- 新增可重复运行的测试入口：`node test/gpp.test.cjs`。

### 阶段 3：存储和状态的 GPP 迁移（已完成）

- 已将存储根目录迁移为 `$DSH_HOME/gpp`。插件启动时会把 `$DSH_HOME/viewworker` 复制到新目录，不覆盖新目录中已存在的文件，并写入 `.gpp-storage-migrated` 标记；旧目录保留为备份。
- 应用文档中的 `$DSH_HOME/gpp/app-data/...` 路径已更新；已有问卷答卷和画作数据会随整个目录复制迁移。
- 新应用文档使用 `<!-- gpp-runtime-html:start/end -->` 和 `/*__GPP_DATA_START__:key*/.../*__GPP_DATA_END__:key*/`；宿主的标记解析同时兼容旧的 `viewworker-runtime-html` 和 `__VIEWWORKER_DATA_*` 标记。
- 页面桥以 `window.gpp` 为主，`window.viewworker` 保留为兼容别名；手势面优先使用 `data-gpp-gesture`，旧 `data-viewworker-gesture` 仍兼容。
- 命令回执事件改为 `gpp-command-result`，相关技能、工具说明和文档已同步。
- 会话投影键、标签页内部 ID/kind、控制存储键和传输路由作为 ViewWorker 透传层的内部标识保留；GPP 的存储根目录、运行时/数据标记、桥 API、命令结果事件和面向用户的元数据已完成迁移。

### 阶段 4：项目、包和仓库的改名（已完成）

实际使用的公开标识：

- GitHub 仓库：`fotianmoyin/dsh-gpp`（已由 `dsh-viewworker` 改名；GitHub 会重定向旧地址）
- npm/包名：`dsh-gpp`
- 插件补丁行：id 为 `gpp`，模块名为 `dsh-gpp`
- 客户端模块 ID：`dsh-gpp`
- 本地 profile 依赖：`dsh-gpp: link:D:/projects/harness/ViewWorker`

已完成：

- `package.json` 的包名、仓库、主页和问题地址。
- `cordis.patch.yml` 的补丁行。
- `client.js` 的客户端模块 ID。
- 本地 DSH profile 的旧 `@local/viewworker` bundle 已移除，新 `dsh-gpp` bundle 已安装并启用。
- 页面运行时标记/数据标记的新旧兼容，以及应用文档中的桥 API 名称。

迁移过程中，本机 `plugin_manager` 的 pnpm 子进程因 Electron Node 的证书库缺少系统根证书而无法访问 registry。最终通过 DSH CLI（`dsh plugin --profile desktop add <目录>`）并给该命令设置 `NODE_OPTIONS=--use-system-ca` 完成本地 profile 迁移。这属于运行环境问题，不影响包内容。

### 阶段 5：发布和插件市场（进行中）

- [x] 发布 `v2.0.0` tag 和 GitHub Release；资产名为 `gpp.tgz`，SHA-256 为 `10E106CF4060109F07B6B97BEB19203D475644004438C2FD6F60878F1B0E7169`。
- [x] 发布 `v2.1.0` tag 和 GitHub Release；包含画板首页、保存图片、最新 GPP 主屏/设备边框、问卷模板和标语更新。
- [x] README 安装地址更新为 `https://github.com/fotianmoyin/dsh-gpp/releases/latest/download/gpp.tgz`。
- [x] 现有插件市场提交 `awesome-dsh-plugin#25764` 已更新：标题、正文、条目文件 `data/plugins/fotianmoyin__dsh-gpp.yml`、仓库 URL 和 tarball URL 均指向 GPP。PR 相对 base 只新增一个条目文件。
- [ ] PR 的仓库年龄门槛：仓库创建于 `2026-12-23T06:55:16Z`，24 小时门槛为 `2026-12-24T06:55:16Z`（Asia/Shanghai 14:55）。当前 PR 检查仍在运行，年龄门槛通过前不会合并。
- [x] 干净 profile 验证（`v2.0.0`）：在临时 web profile 中从 Release URL 安装成功，得到 `dsh-gpp@2.0.0`，`dsh --dump-config` 中出现 `id: gpp` / `name: dsh-gpp`。临时 profile 已删除，验证不依赖本地 link；`v2.1.0` 沿用同一 tarball 结构和安装地址。

## 5. 验收标准（最终）

- 用户说“启动GPP”或调用 `gpp_start` 后，能在 DSH 右侧看到 OS 风格主屏。
- 主屏至少显示调查问卷和 AI 画板两个 GPP 应用；工作区里的其他 GPP 应用也能自动出现。
- 点击主屏图标能触发启动流程，并看到对应应用；用户也可以用 AI 直接启动任意应用。
- 包名、仓库名、主要工具名、元数据和文档以 GPP 为主；旧的 `viewworker_*` 名称与旧应用文档仍能通过兼容层工作。
- 已有应用数据（例如问卷答卷）在迁移后仍可被对应应用读取。
- 插件市场条目能从新仓库/新版本安装 GPP。
