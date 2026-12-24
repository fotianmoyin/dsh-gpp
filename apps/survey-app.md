---
gpp-app: true
app-id: survey-app
app-name: 调查问卷应用
app-title: 调查问卷
app-version: "1.4"
app-icon: "📋"
app-color: "#2f6fed"
app-summary: "5 种调查模板，支持跳过、补答和历史答卷"
app-order: 10
---

# 调查问卷应用

> 应用 ID：survey-app
> 文档版本：1.4
> 保存时间：2026-12-23
> 更新时间：2026-12-24
> 界面标题：调查问卷
> 保存时基线视图：无（首次执行时创建）
> 首次执行视图：vw_569a4272-9ce1-4302-9670-905cb403f11a

## 0. 快速启动

- 启动或执行本应用时，使用 `gpp_open_app`（app 传应用名、标题、ID 或文件名）读取本文档末尾内嵌的可运行基线 HTML；底层的 `gpp_render_app` 仍可使用。不要重新生成或手工复制整份 HTML 到工具参数中。
- 启动数据通过 `replacements` 注入：`responses` 是 `$DSH_HOME/gpp/app-data/survey-app/responses/` 下全部合法答卷对象组成的数组；`flash` 是首页提示对象（例如 `{ "kind": "success", "text": "..." }`）或 `null`。5 种调查模板随基线提供，不需要注入。
- 不提供 `replacements` 时，基线默认使用 `responses: []` 和 `flash: null`。提交答卷后需要重新渲染首页时，使用同一个 `view_id` 再次调用 `gpp_open_app`，并传入包含新答卷的 `responses` 与提示 `flash`。
- 普通输入、点击、焦点和滚动仍按第 5.6 节处理，不得触发重绘。首页的“开始填写”按钮会按所选调查直接进入答题页；聊天中的 `start-new` 可用可选 `surveyId` 选择调查。
- 用户可以在聊天中要求操作界面。Agent 用 `gpp_command` 向当前实时视图发送第 5.7 节约定的结构化命令；基线通过 `window.gpp.onCommand` 处理（旧页面使用 `window.viewworker` 别名），并以 `gpp-command-result` 事件回执。聊天操作不重绘页面，也不丢失当前草稿。

## 1. 应用目标

- 创建一个多模板调查问卷应用，内置客户满意度、产品体验、员工满意度、活动反馈和客户服务回访 5 种调查，用于收集不同类型的反馈。
- 首页以卡片形式展示调查模板和已保存答卷，方便选择要填写的调查。
- 答题页面每次只显示一个题目，避免一次性构建全部题目的界面；这样初始加载和切换题目更轻量。
- 用户可以暂时跳过当前题目，先回答后面的题目，之后再补答。
- 最终提交前必须完成全部题目；所有未作答题都补答完后，才能进入独立的提交确认页面。
- 每份成功提交的答卷保存为一个独立的 JSON 文件。
- 每次执行应用时，可以查看已经保存的答卷，也可以从首页选择任意一种调查开始新的答卷。
- 页面必须通过 GPP 展示；页面本身不能直接读写磁盘，持久化由 agent 完成。

## 2. 当前基线（初始状态）

- 应用启动后默认进入**首页**。
- 首页展示 5 种调查模板卡片、当前已保存的全部答卷，以及每张卡片的“开始填写”入口。
- 首页从持久化数据目录读取答卷；如果目录不存在或没有答卷文件，就显示“已作答问卷”的空状态，调查模板卡片仍然可用。
- 内置 5 种调查模板，题目定义见第 3 节；首页卡片显示标题、说明、题数和该调查的已保存答卷数量。
- 初始页面只构建首页；不预先创建所有题目的题目卡片。用户选择某份调查并点击“开始填写”后，答题页只构建该调查的当前题目。
- 所有题目默认都是必答题。没有已选答案、没有预填值、没有默认选项。
- 未提交的答题内容只存在于当前页面的内存中，不写入 JSON 文件；未提交的答卷不作为已保存答卷显示。
- 页面加载时不能主动发送事件。

## 3. 问卷内容

- 应用内置 5 种调查模板；模板定义随可运行基线提供，不通过 `replacements` 注入。
- 所有调查的题目都是必答题；题目 ID 只在各自调查内唯一。
- 模板列表：

| surveyId | 版本 | 标题 | 题数 | 图标 | 强调色 | 说明 |
| --- | --- | --- | --- | --- | --- | --- |
| `customer-satisfaction` | 1 | 客户满意度调查 | 10 | 📊 | `#2f6fed` | 10 道题，了解使用情况、总体满意度和继续使用意愿。 |
| `product-experience` | 1 | 产品体验反馈 | 5 | 🧪 | `#e26d3c` | 了解最常使用的功能、整体体验和改进期望。 |
| `employee-satisfaction` | 1 | 员工满意度调查 | 6 | 👥 | `#7a5cff` | 了解团队氛围、成长空间和工作体验。 |
| `event-feedback` | 1 | 活动反馈调查 | 5 | 🎉 | `#0f9d8a` | 收集对活动组织、内容和后续活动的反馈。 |
| `service-followup` | 1 | 客户服务回访 | 5 | 💬 | `#d9467f` | 回访最近一次客户服务体验和问题解决情况。 |

### 3.1 客户满意度调查（`customer-satisfaction`）

- 说明：10 道题，了解使用情况、总体满意度和继续使用意愿。
- 题目如下，全部为必答：

| 题目 ID | 题目 | 类型 | 选项 / 范围 |
| --- | --- | --- | --- |
| q1 | 您使用本产品/服务的时间 | single | 少于1个月；1-6个月；6-12个月；1年以上 |
| q2 | 您使用本产品/服务的频率 | single | 每天；每周数次；每月数次；很少使用 |
| q3 | 您对产品/服务的总体满意度 | rating | 1-5（1 = 非常不满意，5 = 非常满意） |
| q4 | 您对产品质量的评价 | rating | 1-5（1 = 非常差，5 = 非常好） |
| q5 | 您对客户服务/支持的评价 | rating | 1-5（1 = 非常差，5 = 非常好） |
| q6 | 您最满意的方面（可多选） | multi | 功能；价格；易用性；性能；客户服务；其他 |
| q7 | 您认为最需要改进的方面（可多选） | multi | 功能；价格；易用性；性能；客户服务；其他 |
| q8 | 您向朋友或同事推荐我们的可能性（0-10） | nps | 0-10 的整数 |
| q9 | 您未来继续使用或续费的可能性 | single | 非常有可能；比较有可能；不确定；不太可能；非常不可能 |
| q10 | 其他建议或反馈 | textarea | 多行文本；如无建议可填写“无” |

### 3.2 产品体验反馈（`product-experience`）

| 题目 ID | 题目 | 类型 | 选项 / 范围 |
| --- | --- | --- | --- |
| q1 | 你最常使用哪项功能？ | single | AI 画板；调查问卷；文件预览；其他 |
| q2 | 你对整体使用体验的满意度 | rating | 1-5（1 = 非常不满意，5 = 非常满意） |
| q3 | 你觉得上手难度如何？ | rating | 1-5（1 = 非常困难，5 = 非常容易） |
| q4 | 你喜欢哪些方面？（可多选） | multi | 界面设计；功能实用；操作简单；AI 能力；响应速度；稳定性；其他 |
| q5 | 你希望我们优先改进什么？ | textarea | 多行文本 |

### 3.3 员工满意度调查（`employee-satisfaction`）

| 题目 ID | 题目 | 类型 | 选项 / 范围 |
| --- | --- | --- | --- |
| q1 | 你在当前团队工作多久了？ | single | 少于3个月；3-6个月；6-12个月；1年以上 |
| q2 | 你对团队氛围的满意度 | rating | 1-5（1 = 非常不满意，5 = 非常满意） |
| q3 | 你对工作与生活平衡的满意度 | rating | 1-5（1 = 非常不满意，5 = 非常满意） |
| q4 | 你对成长与学习机会的满意度 | rating | 1-5（1 = 非常不满意，5 = 非常满意） |
| q5 | 哪些因素让你愿意继续留在团队？（可多选） | multi | 团队伙伴；工作内容；成长空间；薪酬福利；公司文化；其他 |
| q6 | 你对团队或公司的其他建议 | textarea | 多行文本 |

### 3.4 活动反馈调查（`event-feedback`）

| 题目 ID | 题目 | 类型 | 选项 / 范围 |
| --- | --- | --- | --- |
| q1 | 你是通过什么渠道了解到本次活动的？ | single | 朋友推荐；社交媒体；官方通知；现场路过；其他 |
| q2 | 你对活动整体组织的满意度 | rating | 1-5（1 = 非常不满意，5 = 非常满意） |
| q3 | 你最喜欢活动的哪个环节？（可多选） | multi | 主题分享；互动环节；自由交流；场地氛围；礼品物料 |
| q4 | 你向朋友推荐这类活动的可能性（0-10） | nps | 0-10 的整数 |
| q5 | 未来希望增加哪些活动？ | textarea | 多行文本 |

### 3.5 客户服务回访（`service-followup`）

| 题目 ID | 题目 | 类型 | 选项 / 范围 |
| --- | --- | --- | --- |
| q1 | 你本次联系客服的问题类型 | single | 使用问题；账号与登录；账单与费用；功能建议；其他 |
| q2 | 你的问题是否得到解决？ | single | 已解决；部分解决；未解决；还在处理 |
| q3 | 你对客服响应速度的满意度 | rating | 1-5（1 = 非常不满意，5 = 非常满意） |
| q4 | 你对客服服务态度的满意度 | rating | 1-5（1 = 非常不满意，5 = 非常满意） |
| q5 | 还有什么想补充的？ | textarea | 多行文本 |

- 类型含义：
  - `single`：单选，只能选择一个选项。
  - `multi`：多选，至少选择一个选项。
  - `rating`：1-5 的离散评分，必须明确选择一个分值。
  - `nps`：0-10 的整数评分。
  - `textarea`：多行文本，去除首尾空白后不能为空。
- 页面不能给评分题预选默认分值，否则未作答的题会被误判为已作答。
- 部分评分题和 NPS 题带 `summaryLabel`，用于首页答卷摘要；摘要最多展示前两个带标签的评分结果。

## 4. 界面结构

### 4.1 首页 / 调查模板与已作答问卷

- 页面标题：`问卷中心`。
- 顶部显示 `5 种调查 · N 份已保存`。
- 首页首先以卡片网格展示 5 种调查模板。每张卡片至少显示：
  - 调查图标和强调色；
  - 调查标题、说明；
  - 题目数量；
  - 该调查已保存的答卷数量；
  - “开始填写”按钮。
- 已作答问卷列表按提交时间从新到旧排序。
- 列表每一项至少显示：
  - 所属调查标题（如“客户满意度调查”）；
  - 提交时间（按用户本地时间可读显示）；
  - 答卷标识（responseId，可截断显示）；
  - 评分摘要（有 `summaryLabel` 的评分题，最多两项）；
  - 选项“查看”。
- 没有已保存答卷时，“已作答问卷”区域显示空状态，例如“还没有已作答的问卷”；调查模板卡片仍然可用。
- 数据文件损坏或无法读取时，跳过该文件并显示非阻断的警告，不影响开始新答卷。

### 4.2 答题页（一页一题）

- 每次只显示一个题目，不显示全部题目列表，也不使用需要一次性渲染所有题目的题号导航。
- 顶部显示当前调查的标题和说明。
- 顶部显示：
  - “← 返回首页”；
  - 进度文字，例如“第 2 / 10 题 · 已答 4 / 10”，以及对应的进度条（题数按当前调查计算）。
- 页面显示当前题目的题号、题型、必答标记、当前作答状态（已作答 / 未作答）、题目和输入控件。
- 每道题必须有明确的题目标签和可访问的输入控件：
  - 单选题使用单选按钮；
  - 多选题使用复选框；
  - 1-5 评分题和 0-10 推荐度题使用明确的离散按钮/单选选项，不使用默认有值的滑块；
  - 文本题使用多行文本框。
- 答题页不包含最终“提交问卷”按钮。
- 导航按钮：
  - 首次作答阶段：有上一题时显示“← 上一题”；当前题已作答时主按钮为“下一题”，未作答时为“跳过”；最后一题根据未作答情况显示“查看并提交”“检查未答题”或“必须作答”。
  - 补答阶段：不显示“上一题”；还有多道未答题时可在未答题之间跳过，最后只剩当前这一道未答题时，跳过不可用，主按钮显示“必须作答”。
  - 只有全部题目已作答后，主按钮才显示“查看并提交”，并进入提交确认页。
- 当前题目的作答内容只更新页面内存；切换到其他题目时，之前题目的答案必须保留，并在返回时恢复选中状态。
- 答题页可显示提示，说明可以跳过题目，但最后必须补答全部未作答题目。

### 4.3 提交确认页

- 只有当前调查的全部题目都已作答后，才能进入提交确认页。
- 页面显示当前调查的全部题目和最终答案，供用户确认。
- 顶部和底部提供“返回修改”；返回后回到第 1 题，已填写的答案保留，仍可逐题修改。
- 提供“提交问卷”按钮；点击时再次校验全部题目。
- 有题目未作答时不得发送 `survey-submit`，也不得显示提交成功；应返回补答流程。
- 提交后页面显示“答卷已提交，正在保存”，并禁用重复提交。

### 4.4 答卷查看页

- 从首页的“查看”进入，只读显示一份已保存答卷。
- 显示所属调查标题、提交时间、responseId，以及该答卷包含的全部题目和答案。
- 提供“返回首页”按钮。
- 已提交的答卷不能编辑或再次提交。

### 4.5 视觉与无障碍

- 使用卡片式浅色/暗色页面风格，调查模板卡片在首页形成清晰的网格；内容区域最大宽度适合阅读，移动端可正常滚动。
- 页面不得依赖外部资源，必须完全自包含并适配 GPP 沙箱。
- 所有输入控件都要有 label；单选/多选组应有分组含义；进度和校验错误使用可被辅助技术读取的状态文本。
- 切换题目后，页面回到顶部。返回首页或放弃当前答卷时，如果已有未提交内容，必须使用页面内确认层，不能使用浏览器原生 `confirm`。

## 5. 操作与行为

### 5.1 开始新答卷

- 用户点击某张调查卡片的“开始填写”后，进入该调查空白答卷的第 1 题；聊天中可用 `start-new` 的 `surveyId` 指定调查，未指定时默认开始客户满意度调查。
- 新答卷不预填任何答案，所有题目标记为未作答。
- 页面进入答题模式后，不自动触发提交或保存事件。

### 5.2 逐题作答、跳过和上一题

- 答题页按题目顺序推进，但用户不必按顺序完成：当前题未作答时点击“跳过”，可先进入下一题；之后可以补答。
- 当前题已作答时，主按钮为“下一题”；在首次作答阶段，如果不在第一题，会显示“上一题”用于返回修改。
- 跳到后面的题目不会丢失前面已经作答的答案；返回前面的题目时，答案和控件选中状态必须恢复。
- 在最后一题：
  - 如果全部题目已作答，主按钮为“查看并提交”，进入提交确认页；
  - 如果当前题已作答但仍有其他未作答题，主按钮为“检查未答题”，进入补答阶段；
  - 如果当前题未作答且还有其他未作答题，主按钮为“跳过”，进入补答阶段；
  - 如果当前题是唯一未作答题，主按钮为“必须作答”且不可点击；用户必须先完成此题。
- 用户不能通过“跳过”直接进入提交确认页。

### 5.3 补答流程

- 首次作答阶段结束或最后一题无法直接进入提交页时，如果存在未作答题，进入补答阶段。
- 补答阶段在页面顶部显示未作答数量，例如“还有 3 题未作答，必须全部作答后才能进入提交页面。”
- 补答阶段仍然每页只显示一个题目，并按题目原顺序从第一道未作答题开始。
- 如果当前未作答题已作答，主按钮为“下一题”，进入下一道仍未作答的题目；如果没有其他未作答题，则显示“查看并提交”。
- 如果还有多道未作答题，用户可以在未作答题目之间点击“跳过”；但如果当前题目是最后一道未作答题，跳过不能继续，必须作答。
- 补答阶段没有“上一题”；用户完成全部补答后，通过“查看并提交”进入提交确认页。
- 只要还有未作答题，页面就不能进入提交确认页，也不能发送 `survey-submit`。

### 5.4 提交确认与提交

1. 用户点击“查看并提交”进入提交确认页；进入前必须满足当前调查的全部题目已作答。
2. 提交确认页构造完整的答卷对象，包含当前调查的全部题目和最终答案，并携带该调查的 `surveyId`、`surveyTitle` 和 `surveyVersion`。
3. 提交确认页为本次答卷生成唯一的 `responseId`（例如 UUID）和 `submittedAt`（ISO 8601 UTC 时间）。
4. 用户点击“提交问卷”时，页面再次校验当前调查的全部题目。
5. 校验通过后，页面调用 `window.gpp.emit('survey-submit', response)`。
6. 发送后，页面停止允许再次提交同一份答卷，并显示“答卷已提交，正在保存”的状态。
7. Agent 收到 `survey-submit` 后，校验数据、保存 JSON，并重新渲染应用首页，展示更新后的已保存答卷列表和保存成功提示。
8. 只有 agent 成功写入 JSON 后，才算保存完成；如果写入失败，agent 必须通过界面说明失败，不能显示成功保存的状态。

### 5.5 查看已保存答卷

- 打开应用时，agent 读取持久化目录中的所有有效 JSON 文件，把数据注入页面。
- 页面显示列表；点击“查看”打开只读详情。
- 列表和详情都不依赖网络请求，也不使用浏览器存储。

### 5.6 普通交互的 agent 处理

- GPP 会为输入、焦点、点击、变化、滚动等交互自动产生事件并唤醒 agent。
- 除了合法的 `survey-submit` 之外，agent 不得因为普通交互事件重新渲染或重置调查问卷页面，否则会丢失正在填写的草稿。
- Agent 可以读取或忽略这些事件，但不应改变页面状态。
- 每次执行/重新执行应用时，页面都必须从 JSON 数据目录重新加载已保存答卷。
- 因为答题页每次只构建当前题目，agent 重新渲染时应保持这一实现方式，不能退回到一次性构建全部题目的界面。

### 5.7 聊天操作

- 用户可以在聊天中要求操作当前问卷页面（例如“选2”“下一题”“提交”）。Agent 把自然语言意图转换为下面的结构化命令，用 `gpp_command` 发送给当前视图，不重绘页面。
- 页面启动时通过 `window.gpp.onCommand(runAgentCommand)` 注册命令处理器。命令复用与手动点击相同的状态和校验逻辑，不绕过必答校验、提交确认或 `survey-submit` 校验。
- 每条命令产生一条自定义事件 `gpp-command-result`：`data.commandId` 标识命令，`data.ok` 表示页面是否接受，`data.error` 是中文拒绝原因，`data.result` 含 `message`、`answer` 或 `state`。`data.result.state` 汇总当前 `view`、`phase`、`index`、`surveyId`、`surveyTitle`、`questionId`、`answered`、`total`、`submitted`。

| 命令 type | 其他字段 | 行为 |
| --- | --- | --- |
| start-new | surveyId（可选） | 在首页开始一份空白新答卷。未指定 surveyId 时默认使用 customer-satisfaction；可用值为 5 种调查的 surveyId |
| answer | option 或 value | 为当前题目作答。option 是 1 起的选项序号：单选题按选项顺序，评分题和 NPS 题按从最小值起的序号，多选题切换该选项，文本题不可用。value 是精确答案：单选题为选项文本，评分题和 NPS 题为数值，多选题为选项文本数组，文本题为字符串（也可用 text 表示文本） |
| next（或 skip） | — | 触发当前主按钮（下一题、跳过、检查未答题或查看并提交）；主按钮不可用时拒绝 |
| previous（或 prev） | — | 返回上一题；仅首次作答阶段可用 |
| review | — | 尝试进入提交确认页；有未作答题时进入补答流程 |
| submit | — | 仅提交确认页可用；等同点击“提交问卷”，校验通过后发出 `survey-submit` |
| edit | — | 在提交确认页返回修改，回到第 1 题 |
| home | — | 返回首页；答题页已有答案时打开页面内离开确认层 |
| confirm-leave / cancel-leave | — | 在离开确认层中确认放弃当前草稿并返回首页，或取消 |
| view-response | responseId | 在首页打开一份已保存答卷的只读详情 |

- 拒绝的命令返回 `ok:false` 和中文 `error`，页面状态与草稿保持不变。
- 命令回执只确认页面已处理操作；页面产生的 click、change、input 等普通交互仍照常采集，也不会因此触发重绘。

## 6. 数据持久化与 JSON 格式

### 6.1 存储位置

- 应用运行数据目录：`$DSH_HOME/gpp/app-data/survey-app/`
- 答卷目录：`$DSH_HOME/gpp/app-data/survey-app/responses/`
- 每份成功提交的答卷保存为一个独立文件：`<responseId>.json`。
- 如果目录不存在，agent 在执行应用或保存答卷时创建。
- 数据文件由 agent 通过文件工具读写；生成页面无权直接访问磁盘。
- 目前只保存最终提交的答卷，不保存未提交草稿。

### 6.2 文件格式

```json
{
  "schemaVersion": 1,
  "appId": "survey-app",
  "surveyId": "customer-satisfaction",
  "surveyTitle": "客户满意度调查",
  "surveyVersion": 1,
  "responseId": "resp_0f2c1a6e-2f53-4c2f-9c73-4a7a54f30f0e",
  "submittedAt": "2026-12-23T05:04:42.000Z",
  "answers": [
    { "questionId": "q1", "question": "您使用本产品/服务的时间", "type": "single", "value": "1-6个月" },
    { "questionId": "q2", "question": "您使用本产品/服务的频率", "type": "single", "value": "每周数次" },
    { "questionId": "q3", "question": "您对产品/服务的总体满意度", "type": "rating", "value": 4 },
    { "questionId": "q4", "question": "您对产品质量的评价", "type": "rating", "value": 4 },
    { "questionId": "q5", "question": "您对客户服务/支持的评价", "type": "rating", "value": 5 },
    { "questionId": "q6", "question": "您最满意的方面（可多选）", "type": "multi", "value": ["功能", "客户服务"] },
    { "questionId": "q7", "question": "您认为最需要改进的方面（可多选）", "type": "multi", "value": ["价格", "性能"] },
    { "questionId": "q8", "question": "您向朋友或同事推荐我们的可能性（0-10）", "type": "nps", "value": 8 },
    { "questionId": "q9", "question": "您未来继续使用或续费的可能性", "type": "single", "value": "比较有可能" },
    { "questionId": "q10", "question": "其他建议或反馈", "type": "textarea", "value": "希望增加数据导出功能。" }
  ]
}
```

### 6.3 JSON 规则

- `answers` 必须恰好包含 q1 至 q10 共 10 项，不能缺失、重复或包含未知题目。
- `single` 的 `value` 是选项文本；`multi` 的 `value` 是选项文本数组；`rating` 是 1-5 的整数；`nps` 是 0-10 的整数；`textarea` 是字符串。
- 每条答案都带上 `question` 文本，让旧答卷在当前问卷文本变化后仍可读。
- Agent 写入文件时应先写临时文件再重命名为最终文件名，避免中途中断产生不完整的 JSON。
- 同一个 `responseId` 只能对应一份答卷；重复收到同一提交事件时按幂等方式处理，不产生重复文件。

### 6.4 读取规则

- 执行应用时，agent 读取 `responses/` 下所有 `*.json` 文件。
- 按 `submittedAt` 从新到旧排序。
- 无法解析或不符合上述结构的文件应跳过，并在页面上显示警告；不能因为一个坏文件让应用无法打开。
- 如果目录不存在或没有文件，首页显示空状态。
- 如果已保存答卷数量很多，应在保证最新答卷可查看的前提下分页；具体分页方式可以在执行时补充说明。

## 7. GPP 数据契约

- 页面加载时不发送事件。
- 页面主动发送的唯一应用级事件是 `survey-submit`，其数据为第 6.2 节定义的完整答卷对象。
- `survey-submit` 必须仅在提交确认页经最后一次校验通过后发送一次；有未作答题时不得发送。
- GPP 自动捕获页面上的 `click`、`input`、`change`、`focus`、`submit`、`scroll`、`gesture`、`custom` 等交互。`survey-submit` 在 GPP 中表现为 `custom` 事件。
- Agent 可以通过 `gpp_events` 读取 `survey-submit` 的完整数据；提交数据只在输入、焦点等普通交互之后发送。
- Agent 收到普通交互事件时不得重建页面；只有收到合法 `survey-submit` 并完成保存后，才重新渲染为首页。
- 页面启动时注册 `window.gpp.onCommand(runAgentCommand)`，接受第 5.7 节的聊天命令；每条命令通过自定义事件 `gpp-command-result` 回执，不改变页面的持久化数据格式。
- 页面不能使用 `localStorage`、`sessionStorage`、Cookies、`alert`/`confirm`、下载或顶层导航；均不依赖它们。
- 页面在加载时只渲染首页；答题时只渲染当前题目的 DOM。重新执行应用时，agent 也应保持这一加载方式。

## 8. 验收标准

- 应用首页展示 5 种调查模板卡片，以及已保存答卷列表；无答卷时，“已作答问卷”显示空状态，但调查卡片仍可使用。每张卡片显示标题、说明、题数、该调查的答卷数和“开始填写”按钮。
- 页面首次加载时只渲染首页，`questionHost` 中没有题目节点；点击某张调查卡片的“开始填写”后，答题页只存在该调查当前一个题目的 DOM。
- 内置 5 种调查，题目 ID、类型、选项和题数分别与第 3 节一致，全部为必答；不同调查的题目互不串用。
- 用户可以跳过当前题先回答后面的题；切换题目后返回，之前的答案仍然保留。
- 最后一题未作答时，若还有其他未作答题可以进入补答；若当前题是唯一未作答题，则必须作答，不能进入提交确认页。
- 补答阶段每页只显示一个未作答题；全部补答完成后才出现“查看并提交”。
- 存在任何未作答题时，不能进入提交确认页；不会发送 `survey-submit`，也不会产生 JSON 文件。
- 当前调查的全部题目作答后进入提交确认页，页面显示全部题目和答案；点击“提交问卷”后发出 `survey-submit`，答卷携带对应的 `surveyId`、`surveyTitle` 和 `surveyVersion`。
- Agent 将答卷保存为一份新的 JSON 文件，文件名使用 `responseId`；JSON 文件包含当前调查的全部答案，结构与第 6.2 节一致。
- 重新执行应用后，刚才保存的答卷出现在已作答列表中，显示所属调查标题，可以打开查看全部题目和答案。
- 从首页任意调查卡片可以开始该调查的空白答卷；新答卷不会继承旧答卷或其他调查的答案。
- 普通输入、点击、焦点等事件不会导致页面被重绘或草稿丢失。
- 数据目录、JSON 文件和页面内容均不依赖网络；应用在 GPP 沙箱内可正常运行。
- 页面保持自包含、响应式，并具备必要的标签与无障碍状态。

## 9. 保存时实现参考

- 首次保存时尚未创建该应用的 GPP 视图；首次执行时创建。
- 首次执行：2026-12-23，GPP 视图 ID：`vw_569a4272-9ce1-4302-9670-905cb403f11a`。
- 首次执行时已创建数据目录 `$DSH_HOME/gpp/app-data/survey-app/responses/`；保存时没有答卷文件，运行时以该目录中的实际文件为准。
- 2026-12-23 的 v1.1 流程调整复用同一个视图，界面改为逐题显示并增加提交确认页。
- 应用文档位置：`apps/survey-app.md`。
- 数据存储约定来自 `apps/README.md`：运行数据存放在 `$DSH_HOME/gpp/app-data/<应用ID>/` 下。
- 重新执行时，应优先使用本文件第 11 节内嵌的可运行基线和当前数据目录，而不是依赖某个旧的视图 HTML 快照或重新生成页面。
- 2026-12-23 的 v1.3 为同一视图加入聊天命令处理器；已打开的旧页面需用更新后的文档经 `gpp_render_app` 重新渲染，才能接受 `gpp_command`。
- v1.4 将单一客户满意度问卷扩展为 5 种调查模板，首页增加调查卡片、每类答卷数量和调查标题；`start-new` 支持可选 `surveyId`。

## 10. 版本记录

- `2026-12-23` v1.0：首次保存调查问卷应用。包含 10 题客户满意度问卷、跳题与乱序作答、提交前全量校验、JSON 答卷存储、已作答答卷查看和开始新答卷。
- `2026-12-23` v1.1：答题流程改为每页只显示一个题目；保留跳过和上一题；在最后一题后进入补答流程，所有未答题补答完成后才进入独立的提交确认页；提交确认页汇总全部答案并执行最终提交。数据格式不变。
- `2026-12-23` v1.2：在文档末尾内嵌可运行基线 HTML 和运行数据注入标记，启动和常规重绘可直接由 `gpp_render_app` 读取，不再需要重新生成整页 HTML。界面需求与数据格式不变。
- `2026-12-23` v1.3：加入聊天操作。基线注册 `window.gpp.onCommand`，支持开始答卷、选择答案、上一题/下一题、提交、返回修改、返回首页和查看答卷等结构化命令，并用 `gpp-command-result` 回执；手动点击与聊天操作共用同一份状态和校验。数据格式不变。
- `2026-12-24` v1.4：新增产品体验反馈、员工满意度调查、活动反馈调查和客户服务回访；首页改为调查卡片网格，显示每类调查的标题、说明、题数和已保存答卷数量；答卷列表和详情显示所属调查；`start-new` 支持可选 `surveyId`。

## 11. 可运行基线（HTML）

- 本节的 HTML 是保存时的可运行界面基线。启动或重绘时由 `gpp_render_app` 直接读取，不需要重新生成。
- 启动数据按第 0 节注入 `responses` 和 `flash`；其余界面与行为以正文需求为准。
- 如果界面需求发生变更，应同步更新本节基线，避免需求与可运行实现不一致。

<!-- gpp-runtime-html:start -->
```html
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>问卷中心</title>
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
    --success: #1f8a5b;
    --success-soft: rgba(31, 138, 91, 0.12);
    --danger: #d13b3f;
    --danger-soft: rgba(209, 59, 63, 0.10);
    --warning: #946200;
    --warning-soft: rgba(148, 98, 0, 0.10);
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
      --success: #65d19a;
      --success-soft: rgba(101, 209, 154, 0.12);
      --danger: #ff7b7f;
      --danger-soft: rgba(255, 123, 127, 0.12);
      --warning: #e6b450;
      --warning-soft: rgba(230, 180, 80, 0.12);
      --shadow: 0 14px 34px rgba(0, 0, 0, 0.32);
    }
  }
  * { box-sizing: border-box; }
  html, body { min-height: 100%; }
  [hidden] { display: none !important; }
  body {
    margin: 0;
    padding: 18px;
    background: var(--bg);
    color: var(--text);
    font: 14px/1.55 "Segoe UI", system-ui, -apple-system, sans-serif;
  }
  button, input, textarea { font: inherit; }
  button:disabled, input:disabled, textarea:disabled { opacity: 0.55; cursor: default; }
  button:focus-visible, input:focus-visible, textarea:focus-visible, .option:focus-within {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .app {
    max-width: 980px;
    margin: 0 auto;
    padding: 22px;
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 18px;
    box-shadow: var(--shadow);
  }
  .app-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
  }
  .eyebrow {
    color: var(--accent);
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.08em;
  }
  h1 { margin: 4px 0 0; font-size: 24px; letter-spacing: -0.02em; }
  h2 { margin: 0; font-size: 18px; letter-spacing: -0.01em; }
  .subtitle { margin: 6px 0 0; color: var(--muted); font-size: 13px; }
  .header-count {
    flex: none;
    padding: 6px 11px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: var(--bg);
    color: var(--muted);
    font-size: 12px;
    white-space: nowrap;
  }
  .view { margin-top: 18px; }
  .flash {
    margin-bottom: 14px;
    padding: 11px 13px;
    border: 1px solid var(--accent);
    border-radius: 12px;
    background: var(--accent-soft);
    color: var(--accent);
  }
  .flash.success { border-color: var(--success); background: var(--success-soft); color: var(--success); }
  .flash.warning { border-color: var(--warning); background: var(--warning-soft); color: var(--warning); }
  .flash.error { border-color: var(--danger); background: var(--danger-soft); color: var(--danger); }
  .home-hero {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
    padding: 16px;
    border: 1px solid var(--border);
    border-radius: 14px;
    background: var(--bg);
  }
  .home-hero p { margin: 4px 0 0; color: var(--muted); font-size: 13px; }
  .survey-grid {
    margin-top: 14px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
    gap: 12px;
  }
  .survey-card {
    --survey-color: var(--accent);
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 16px;
    border: 1px solid var(--border);
    border-top: 3px solid var(--survey-color);
    border-radius: 14px;
    background: var(--card);
  }
  .survey-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .survey-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    border-radius: 12px;
    background: var(--survey-color);
    color: #fff;
    font-size: 20px;
    line-height: 1;
  }
  .survey-card-title { margin: 2px 0 0; font-size: 16px; }
  .survey-card-description { margin: 0; color: var(--muted); font-size: 13px; line-height: 1.55; }
  .survey-card-foot {
    margin-top: auto;
    padding-top: 6px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }
  .survey-card-count { color: var(--muted); font-size: 12px; }
  .survey-card .primary { padding: 7px 11px; font-size: 12px; }
  .section-heading {
    margin-top: 24px;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }
  .section-heading h2 { font-size: 17px; }
  .section-heading p { margin: 4px 0 0; color: var(--muted); font-size: 13px; }
  .primary, .secondary, .ghost, .danger {
    border: 1px solid transparent;
    border-radius: 10px;
    padding: 8px 13px;
    cursor: pointer;
    line-height: 1.35;
  }
  .primary { border-color: var(--accent); background: var(--accent); color: #fff; font-weight: 600; }
  .primary:hover:not(:disabled) { filter: brightness(0.94); }
  .secondary { border-color: var(--border); background: var(--card); color: var(--text); }
  .secondary:hover:not(:disabled) { border-color: var(--accent); color: var(--accent); }
  .ghost { border-color: transparent; background: transparent; color: var(--accent); padding-left: 0; }
  .ghost:hover:not(:disabled) { text-decoration: underline; }
  .danger { border-color: var(--danger); background: var(--danger); color: #fff; }
  .danger:hover:not(:disabled) { filter: brightness(0.94); }
  .empty {
    margin-top: 14px;
    padding: 26px 18px;
    border: 1px dashed var(--border);
    border-radius: 14px;
    background: var(--bg);
    color: var(--muted);
    text-align: center;
  }
  .empty p { margin: 0; }
  .empty-title { color: var(--text); font-weight: 600; margin-bottom: 5px !important; }
  .response-list { display: flex; flex-direction: column; gap: 10px; margin-top: 14px; }
  .response-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
    padding: 14px;
    border: 1px solid var(--border);
    border-radius: 14px;
    background: var(--card);
  }
  .response-main { min-width: 0; }
  .response-title { font-weight: 600; }
  .response-meta { margin-top: 3px; color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
  .mono { font-family: "Cascadia Mono", "Consolas", "Segoe UI Mono", monospace; font-size: 0.95em; }
  .survey-context { margin: 0 0 14px; }
  .survey-context h2 { font-size: 19px; }
  .survey-context p { margin: 5px 0 0; color: var(--muted); font-size: 13px; }
  .survey-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }
  .survey-progress { min-width: 180px; flex: 1 1 220px; }
  .survey-progress > span { display: block; color: var(--muted); font-size: 12px; text-align: right; }
  .progress-track {
    height: 7px;
    margin-top: 5px;
    border-radius: 999px;
    background: var(--bg);
    border: 1px solid var(--border);
    overflow: hidden;
  }
  .progress-fill { height: 100%; width: 0; background: var(--accent); transition: width 160ms ease; }
  .survey-note { margin: 10px 0 0; color: var(--muted); font-size: 13px; }
  .question {
    margin: 0 0 14px;
    padding: 14px;
    border: 1px solid var(--border);
    border-radius: 14px;
    background: var(--card);
  }
  .question.missing { border-color: var(--danger); }
  .question:focus-within { box-shadow: 0 0 0 2px var(--accent-soft); }
  .qmeta { display: flex; align-items: center; gap: 7px; font-size: 12px; color: var(--muted); }
  .qnum {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 700;
  }
  .qtype { color: var(--muted); }
  .qrequired { color: var(--muted); }
  .qstatus { margin-left: auto; color: var(--muted); }
  .qstatus.done { color: var(--success); }
  .qfield { min-width: 0; margin: 0; padding: 0; border: 0; }
  .qtitle { display: block; width: 100%; margin: 10px 0 0; padding: 0; color: var(--text); font-weight: 600; }
  .req { color: var(--danger); }
  .options { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
  .option {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 11px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--card);
    cursor: pointer;
    user-select: none;
  }
  .option:hover { border-color: var(--accent); }
  .option:has(input:checked) { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }
  .option input { width: 16px; height: 16px; margin: 0; accent-color: var(--accent); }
  .qhint { margin: 8px 0 0; color: var(--muted); font-size: 12px; }
  textarea {
    display: block;
    width: 100%;
    min-height: 104px;
    margin-top: 10px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--card);
    color: var(--text);
    resize: vertical;
  }
  .validation {
    margin: 14px 0;
    padding: 12px 14px;
    border: 1px solid var(--danger);
    border-radius: 12px;
    background: var(--danger-soft);
  }
  .pending {
    margin: 14px 0;
    padding: 12px 14px;
    border: 1px solid var(--accent);
    border-radius: 12px;
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  .survey-actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin: 16px 0 4px; }
  .actions-hint { color: var(--muted); font-size: 12px; }
  .detail-head { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 10px 14px; }
  .detail-head .ghost { flex: none; }
  .detail-head h2 { flex: 1 1 100%; margin-top: 8px; }
  .detail-meta { flex: 1 1 100%; color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
  .detail-answers { margin-top: 14px; }
  .answer-row { padding: 13px 0; border-bottom: 1px solid var(--border); }
  .answer-row:last-child { border-bottom: 0; }
  .answer-q { font-weight: 600; }
  .answer-value { margin-top: 5px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: rgba(9, 15, 26, 0.48);
  }
  .modal {
    width: min(380px, 100%);
    padding: 20px;
    border: 1px solid var(--border);
    border-radius: 16px;
    background: var(--card);
    box-shadow: var(--shadow);
  }
  .modal p { margin: 8px 0 0; color: var(--muted); }
  .modal-actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; margin-top: 18px; }
  @media (max-width: 620px) {
    body { padding: 10px; }
    .app { padding: 16px; border-radius: 14px; }
    h1 { font-size: 21px; }
    .survey-progress { flex-basis: 100%; }
    .survey-progress > span { text-align: left; }
    .home-hero { align-items: flex-start; }
    .response-item { align-items: flex-start; }
  }
</style>
</head>
<body>
<main class="app">
  <header class="app-header">
    <div>
      <div class="eyebrow">调查问卷应用</div>
      <h1 id="pageTitle">问卷中心</h1>
      <p class="subtitle">5 种调查模板，逐题作答、可跳过；全部作答后才能进入提交页面。</p>
    </div>
    <div id="headerCount" class="header-count">0 份已保存</div>
  </header>

  <section id="homeView" class="view">
    <div id="flash" class="flash" role="status" hidden></div>
    <div class="home-hero">
      <div>
        <h2>选择一份调查</h2>
        <p>从下方选择主题开始填写，已提交的答卷会保存在“已作答问卷”。</p>
      </div>
    </div>
    <div id="surveyGrid" class="survey-grid" role="list" aria-label="调查模板"></div>
    <div class="section-heading">
      <div>
        <h2>已作答问卷</h2>
        <p>查看已保存的答卷，或继续开始新的调查。</p>
      </div>
    </div>
    <div id="emptyState" class="empty">
      <p class="empty-title">还没有已作答的问卷</p>
      <p>从上方选择一份调查，填写完所有题目后提交。</p>
    </div>
    <div id="responseList" class="response-list" role="list" aria-label="已保存的答卷"></div>
  </section>

  <section id="surveyView" class="view" hidden>
    <div class="survey-context">
      <h2 id="surveyName"></h2>
      <p id="surveyDescription"></p>
    </div>
    <div class="survey-top">
      <button id="surveyBackButton" class="ghost" type="button">← 返回首页</button>
      <div class="survey-progress">
        <span id="progressText">第 1 / 10 题 · 已答 0 / 10</span>
        <div class="progress-track" aria-hidden="true"><div id="progressFill" class="progress-fill"></div></div>
      </div>
    </div>
    <p class="survey-note">每页只显示一个题目；可以点击“跳过”暂不作答，最后必须补答全部未作答题后才能进入提交页面。</p>
    <div id="phaseNotice" class="pending" role="status" hidden></div>
    <form id="surveyForm" novalidate>
      <div id="questionHost"></div>
      <div class="survey-actions">
        <button id="prevButton" class="ghost" type="button" hidden>← 上一题</button>
        <button id="nextButton" class="primary" type="button">下一题</button>
      </div>
    </form>
  </section>

  <section id="reviewView" class="view" hidden>
    <div class="detail-head">
      <button id="reviewBackButton" class="ghost" type="button">← 返回修改</button>
      <h2>提交问卷</h2>
      <div id="reviewMeta" class="detail-meta"></div>
    </div>
    <div id="reviewAnswers" class="detail-answers"></div>
    <div id="reviewError" class="validation" role="alert" hidden></div>
    <div id="submitPending" class="pending" role="status" hidden>答卷已提交，正在保存。保存完成后界面会自动刷新。</div>
    <div class="survey-actions">
      <button id="submitButton" class="primary" type="button">提交问卷</button>
      <button id="editButton" class="secondary" type="button">返回修改</button>
    </div>
  </section>

  <section id="detailView" class="view" hidden>
    <div class="detail-head">
      <button id="detailBackButton" class="ghost" type="button">← 返回已作答问卷</button>
      <h2>答卷详情</h2>
      <div id="detailMeta" class="detail-meta"></div>
    </div>
    <div id="detailAnswers" class="detail-answers"></div>
  </section>
</main>

<div id="leaveModal" class="modal-backdrop" hidden>
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="leaveTitle">
    <h2 id="leaveTitle">放弃当前答卷？</h2>
    <p>当前答卷尚未提交，返回首页会丢失已填写的内容。</p>
    <div class="modal-actions">
      <button id="leaveCancelButton" class="secondary" type="button">继续作答</button>
      <button id="leaveConfirmButton" class="danger" type="button">放弃并返回首页</button>
    </div>
  </div>
</div>

<script>
  (function () {
    // APP_DATA_START
    var INITIAL_RESPONSES = /*__GPP_DATA_START__:responses*/[]/*__GPP_DATA_END__:responses*/;
    var INITIAL_FLASH = /*__GPP_DATA_START__:flash*/null/*__GPP_DATA_END__:flash*/;
    // APP_DATA_END

    var appId = 'survey-app';

    var SURVEYS = [
      {
        id: 'customer-satisfaction',
        version: 1,
        title: '客户满意度调查',
        description: '10 道题，了解使用情况、总体满意度和继续使用意愿。',
        icon: '📊',
        color: '#2f6fed',
        questions: [
          { id: 'q1', title: '您使用本产品/服务的时间', type: 'single', options: ['少于1个月', '1-6个月', '6-12个月', '1年以上'] },
          { id: 'q2', title: '您使用本产品/服务的频率', type: 'single', options: ['每天', '每周数次', '每月数次', '很少使用'] },
          { id: 'q3', title: '您对产品/服务的总体满意度', type: 'rating', min: 1, max: 5, hint: '1 = 非常不满意，5 = 非常满意', summaryLabel: '总体满意度' },
          { id: 'q4', title: '您对产品质量的评价', type: 'rating', min: 1, max: 5, hint: '1 = 非常差，5 = 非常好' },
          { id: 'q5', title: '您对客户服务/支持的评价', type: 'rating', min: 1, max: 5, hint: '1 = 非常差，5 = 非常好' },
          { id: 'q6', title: '您最满意的方面（可多选）', type: 'multi', options: ['功能', '价格', '易用性', '性能', '客户服务', '其他'], hint: '可选择多个选项' },
          { id: 'q7', title: '您认为最需要改进的方面（可多选）', type: 'multi', options: ['功能', '价格', '易用性', '性能', '客户服务', '其他'], hint: '可选择多个选项' },
          { id: 'q8', title: '您向朋友或同事推荐我们的可能性（0-10）', type: 'nps', min: 0, max: 10, hint: '0 = 完全不可能，10 = 极有可能', summaryLabel: '推荐度' },
          { id: 'q9', title: '您未来继续使用或续费的可能性', type: 'single', options: ['非常有可能', '比较有可能', '不确定', '不太可能', '非常不可能'] },
          { id: 'q10', title: '其他建议或反馈', type: 'textarea', placeholder: '请填写任何建议或反馈；如无建议可填写“无”。' }
        ]
      },
      {
        id: 'product-experience',
        version: 1,
        title: '产品体验反馈',
        description: '5 道题，了解你最常使用的功能、整体体验和改进期望。',
        icon: '🧪',
        color: '#e26d3c',
        questions: [
          { id: 'q1', title: '你最常使用哪项功能？', type: 'single', options: ['AI 画板', '调查问卷', '文件预览', '其他'] },
          { id: 'q2', title: '你对整体使用体验的满意度', type: 'rating', min: 1, max: 5, hint: '1 = 非常不满意，5 = 非常满意', summaryLabel: '整体体验' },
          { id: 'q3', title: '你觉得上手难度如何？', type: 'rating', min: 1, max: 5, hint: '1 = 非常困难，5 = 非常容易' },
          { id: 'q4', title: '你喜欢哪些方面？（可多选）', type: 'multi', options: ['界面设计', '功能实用', '操作简单', 'AI 能力', '响应速度', '稳定性', '其他'], hint: '可选择多个选项' },
          { id: 'q5', title: '你希望我们优先改进什么？', type: 'textarea', placeholder: '请写下你最希望优先改进的地方。' }
        ]
      },
      {
        id: 'employee-satisfaction',
        version: 1,
        title: '员工满意度调查',
        description: '6 道题，了解团队氛围、成长空间和工作体验。',
        icon: '👥',
        color: '#7a5cff',
        questions: [
          { id: 'q1', title: '你在当前团队工作多久了？', type: 'single', options: ['少于3个月', '3-6个月', '6-12个月', '1年以上'] },
          { id: 'q2', title: '你对团队氛围的满意度', type: 'rating', min: 1, max: 5, hint: '1 = 非常不满意，5 = 非常满意', summaryLabel: '团队氛围' },
          { id: 'q3', title: '你对工作与生活平衡的满意度', type: 'rating', min: 1, max: 5, hint: '1 = 非常不满意，5 = 非常满意' },
          { id: 'q4', title: '你对成长与学习机会的满意度', type: 'rating', min: 1, max: 5, hint: '1 = 非常不满意，5 = 非常满意', summaryLabel: '成长机会' },
          { id: 'q5', title: '哪些因素让你愿意继续留在团队？（可多选）', type: 'multi', options: ['团队伙伴', '工作内容', '成长空间', '薪酬福利', '公司文化', '其他'], hint: '可选择多个选项' },
          { id: 'q6', title: '你对团队或公司的其他建议', type: 'textarea', placeholder: '请填写你的建议或想法。' }
        ]
      },
      {
        id: 'event-feedback',
        version: 1,
        title: '活动反馈调查',
        description: '5 道题，收集对活动组织、内容和后续活动的反馈。',
        icon: '🎉',
        color: '#0f9d8a',
        questions: [
          { id: 'q1', title: '你是通过什么渠道了解到本次活动的？', type: 'single', options: ['朋友推荐', '社交媒体', '官方通知', '现场路过', '其他'] },
          { id: 'q2', title: '你对活动整体组织的满意度', type: 'rating', min: 1, max: 5, hint: '1 = 非常不满意，5 = 非常满意', summaryLabel: '活动组织' },
          { id: 'q3', title: '你最喜欢活动的哪个环节？（可多选）', type: 'multi', options: ['主题分享', '互动环节', '自由交流', '场地氛围', '礼品物料'], hint: '可选择多个选项' },
          { id: 'q4', title: '你向朋友推荐这类活动的可能性（0-10）', type: 'nps', min: 0, max: 10, hint: '0 = 完全不可能，10 = 极有可能', summaryLabel: '推荐度' },
          { id: 'q5', title: '未来希望增加哪些活动？', type: 'textarea', placeholder: '请写下你期待的活动形式或主题。' }
        ]
      },
      {
        id: 'service-followup',
        version: 1,
        title: '客户服务回访',
        description: '5 道题，回访最近一次客户服务体验和问题解决情况。',
        icon: '💬',
        color: '#d9467f',
        questions: [
          { id: 'q1', title: '你本次联系客服的问题类型', type: 'single', options: ['使用问题', '账号与登录', '账单与费用', '功能建议', '其他'] },
          { id: 'q2', title: '你的问题是否得到解决？', type: 'single', options: ['已解决', '部分解决', '未解决', '还在处理'] },
          { id: 'q3', title: '你对客服响应速度的满意度', type: 'rating', min: 1, max: 5, hint: '1 = 非常不满意，5 = 非常满意', summaryLabel: '响应速度' },
          { id: 'q4', title: '你对客服服务态度的满意度', type: 'rating', min: 1, max: 5, hint: '1 = 非常不满意，5 = 非常满意', summaryLabel: '服务态度' },
          { id: 'q5', title: '还有什么想补充的？', type: 'textarea', placeholder: '请填写任何补充说明。' }
        ]
      }
    ];

    function surveyById(id) {
      for (var index = 0; index < SURVEYS.length; index += 1) {
        if (SURVEYS[index].id === id) return SURVEYS[index];
      }
      return null;
    }

    var currentSurvey = SURVEYS[0];
    var surveyId = currentSurvey.id;
    var surveyTitle = currentSurvey.title;
    var surveyVersion = currentSurvey.version;
    var questions = currentSurvey.questions;

    var typeNames = {
      single: '单选',
      multi: '多选',
      rating: '1-5 评分',
      nps: '0-10 推荐度',
      textarea: '文本'
    };

    var state = {
      view: 'home',
      phase: 'answer',
      index: 0,
      submitted: false,
      flash: INITIAL_FLASH,
      responses: []
    };

    function emptyAnswers() {
      var map = {};
      questions.forEach(function (question) {
        if (question.type === 'multi') map[question.id] = [];
        else if (question.type === 'textarea') map[question.id] = '';
        else map[question.id] = null;
      });
      return map;
    }
    state.answers = emptyAnswers();

    function normalizeResponses(list) {
      if (!Array.isArray(list)) return [];
      return list.filter(function (response) {
        return response && typeof response === 'object' &&
          typeof response.responseId === 'string' && response.responseId !== '' &&
          Array.isArray(response.answers);
      });
    }
    state.responses = normalizeResponses(INITIAL_RESPONSES);

    function make(tag, className, text) {
      var node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined && text !== null) node.textContent = text;
      return node;
    }

    var els = {
      pageTitle: document.getElementById('pageTitle'),
      headerCount: document.getElementById('headerCount'),
      flash: document.getElementById('flash'),
      homeView: document.getElementById('homeView'),
      surveyView: document.getElementById('surveyView'),
      reviewView: document.getElementById('reviewView'),
      detailView: document.getElementById('detailView'),
      responseList: document.getElementById('responseList'),
      emptyState: document.getElementById('emptyState'),
      surveyGrid: document.getElementById('surveyGrid'),
      surveyName: document.getElementById('surveyName'),
      surveyDescription: document.getElementById('surveyDescription'),
      surveyBackButton: document.getElementById('surveyBackButton'),
      progressText: document.getElementById('progressText'),
      progressFill: document.getElementById('progressFill'),
      phaseNotice: document.getElementById('phaseNotice'),
      questionHost: document.getElementById('questionHost'),
      prevButton: document.getElementById('prevButton'),
      nextButton: document.getElementById('nextButton'),
      reviewBackButton: document.getElementById('reviewBackButton'),
      reviewMeta: document.getElementById('reviewMeta'),
      reviewAnswers: document.getElementById('reviewAnswers'),
      reviewError: document.getElementById('reviewError'),
      submitPending: document.getElementById('submitPending'),
      submitButton: document.getElementById('submitButton'),
      editButton: document.getElementById('editButton'),
      detailBackButton: document.getElementById('detailBackButton'),
      detailMeta: document.getElementById('detailMeta'),
      detailAnswers: document.getElementById('detailAnswers'),
      leaveModal: document.getElementById('leaveModal'),
      leaveCancelButton: document.getElementById('leaveCancelButton'),
      leaveConfirmButton: document.getElementById('leaveConfirmButton')
    };

    function typeLabel(type) {
      return typeNames[type] || type || '题目';
    }

    function formatDateTime(value) {
      var date = value ? new Date(value) : null;
      if (!date || isNaN(date.getTime())) return '未知时间';
      try {
        return date.toLocaleString('zh-CN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        });
      } catch (error) {
        return date.toLocaleString();
      }
    }

    function shortId(value) {
      if (typeof value !== 'string' || value === '') return '—';
      return value.length > 24 ? value.slice(0, 15) + '…' + value.slice(-7) : value;
    }

    function timeOf(value) {
      var time = value ? new Date(value).getTime() : 0;
      return isNaN(time) ? 0 : time;
    }

    function sortedResponses() {
      return state.responses.slice().sort(function (a, b) {
        return timeOf(b.submittedAt) - timeOf(a.submittedAt);
      });
    }

    function requestAnswer(response, questionId) {
      var answers = Array.isArray(response.answers) ? response.answers : [];
      for (var index = 0; index < answers.length; index += 1) {
        var answer = answers[index];
        if (answer && answer.questionId === questionId) return answer;
      }
      return null;
    }

    function summaryText(response) {
      var survey = surveyById(response.surveyId);
      if (!survey) return '';
      var parts = [];
      for (var index = 0; index < survey.questions.length && parts.length < 2; index += 1) {
        var question = survey.questions[index];
        if (!question.summaryLabel) continue;
        var answer = requestAnswer(response, question.id);
        if (!answer) continue;
        if ((question.type === 'rating' || question.type === 'nps') && typeof answer.value === 'number') {
          parts.push(question.summaryLabel + ' ' + answer.value + '/' + question.max);
        }
      }
      return parts.join(' · ');
    }

    function formatAnswer(value) {
      if (Array.isArray(value)) return value.length > 0 ? value.join('、') : '未作答';
      if (value === null || value === undefined || value === '') return '未作答';
      return String(value);
    }

    function renderFlash() {
      if (!state.flash || typeof state.flash !== 'object') {
        els.flash.hidden = true;
        els.flash.textContent = '';
        return;
      }
      els.flash.hidden = false;
      els.flash.className = 'flash' + (state.flash.kind ? ' ' + state.flash.kind : '');
      els.flash.textContent = state.flash.text || '';
    }

    function renderSurveyCards() {
      els.surveyGrid.innerHTML = '';
      SURVEYS.forEach(function (survey) {
        var card = make('article', 'survey-card');
        card.setAttribute('role', 'listitem');
        card.style.setProperty('--survey-color', survey.color);

        var top = make('div', 'survey-card-top');
        var icon = make('span', 'survey-icon', survey.icon);
        icon.setAttribute('aria-hidden', 'true');
        top.appendChild(icon);
        var saved = state.responses.filter(function (response) { return response.surveyId === survey.id; }).length;
        top.appendChild(make('span', 'survey-card-count', saved === 0 ? '暂无答卷' : saved + ' 份答卷'));
        card.appendChild(top);

        card.appendChild(make('h3', 'survey-card-title', survey.title));
        card.appendChild(make('p', 'survey-card-description', survey.description));

        var foot = make('div', 'survey-card-foot');
        foot.appendChild(make('span', 'survey-card-count', survey.questions.length + ' 道题'));
        var start = make('button', 'primary', '开始填写');
        start.type = 'button';
        start.setAttribute('aria-label', '开始填写 ' + survey.title);
        start.addEventListener('click', function () { startNewSurvey(survey.id); });
        foot.appendChild(start);
        card.appendChild(foot);
        els.surveyGrid.appendChild(card);
      });
    }

    function renderHome() {
      var responses = sortedResponses();
      els.headerCount.textContent = SURVEYS.length + ' 种调查 · ' + responses.length + ' 份已保存';
      renderFlash();
      renderSurveyCards();
      els.emptyState.hidden = responses.length > 0;
      els.responseList.innerHTML = '';

      responses.forEach(function (response) {
        var item = make('div', 'response-item');
        item.setAttribute('role', 'listitem');

        var main = make('div', 'response-main');
        var surveyName = response.surveyTitle || (response.surveyId ? response.surveyId : '问卷');
        var title = make('div', 'response-title', surveyName + ' · 答卷 ');
        title.appendChild(make('span', 'mono', shortId(response.responseId)));
        main.appendChild(title);

        var metaParts = ['提交于 ' + formatDateTime(response.submittedAt)];
        var summary = summaryText(response);
        if (summary) metaParts.push(summary);
        main.appendChild(make('div', 'response-meta', metaParts.join(' · ')));
        item.appendChild(main);

        var viewButton = make('button', 'secondary', '查看');
        viewButton.type = 'button';
        viewButton.addEventListener('click', function () { openDetail(response.responseId); });
        item.appendChild(viewButton);
        els.responseList.appendChild(item);
      });
    }

    function showView(name) {
      state.view = name;
      els.homeView.hidden = name !== 'home';
      els.surveyView.hidden = name !== 'survey';
      els.reviewView.hidden = name !== 'review';
      els.detailView.hidden = name !== 'detail';
      window.scrollTo(0, 0);
    }

    function goHome() {
      showView('home');
      renderHome();
    }

    function openDetail(responseId) {
      var response = null;
      for (var index = 0; index < state.responses.length; index += 1) {
        if (state.responses[index].responseId === responseId) {
          response = state.responses[index];
          break;
        }
      }
      if (!response) {
        goHome();
        return;
      }

      var detailSurvey = response.surveyTitle || (response.surveyId ? response.surveyId : '未知调查');
      els.detailMeta.textContent = '调查：' + detailSurvey + ' · 提交时间：' + formatDateTime(response.submittedAt) + ' · 答卷 ID：' + response.responseId;
      els.detailAnswers.innerHTML = '';

      response.answers.forEach(function (answer, answerIndex) {
        var row = make('div', 'answer-row');
        var label = make('div', 'answer-q');
        var questionText = answer && answer.question ? answer.question : (answer && answer.questionId ? answer.questionId : '题目');
        label.textContent = 'Q' + (answerIndex + 1) + '. ' + questionText + '（' + typeLabel(answer && answer.type) + '）';
        row.appendChild(label);
        row.appendChild(make('div', 'answer-value', formatAnswer(answer && answer.value)));
        els.detailAnswers.appendChild(row);
      });

      showView('detail');
    }

    function isAllowedAnswer(question, value) {
      if (question.type === 'textarea') {
        return typeof value === 'string' && value.trim() !== '';
      }
      if (question.type === 'multi') {
        if (!Array.isArray(value) || value.length === 0) return false;
        for (var multiIndex = 0; multiIndex < value.length; multiIndex += 1) {
          if (question.options.indexOf(value[multiIndex]) === -1) return false;
        }
        return true;
      }
      if (question.type === 'single') {
        return typeof value === 'string' && question.options.indexOf(value) !== -1;
      }
      if (question.type === 'rating' || question.type === 'nps') {
        return typeof value === 'number' && isFinite(value) && Math.floor(value) === value &&
          value >= question.min && value <= question.max;
      }
      return false;
    }

    function isQuestionAnswered(question) {
      return isAllowedAnswer(question, state.answers[question.id]);
    }

    function countMissing() {
      return questions.filter(function (question) { return !isQuestionAnswered(question); }).length;
    }

    function firstUnansweredIndex() {
      for (var index = 0; index < questions.length; index += 1) {
        if (!isQuestionAnswered(questions[index])) return index;
      }
      return -1;
    }

    function nextUnansweredIndexAfter(index) {
      for (var step = 1; step < questions.length; step += 1) {
        var candidate = (index + step) % questions.length;
        if (!isQuestionAnswered(questions[candidate])) return candidate;
      }
      return -1;
    }

    function finalAnswerValue(question) {
      var value = state.answers[question.id];
      if (question.type === 'textarea') return typeof value === 'string' ? value.trim() : '';
      if (question.type === 'multi') return Array.isArray(value) ? value.slice() : [];
      return value;
    }

    function readDomAnswer(question) {
      var host = els.questionHost;
      if (question.type === 'textarea') {
        var textarea = host.querySelector('textarea');
        return textarea ? textarea.value : '';
      }
      if (question.type === 'multi') {
        var selected = host.querySelectorAll('input[type="checkbox"]:checked');
        var values = [];
        for (var index = 0; index < selected.length; index += 1) {
          if (question.options.indexOf(selected[index].value) !== -1) values.push(selected[index].value);
        }
        return values;
      }
      var radio = host.querySelector('input[type="radio"]:checked');
      if (!radio) return null;
      if (question.type === 'single') {
        return question.options.indexOf(radio.value) !== -1 ? radio.value : null;
      }
      if (question.type === 'rating' || question.type === 'nps') {
        var numberValue = Number(radio.value);
        return isFinite(numberValue) && numberValue >= question.min && numberValue <= question.max ? numberValue : null;
      }
      return null;
    }

    function onAnswerInteraction() {
      if (state.submitted) return;
      var question = questions[state.index];
      state.answers[question.id] = readDomAnswer(question);
      updateSurveyUI();
    }

    function updatePhaseNotice(missingCount, question, currentAnswered) {
      if (state.phase === 'makeup') {
        els.phaseNotice.hidden = false;
        els.phaseNotice.textContent = missingCount > 0
          ? '还有 ' + missingCount + ' 题未作答，必须全部作答后才能进入提交页面。'
          : '全部题目已作答，可以查看并提交。';
        return;
      }
      if (state.index === questions.length - 1 && !currentAnswered && missingCount === 1) {
        els.phaseNotice.hidden = false;
        els.phaseNotice.textContent = '这是最后一道未作答题，必须作答后才能继续。';
        return;
      }
      els.phaseNotice.hidden = true;
      els.phaseNotice.textContent = '';
    }

    function updateNavigation(question, missingCount, currentAnswered) {
      var showPrev = state.phase === 'answer' && state.index > 0;
      els.prevButton.hidden = !showPrev;
      els.prevButton.disabled = !showPrev;

      if (state.phase === 'answer') {
        if (state.index < questions.length - 1) {
          els.nextButton.textContent = currentAnswered ? '下一题' : '跳过';
          els.nextButton.disabled = false;
          return;
        }
        if (currentAnswered && missingCount === 0) {
          els.nextButton.textContent = '查看并提交';
          els.nextButton.disabled = false;
        } else if (currentAnswered) {
          els.nextButton.textContent = '检查未答题';
          els.nextButton.disabled = false;
        } else if (missingCount === 1) {
          els.nextButton.textContent = '必须作答';
          els.nextButton.disabled = true;
        } else {
          els.nextButton.textContent = '跳过';
          els.nextButton.disabled = false;
        }
        return;
      }

      if (missingCount === 0) {
        els.nextButton.textContent = '查看并提交';
        els.nextButton.disabled = false;
      } else if (!currentAnswered && missingCount === 1) {
        els.nextButton.textContent = '必须作答';
        els.nextButton.disabled = true;
      } else {
        els.nextButton.textContent = currentAnswered ? '下一题' : '跳过';
        els.nextButton.disabled = false;
      }
    }

    function updateSurveyUI() {
      var question = questions[state.index];
      var currentAnswered = isQuestionAnswered(question);
      var missingCount = countMissing();
      var status = els.questionHost.querySelector('[data-status="' + question.id + '"]');
      if (status) {
        status.textContent = currentAnswered ? '已作答' : '未作答';
        status.classList.toggle('done', currentAnswered);
      }
      els.progressText.textContent = '第 ' + (state.index + 1) + ' / ' + questions.length + ' 题 · 已答 ' + (questions.length - missingCount) + ' / ' + questions.length;
      els.progressFill.style.width = ((questions.length - missingCount) / questions.length * 100) + '%';
      updatePhaseNotice(missingCount, question, currentAnswered);
      updateNavigation(question, missingCount, currentAnswered);
    }

    function renderQuestion() {
      var question = questions[state.index];
      var value = state.answers[question.id];
      els.questionHost.innerHTML = '';

      var card = make('article', 'question');
      card.setAttribute('data-qid', question.id);

      var meta = make('div', 'qmeta');
      meta.appendChild(make('span', 'qnum', String(state.index + 1)));
      meta.appendChild(make('span', 'qtype', typeLabel(question.type)));
      meta.appendChild(make('span', 'qrequired', '必答'));
      var status = make('span', 'qstatus', isQuestionAnswered(question) ? '已作答' : '未作答');
      status.setAttribute('data-status', question.id);
      if (isQuestionAnswered(question)) status.classList.add('done');
      meta.appendChild(status);
      card.appendChild(meta);

      if (question.type === 'textarea') {
        var label = make('label', 'qtitle', question.title + ' ');
        label.htmlFor = question.id;
        var labelStar = make('span', 'req', '*');
        labelStar.setAttribute('aria-hidden', 'true');
        label.appendChild(labelStar);
        card.appendChild(label);

        var textarea = document.createElement('textarea');
        textarea.id = question.id;
        textarea.name = question.id;
        textarea.rows = 4;
        textarea.placeholder = question.placeholder || '';
        textarea.value = typeof value === 'string' ? value : '';
        textarea.setAttribute('aria-required', 'true');
        card.appendChild(textarea);
      } else {
        var fieldset = make('fieldset', 'qfield');
        var legend = make('legend', 'qtitle', question.title + ' ');
        var star = make('span', 'req', '*');
        star.setAttribute('aria-hidden', 'true');
        legend.appendChild(star);
        fieldset.appendChild(legend);

        var options = make('div', 'options');
        var values = [];
        if (question.type === 'single' || question.type === 'multi') {
          values = question.options.slice();
        } else {
          for (var number = question.min; number <= question.max; number += 1) values.push(number);
        }

        values.forEach(function (optionValue) {
          var optionLabel = make('label', 'option');
          var input = document.createElement('input');
          input.type = question.type === 'multi' ? 'checkbox' : 'radio';
          input.name = question.id;
          input.value = String(optionValue);
          input.setAttribute('aria-required', 'true');
          if (question.type === 'multi') {
            input.checked = Array.isArray(value) && value.indexOf(String(optionValue)) !== -1;
          } else {
            input.checked = value !== null && value !== undefined && String(value) === String(optionValue);
          }
          optionLabel.appendChild(input);
          optionLabel.appendChild(make('span', '', String(optionValue)));
          options.appendChild(optionLabel);
        });
        fieldset.appendChild(options);
        card.appendChild(fieldset);
      }

      if (question.hint) card.appendChild(make('p', 'qhint', question.hint));
      els.questionHost.appendChild(card);
      updateSurveyUI();
      window.scrollTo(0, 0);
    }

    function enterMakeup() {
      var first = firstUnansweredIndex();
      if (first === -1) {
        openReview();
        return;
      }
      state.phase = 'makeup';
      state.index = first;
      renderQuestion();
      showView('survey');
    }

    function renderReview() {
      els.reviewError.hidden = true;
      els.reviewError.textContent = '';
      els.submitPending.hidden = true;
      els.submitButton.disabled = false;
      els.editButton.disabled = false;
      els.reviewBackButton.disabled = false;
      els.submitButton.textContent = '提交问卷';
      els.reviewMeta.textContent = '《' + surveyTitle + '》全部 ' + questions.length + ' 题已作答。请确认答案；确认无误后提交，提交后会保存为 JSON 文件。';
      els.reviewAnswers.innerHTML = '';
      questions.forEach(function (question, index) {
        var row = make('div', 'answer-row');
        row.appendChild(make('div', 'answer-q', 'Q' + (index + 1) + '. ' + question.title));
        row.appendChild(make('div', 'answer-value', formatAnswer(finalAnswerValue(question))));
        els.reviewAnswers.appendChild(row);
      });
    }

    function openReview() {
      if (countMissing() > 0) {
        enterMakeup();
        return;
      }
      renderReview();
      showView('review');
    }

    function reviewEdit() {
      if (state.submitted) return;
      state.phase = 'answer';
      state.index = 0;
      renderQuestion();
      showView('survey');
    }

    function buildResponse() {
      var answers = questions.map(function (question) {
        return {
          questionId: question.id,
          question: question.title,
          type: question.type,
          value: finalAnswerValue(question)
        };
      });
      return {
        schemaVersion: 1,
        appId: appId,
        surveyId: surveyId,
        surveyTitle: surveyTitle,
        surveyVersion: surveyVersion,
        responseId: makeResponseId(),
        submittedAt: new Date().toISOString(),
        answers: answers
      };
    }

    function makeResponseId() {
      try {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
          return 'resp_' + window.crypto.randomUUID();
        }
      } catch (ignore) {}
      return 'resp_' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    }

    function handleNext() {
      if (state.submitted) return;
      var question = questions[state.index];
      var missingCount = countMissing();
      var currentAnswered = isQuestionAnswered(question);

      if (state.phase === 'answer') {
        if (state.index < questions.length - 1) {
          state.index += 1;
          renderQuestion();
          return;
        }
        if (missingCount === 0) {
          openReview();
          return;
        }
        if (!currentAnswered && missingCount === 1) return;
        enterMakeup();
        return;
      }

      if (missingCount === 0) {
        openReview();
        return;
      }
      if (!currentAnswered && missingCount === 1) return;
      var nextIndex = nextUnansweredIndexAfter(state.index);
      if (nextIndex === -1) return;
      state.index = nextIndex;
      renderQuestion();
    }

    function handlePrevious() {
      if (state.phase !== 'answer' || state.index === 0) return;
      state.index -= 1;
      renderQuestion();
    }

    function clearDraft() {
      state.answers = emptyAnswers();
      state.phase = 'answer';
      state.index = 0;
      state.submitted = false;
    }

    function handleBackToHome() {
      if (state.submitted) return;
      var hasAnswer = questions.some(function (question) { return isQuestionAnswered(question); });
      if (hasAnswer) {
        openLeaveModal();
        return;
      }
      clearDraft();
      goHome();
    }

    function openLeaveModal() {
      els.leaveModal.hidden = false;
      els.leaveCancelButton.focus();
    }

    function closeLeaveModal() {
      els.leaveModal.hidden = true;
      els.surveyBackButton.focus();
    }

    function startNewSurvey(requestedId) {
      var survey = surveyById(requestedId || 'customer-satisfaction');
      if (!survey) return false;
      currentSurvey = survey;
      surveyId = survey.id;
      surveyTitle = survey.title;
      surveyVersion = survey.version;
      questions = survey.questions;
      els.surveyName.textContent = survey.title;
      els.surveyDescription.textContent = survey.description;
      state.flash = null;
      clearDraft();
      renderQuestion();
      showView('survey');
      return true;
    }

    function handleSubmit() {
      if (state.submitted) return;
      if (countMissing() > 0) {
        enterMakeup();
        return;
      }
      if (!window.gpp || typeof window.gpp.emit !== 'function') {
        els.reviewError.hidden = false;
        els.reviewError.textContent = '无法提交：GPP 事件通道不可用。请重新打开应用后再试。';
        return;
      }
      var response = buildResponse();
      try {
        window.gpp.emit('survey-submit', response);
      } catch (error) {
        els.reviewError.hidden = false;
        els.reviewError.textContent = '提交失败：无法发送答卷，请重试。';
        return;
      }
      state.submitted = true;
      els.submitButton.disabled = true;
      els.submitButton.textContent = '已提交';
      els.editButton.disabled = true;
      els.reviewBackButton.disabled = true;
      els.submitPending.hidden = false;
    }

    function commandSummary() {
      var question = state.view === 'survey' ? questions[state.index] : null;
      return {
        view: state.view,
        phase: state.phase,
        index: state.index,
        surveyId: currentSurvey.id,
        surveyTitle: currentSurvey.title,
        questionId: question ? question.id : null,
        answered: questions.length - countMissing(),
        total: questions.length,
        submitted: state.submitted
      };
    }

    function clickRadioValue(question, value) {
      var inputs = els.questionHost.querySelectorAll('input[type="radio"]');
      for (var i = 0; i < inputs.length; i += 1) {
        if (inputs[i].value === String(value)) {
          inputs[i].click();
          return true;
        }
      }
      return false;
    }

    function setCheckedValue(question, value) {
      if (!isAllowedAnswer(question, value)) {
        throw new Error('答案不符合当前题目的要求');
      }
      if (question.type === 'textarea') {
        var textarea = els.questionHost.querySelector('textarea');
        if (!textarea) throw new Error('当前页面没有文本输入框');
        textarea.value = value;
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      if (question.type === 'multi') {
        var boxes = els.questionHost.querySelectorAll('input[type="checkbox"]');
        for (var i = 0; i < boxes.length; i += 1) {
          var shouldCheck = value.indexOf(boxes[i].value) !== -1;
          if (boxes[i].checked !== shouldCheck) boxes[i].click();
        }
        return;
      }
      if (!clickRadioValue(question, value)) throw new Error('当前页面找不到该选项');
    }

    function runAgentCommand(command) {
      if (!command || typeof command !== 'object') throw new Error('无效的命令');
      var type = typeof command.type === 'string' ? command.type : '';
      if (type === 'start-new') {
        if (state.view !== 'home') throw new Error('只有首页可以开始新的答卷');
        var requestedSurveyId = command.surveyId === undefined || command.surveyId === null || command.surveyId === ''
          ? 'customer-satisfaction'
          : String(command.surveyId);
        var requestedSurvey = surveyById(requestedSurveyId);
        if (!requestedSurvey) throw new Error('找不到调查模板：' + requestedSurveyId);
        startNewSurvey(requestedSurvey.id);
        return { message: '已开始：' + requestedSurvey.title, state: commandSummary() };
      }
      if (type === 'answer') {
        if (state.view !== 'survey' || state.submitted) throw new Error('当前不在可作答的答题页面');
        var question = questions[state.index];
        if (command.option !== undefined && command.option !== null) {
          if (question.type === 'textarea') throw new Error('文本题请用 value 提供文字');
          if (typeof command.option !== 'number' || Math.floor(command.option) !== command.option) {
            throw new Error('option 必须是选项序号整数');
          }
          var ordinal = command.option;
          var count = question.type === 'single' || question.type === 'multi'
            ? question.options.length
            : question.max - question.min + 1;
          if (ordinal < 1 || ordinal > count) throw new Error('选项序号超出范围');
          if (question.type === 'single') {
            setCheckedValue(question, question.options[ordinal - 1]);
          } else if (question.type === 'multi') {
            var boxes = els.questionHost.querySelectorAll('input[type="checkbox"]');
            var target = question.options[ordinal - 1];
            for (var i = 0; i < boxes.length; i += 1) {
              if (boxes[i].value === String(target)) { boxes[i].click(); break; }
            }
          } else {
            setCheckedValue(question, question.min + ordinal - 1);
          }
        } else if (command.value !== undefined) {
          var supplied = command.value;
          if (question.type === 'textarea') supplied = supplied === null ? '' : String(supplied);
          setCheckedValue(question, supplied);
        } else if (typeof command.text === 'string') {
          if (question.type !== 'textarea') throw new Error('当前题目不使用文本输入');
          setCheckedValue(question, command.text);
        } else {
          throw new Error('answer 需要 option 或 value');
        }
        return {
          message: '已选择',
          answer: finalAnswerValue(question),
          state: commandSummary()
        };
      }
      if (type === 'next' || type === 'skip') {
        if (state.view !== 'survey' || state.submitted) throw new Error('当前不在答题页面');
        if (els.nextButton.disabled) throw new Error('当前题目必须作答，不能跳过');
        var label = els.nextButton.textContent;
        els.nextButton.click();
        return { message: '已执行：' + label, state: commandSummary() };
      }
      if (type === 'previous' || type === 'prev') {
        if (state.view !== 'survey' || state.submitted) throw new Error('当前不在答题页面');
        if (els.prevButton.hidden || els.prevButton.disabled) throw new Error('当前没有上一题');
        els.prevButton.click();
        return { message: '已返回上一题', state: commandSummary() };
      }
      if (type === 'review') {
        if (state.view !== 'survey' || state.submitted) throw new Error('当前不在答题页面');
        openReview();
        return { message: '已进入提交确认或补答流程', state: commandSummary() };
      }
      if (type === 'submit') {
        if (state.view !== 'review') throw new Error('只有提交确认页可以提交问卷');
        if (state.submitted) throw new Error('这份答卷已经提交');
        if (countMissing() > 0) throw new Error('仍有未作答题目，不能提交');
        els.submitButton.click();
        if (!state.submitted) throw new Error('提交未能发送，请查看页面提示');
        return { message: '答卷已提交，正在保存', state: commandSummary() };
      }
      if (type === 'edit') {
        if (state.view !== 'review' || state.submitted) throw new Error('当前不在可修改的提交确认页');
        els.reviewBackButton.click();
        return { message: '已返回修改', state: commandSummary() };
      }
      if (type === 'home') {
        if (state.view === 'home') return { message: '已在首页', state: commandSummary() };
        if (state.view === 'detail') {
          els.detailBackButton.click();
          return { message: '已返回首页', state: commandSummary() };
        }
        if (state.view === 'survey') {
          var hasAnswer = questions.some(function (question) { return isQuestionAnswered(question); });
          if (hasAnswer) {
            openLeaveModal();
            return { message: '已请求返回首页，等待确认放弃当前草稿', state: commandSummary() };
          }
          clearDraft();
          goHome();
          return { message: '已返回首页', state: commandSummary() };
        }
        throw new Error('当前页面无法直接返回首页');
      }
      if (type === 'confirm-leave') {
        if (els.leaveModal.hidden) throw new Error('当前没有等待确认的离开请求');
        els.leaveConfirmButton.click();
        return { message: '已放弃草稿并返回首页', state: commandSummary() };
      }
      if (type === 'cancel-leave') {
        if (els.leaveModal.hidden) throw new Error('当前没有等待确认的离开请求');
        els.leaveCancelButton.click();
        return { message: '已取消返回首页', state: commandSummary() };
      }
      if (type === 'view-response') {
        if (state.view !== 'home') throw new Error('只有首页可以查看已保存答卷');
        if (typeof command.responseId !== 'string' || command.responseId === '') throw new Error('view-response 需要 responseId');
        var found = state.responses.some(function (response) { return response.responseId === command.responseId; });
        if (!found) throw new Error('找不到这份已保存答卷');
        openDetail(command.responseId);
        return { message: '已打开答卷', state: commandSummary() };
      }
      throw new Error('不支持的命令类型：' + type);
    }

    if (window.gpp && typeof window.gpp.onCommand === 'function') {
      window.gpp.onCommand(runAgentCommand);
    }

    els.surveyBackButton.addEventListener('click', handleBackToHome);
    els.prevButton.addEventListener('click', handlePrevious);
    els.nextButton.addEventListener('click', handleNext);
    els.reviewBackButton.addEventListener('click', reviewEdit);
    els.editButton.addEventListener('click', reviewEdit);
    els.submitButton.addEventListener('click', handleSubmit);
    els.detailBackButton.addEventListener('click', goHome);
    els.leaveCancelButton.addEventListener('click', closeLeaveModal);
    els.leaveConfirmButton.addEventListener('click', function () {
      els.leaveModal.hidden = true;
      clearDraft();
      goHome();
    });
    els.leaveModal.addEventListener('click', function (event) {
      if (event.target === els.leaveModal) closeLeaveModal();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !els.leaveModal.hidden) closeLeaveModal();
    });

    els.questionHost.addEventListener('input', onAnswerInteraction);
    els.questionHost.addEventListener('change', onAnswerInteraction);

    var surveyForm = document.getElementById('surveyForm');
    if (surveyForm) {
      surveyForm.addEventListener('submit', function (event) { event.preventDefault(); });
    }

    renderHome();
    showView('home');
  })();
</script>
</body>
</html>
```
<!-- gpp-runtime-html:end -->
