---
gpp-system: home
app-id: gpp
app-name: GPP
app-title: GPP
app-version: "1.2"
---

# GPP 主屏

> 系统：GPP（Genuine People Personalities）
> 界面标题：GPP
> 本文件是 GPP 系统主屏的界面基线与行为约定，不作为普通应用出现在应用列表中。
> 文档版本：1.2

## 1. 系统定位

- GPP 是一个基于 AI 的操作系统层，底层通过 ViewWorker 透传界面与用户交互。
- 每个 GPP 应用都是一份可执行任务清单；主屏以应用图标的形式陈列这些应用。
- 用户可以通过底部 dock、应用页图标或对话启动应用。
- 主屏支持多个屏幕：应用页在前，最后一个屏幕是系统概览；用户可以水平滑动、点击页面指示器或使用左右方向键切换屏幕。
- 点击应用图标产生 `gpp-open-app` 事件，由 GPP 的 AI 系统打开对应应用并继续执行任务；切换主屏屏幕产生 `gpp-home-screen` 事件。

## 2. 主屏界面

- 主屏显示在设备化外壳中：页面外部是桌面背景色，主屏本身是统一大圆角、细边框、投影和内边距的设备屏幕；四周保留 `14px` 边距（窄屏 `8px`），不再铺满到标签页边缘。
- 响应式、带系统状态栏；深色/浅色外观跟随 `prefers-color-scheme`。
- 顶部显示 GPP 系统标识、日期和时间。
- 应用页是第一屏。每个应用页显示标题、应用数量和一组应用图标；应用按 `order` 排序，每页最多 8 个，应用多于 8 个时自动生成多页。
- 最后一屏（概览）显示大号时钟、日期、GPP 品牌卡片和“Genuine People Personalities”副标题；底部显示当前应用数量和“向右滑动查看应用”的提示。
- 没有应用时不生成应用页，只显示一屏概览；概览中显示空状态说明，页面指示器和 dock 隐藏。
- 顶部状态栏、底部页面指示器和 dock 在所有屏幕之间保持固定；屏幕内容在中间的水平轨道中切换。
- 底部 dock 是一个固定圆角玻璃条，显示按排序取前 4 个应用图标和应用名称；应用少于 4 个时显示全部应用，没有应用时隐藏 dock。dock 是快捷入口，应用页仍会显示全部应用。
- 页面指示器显示当前屏幕和总屏幕数，支持点击切换；当前页指示器明显高亮。只有一屏时隐藏页面指示器。
- 非当前屏幕使用 `inert` 和 `aria-hidden` 移出键盘与辅助技术顺序；页面切换通过 `aria-live` 状态区域播报当前页码和屏幕名称。
- 最底部显示系统 home indicator。
- 主屏不显示普通错误弹窗；启动请求通过轻量 toast 反馈，toast 位于 dock 上方。
- 默认打开第一屏应用页；没有应用时默认显示概览。屏幕切换状态不持久化。

## 3. 应用图标

- 应用数据来自宿主注入的 `apps` 数组：id、name、title、icon、color、summary、version。
- `icon` 通常是一个 emoji 或最多 8 个字符的短字形；缺失时使用应用名首字符。
- `color` 为合法的十六进制颜色；缺失或非法时使用系统配色。
- 图标、名称、提示文字在窄侧边栏中也不能溢出。
- 图标和名称支持键盘聚焦，按 Enter/Space 与点击等价。
- 可见名称最多显示两行；按钮的 `title` 同时提供完整名称和摘要，避免长标题被截断后无完整读数。
- dock 图标使用同一份应用数据和样式，但尺寸更小；每个 dock 按钮都提供“启动 <应用名>”的可访问标签和 `title` 提示。

## 4. 交互与数据契约

- 主屏加载时不发送任何事件。
- 点击应用图标或 dock 图标后，向 GPP 界面桥发送自定义事件：

  `gpp-open-app`，数据为 `{ "appId": "<应用 ID>", "appName": "<显示名称>" }`。

- 用户切换屏幕（滑动、点击页面指示器或按左右方向键）后，发送：

  `gpp-home-screen`，数据为 `{ "pageIndex": 0, "pageId": "apps-1", "pageTitle": "应用", "pageCount": 2, "source": "swipe" }`。

  - `source` 为 `swipe`、`dot` 或 `keyboard`。
  - 应用页索引从 0 开始，概览是最后一页；没有应用时概览是唯一页面。
  - 初始加载不发送该事件；只点击当前页指示器不发送。
- 屏幕切换区域 `#screenViewport` 带 `data-gpp-gesture`，因此水平滑动会产生 GPP `gesture` 事件；页面自己发出的 `gpp-home-screen` 提供屏幕语义。
- 滑动切换使用最多 300 毫秒的点击抑制时间，避免滑动结束时误启动应用；抑制在 `window` 捕获阶段处理，因此滑动结束产生的兼容 `click` 不会被 GPP 记录。页面指示器和 dock 位于滑动区域之外。
- 页面优先使用 `window.gpp.emit`；兼容旧桥时回退到 `window.viewworker.emit`。
- 不在主屏中嵌入或直接渲染其他应用；应用启动由 GPP 系统打开对应任务清单/界面。
- `apps` 由 GPP 宿主在启动时通过可运行基线的数据注入点提供，不由浏览器读取磁盘。
- 主屏本身不持久化运行数据。

## 5. 可运行基线（HTML）

<!-- gpp-runtime-html:start -->
```html
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>GPP</title>
<style>
  :root {
    color-scheme: light;
    --bg: #edf3ff;
    --bg-2: #f8f0ff;
    --text: #142033;
    --muted: rgba(20, 32, 51, 0.74);
    --faint: rgba(20, 32, 51, 0.64);
    --glass: rgba(255, 255, 255, 0.55);
    --glass-strong: rgba(255, 255, 255, 0.78);
    --glass-line: rgba(255, 255, 255, 0.68);
    --shadow: 0 20px 50px rgba(38, 58, 98, 0.16);
    --desk: #d8deea;
    --desk-2: #e9eef8;
    --device-border: rgba(255, 255, 255, 0.86);
    --device-shadow: 0 30px 80px rgba(22, 38, 72, 0.30), 0 0 0 1px rgba(18, 28, 52, 0.10);
    --focus: #5b5bf5;
    --success: #22a06b;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      color-scheme: dark;
      --bg: #080c1c;
      --bg-2: #0f1434;
      --text: #eef4ff;
      --muted: rgba(238, 244, 255, 0.78);
      --faint: rgba(238, 244, 255, 0.64);
      --glass: rgba(17, 26, 56, 0.58);
      --glass-strong: rgba(19, 29, 62, 0.78);
      --glass-line: rgba(137, 160, 255, 0.18);
      --shadow: 0 24px 60px rgba(0, 0, 0, 0.42);
      --desk: #05070b;
      --desk-2: #0b0f1a;
      --device-border: rgba(255, 255, 255, 0.14);
      --device-shadow: 0 30px 90px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.06);
      --focus: #a5a1ff;
      --success: #54d49c;
    }
  }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  html, body { height: 100%; }
  body {
    margin: 0;
    height: 100vh;
    height: 100dvh;
    padding: 14px;
    overflow: hidden;
    color: var(--text);
    background:
      radial-gradient(circle at 50% 0%, var(--desk-2), transparent 38rem),
      var(--desk);
    font: 14px/1.5 "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
    position: relative;
  }
  button { font: inherit; }
  .gpp {
    position: relative;
    z-index: 1;
    isolation: isolate;
    width: min(100%, 980px);
    height: 100%;
    min-height: 0;
    margin: 0 auto;
    padding: calc(18px + env(safe-area-inset-top)) 20px calc(12px + env(safe-area-inset-bottom));
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid var(--device-border);
    border-radius: 30px;
    background:
      radial-gradient(circle at 14% 10%, rgba(120, 151, 255, 0.42), transparent 28rem),
      radial-gradient(circle at 88% 12%, rgba(255, 178, 221, 0.38), transparent 25rem),
      radial-gradient(circle at 50% 92%, rgba(141, 246, 208, 0.28), transparent 30rem),
      linear-gradient(150deg, var(--bg), var(--bg-2));
    box-shadow: var(--device-shadow);
  }
  .gpp::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    opacity: 0.34;
    background-image:
      linear-gradient(rgba(255, 255, 255, 0.18) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, 0.18) 1px, transparent 1px);
    background-size: 46px 46px;
    mask-image: linear-gradient(to bottom, black, transparent 76%);
    -webkit-mask-image: linear-gradient(to bottom, black, transparent 76%);
  }
  .gpp > * {
    position: relative;
    z-index: 1;
  }
  @media (prefers-color-scheme: dark) {
    .gpp::before { opacity: 0.12; }
  }
  .status-bar {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    color: var(--muted);
    font-size: 11px;
    font-weight: 650;
    letter-spacing: 0.08em;
  }
  .brand-chip { display: inline-flex; align-items: center; gap: 8px; }
  .brand-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--success);
    box-shadow: 0 0 0 4px rgba(34, 160, 107, 0.16), 0 0 16px rgba(34, 160, 107, 0.5);
  }
  .status-date { flex: 1; text-align: center; }
  .status-time { min-width: 3.8em; text-align: right; }
  .screen-viewport {
    flex: 1 1 auto;
    min-height: 0;
    position: relative;
    margin-top: 16px;
    overflow: hidden;
    border-radius: 20px;
    outline: none;
    touch-action: pan-y;
    cursor: grab;
    user-select: none;
    -webkit-user-select: none;
  }
  .screen-viewport:active { cursor: grabbing; }
  .screen-viewport:focus-visible { outline: 2px solid var(--focus); outline-offset: 4px; }
  .screen-track {
    display: flex;
    width: 100%;
    height: 100%;
    transition: transform 0.28s cubic-bezier(0.22, 0.7, 0.25, 1);
    will-change: transform;
  }
  .screen {
    flex: 0 0 100%;
    width: 100%;
    height: 100%;
    min-width: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    padding: 4px 2px 12px;
    scrollbar-width: thin;
  }
  .overview-screen {
    display: flex;
    flex-direction: column;
  }
  .hero {
    margin-top: 16px;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 18px;
    flex-wrap: wrap;
  }
  .clock {
    margin: 0;
    font-size: clamp(42px, 10vw, 68px);
    font-weight: 700;
    line-height: 0.95;
    letter-spacing: -0.065em;
  }
  .date {
    margin-top: 10px;
    color: var(--muted);
    font-size: 13px;
    letter-spacing: 0.02em;
  }
  .system-card {
    flex: 0 1 270px;
    min-width: 190px;
    padding: 16px 18px;
    border: 1px solid var(--glass-line);
    border-radius: 20px;
    background: var(--glass);
    box-shadow: var(--shadow);
    backdrop-filter: blur(22px) saturate(1.25);
    -webkit-backdrop-filter: blur(22px) saturate(1.25);
  }
  .wordmark {
    font-size: 15px;
    font-weight: 750;
    letter-spacing: 0.28em;
    line-height: 1;
  }
  .tagline {
    margin-top: 6px;
    color: var(--muted);
    font-size: 11px;
    letter-spacing: 0.035em;
  }
  .system-note {
    margin: 12px 0 0;
    color: var(--muted);
    font-size: 12px;
    line-height: 1.55;
  }
  .overview-foot {
    margin-top: auto;
    padding-top: 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    color: var(--faint);
    font-size: 11px;
    letter-spacing: 0.02em;
  }
  .swipe-hint { white-space: nowrap; }
  .section-head {
    margin-top: 8px;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
  }
  .section-title {
    margin: 0;
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 0.08em;
  }
  .app-count {
    color: var(--faint);
    font-size: 11px;
    letter-spacing: 0.05em;
  }
  .app-grid {
    margin-top: 14px;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
    gap: 18px 10px;
    align-content: start;
  }
  .app-tile {
    border: 0;
    background: transparent;
    color: inherit;
    padding: 4px 2px 0;
    border-radius: 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 9px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: transform 0.16s ease, filter 0.16s ease;
  }
  .app-tile:hover { transform: translateY(-2px); filter: brightness(1.04); }
  .app-tile:active { transform: scale(0.96); }
  .app-tile:focus-visible { outline: 2px solid var(--focus); outline-offset: 4px; }
  .app-icon {
    width: 64px;
    height: 64px;
    border-radius: 19px;
    display: grid;
    place-items: center;
    overflow: hidden;
    color: #fff;
    font-size: 30px;
    line-height: 1;
    background:
      radial-gradient(circle at 26% 18%, rgba(255, 255, 255, 0.34), transparent 46%),
      var(--tile);
    border: 1px solid rgba(255, 255, 255, 0.30);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.34), 0 14px 28px rgba(25, 42, 79, 0.19);
    user-select: none;
    transition: transform 0.16s ease;
  }
  .app-name {
    width: 100%;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    color: var(--text);
    font-size: 11px;
    font-weight: 600;
    line-height: 1.25;
    text-align: center;
    text-overflow: ellipsis;
    white-space: normal;
    text-shadow: 0 1px 1px rgba(255, 255, 255, 0.25);
  }
  @media (prefers-color-scheme: dark) {
    .app-name { text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4); }
  }
  .empty {
    margin-top: 14px;
    padding: 20px;
    border: 1px dashed var(--glass-line);
    border-radius: 20px;
    background: var(--glass);
    color: var(--muted);
    font-size: 12px;
    line-height: 1.7;
    text-align: center;
  }
  .pager {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 2px;
    padding: 6px 0 0;
  }
  .page-dot {
    position: relative;
    flex: none;
    width: 24px;
    height: 24px;
    padding: 0;
    border: 0;
    border-radius: 999px;
    background: transparent;
    cursor: pointer;
  }
  .page-dot::before {
    content: "";
    position: absolute;
    left: 50%;
    top: 50%;
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: var(--faint);
    transform: translate(-50%, -50%);
    transition: width 0.18s ease, background 0.18s ease;
  }
  .page-dot[aria-current="true"]::before {
    width: 18px;
    background: var(--text);
  }
  .page-dot:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  .dock {
    flex: none;
    width: fit-content;
    max-width: 100%;
    margin: 4px auto 0;
    padding: 8px 14px 6px;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    flex-wrap: wrap;
    gap: 10px;
    border: 1px solid var(--glass-line);
    border-radius: 26px;
    background: var(--glass);
    box-shadow: var(--shadow);
    backdrop-filter: blur(24px) saturate(1.25);
    -webkit-backdrop-filter: blur(24px) saturate(1.25);
  }
  .dock-app {
    min-width: 54px;
    max-width: 72px;
    padding: 0 2px 2px;
    border: 0;
    border-radius: 16px;
    background: transparent;
    color: inherit;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .dock-icon {
    width: 46px;
    height: 46px;
    border-radius: 14px;
    font-size: 22px;
  }
  .dock-label {
    width: 100%;
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    color: var(--text);
    font-size: 10px;
    font-weight: 600;
    line-height: 1.2;
    text-align: center;
    text-overflow: ellipsis;
    white-space: normal;
  }
  .dock-app:hover .dock-icon { transform: translateY(-2px); }
  .dock-app:active .dock-icon { transform: scale(0.95); }
  .dock-app:focus-visible { outline: 2px solid var(--focus); outline-offset: 3px; }
  .home-indicator {
    flex: none;
    width: 118px;
    height: 4px;
    margin: 10px auto 0;
    border-radius: 999px;
    background: var(--muted);
    opacity: 0.32;
  }
  .toast {
    position: fixed;
    left: 50%;
    bottom: 128px;
    z-index: 5;
    max-width: calc(100% - 36px);
    padding: 9px 14px;
    border: 1px solid var(--glass-line);
    border-radius: 999px;
    background: var(--glass-strong);
    color: var(--text);
    box-shadow: 0 12px 30px rgba(15, 25, 50, 0.18);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    font-size: 12px;
    opacity: 0;
    pointer-events: none;
    transform: translate(-50%, 16px);
    transition: opacity 0.18s ease, transform 0.18s ease;
    white-space: nowrap;
  }
  .toast.show { opacity: 1; transform: translate(-50%, 0); }
  .toast.error { color: #b42318; }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
  @media (max-width: 460px) {
    body { padding: 8px; }
    .gpp {
      padding: calc(14px + env(safe-area-inset-top)) 14px calc(10px + env(safe-area-inset-bottom));
      border-radius: 24px;
    }
    .screen-viewport { margin-top: 12px; }
    .status-date { display: none; }
    .hero { margin-top: 12px; }
    .system-card { flex-basis: 100%; max-width: none; }
    .app-grid { grid-template-columns: repeat(auto-fill, minmax(70px, 1fr)); gap: 16px 6px; }
    .app-icon { width: 58px; height: 58px; border-radius: 17px; font-size: 27px; }
    .dock { gap: 6px; padding: 8px 10px 6px; }
    .dock-app { min-width: 48px; }
    .dock-icon { width: 42px; height: 42px; border-radius: 13px; font-size: 20px; }
    .toast { bottom: 112px; }
  }
</style>
</head>
<body>
<div class="gpp">
  <header class="status-bar">
    <span class="brand-chip"><i class="brand-dot" aria-hidden="true"></i>GPP OS</span>
    <span class="status-date" id="statusDate"></span>
    <span class="status-time" id="statusTime"></span>
  </header>

  <div class="screen-viewport" id="screenViewport" tabindex="0" role="region" aria-label="GPP 主屏页面，左右滑动或使用方向键切换屏幕" data-gpp-gesture>
    <div class="screen-track" id="screenTrack">
      <section class="screen overview-screen" id="overviewScreen" aria-label="GPP 概览">
        <section class="hero" aria-label="GPP 系统信息">
          <div>
            <h1 class="clock" id="clock">--:--</h1>
            <div class="date" id="date"></div>
          </div>
          <aside class="system-card">
            <div class="wordmark">GPP</div>
            <div class="tagline">Genuine People Personalities</div>
            <p class="system-note">你的 AI 应用系统。<br>每个应用都是一份<br>可执行的任务清单。</p>
          </aside>
        </section>
        <div class="empty overview-empty" id="overviewEmpty" hidden>还没有 GPP 应用。<br>把应用需求文档放入工作区，它们会出现在这里。</div>
        <div class="overview-foot">
          <span class="app-count" id="overviewAppCount"></span>
          <span class="swipe-hint" id="swipeHint" aria-hidden="true">向右滑动查看应用</span>
        </div>
      </section>
    </div>
  </div>
  <div class="sr-only" id="screenStatus" role="status" aria-live="polite"></div>

  <nav class="pager" id="pager" aria-label="主屏页面"></nav>
  <nav class="dock" id="dock" aria-label="常用应用" hidden></nav>
  <div class="home-indicator" aria-hidden="true"></div>
</div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>

<script>
  (function () {
    // APP_DATA_START
    var APPS = /*__GPP_DATA_START__:apps*/[]/*__GPP_DATA_END__:apps*/;
    // APP_DATA_END

    var PAGE_SIZE = 8;
    var DOCK_SIZE = 4;

    var viewport = document.getElementById('screenViewport');
    var track = document.getElementById('screenTrack');
    var overviewScreen = document.getElementById('overviewScreen');
    var overviewAppCount = document.getElementById('overviewAppCount');
    var overviewEmpty = document.getElementById('overviewEmpty');
    var swipeHint = document.getElementById('swipeHint');
    var screenStatus = document.getElementById('screenStatus');
    var pager = document.getElementById('pager');
    var dock = document.getElementById('dock');
    var clock = document.getElementById('clock');
    var date = document.getElementById('date');
    var statusDate = document.getElementById('statusDate');
    var statusTime = document.getElementById('statusTime');
    var toast = document.getElementById('toast');
    var toastTimer = null;
    var fallbackColors = ['#2f6fed', '#e26d3c', '#7a5cff', '#0f9d8a', '#d9467f', '#b66a00'];
    var sortedApps = [];
    var pageMeta = [{ id: 'overview', title: '概览' }];
    var pageIndex = 0;
    var drag = null;
    var suppressClickUntil = 0;

    function safeColor(value, index) {
      if (typeof value === 'string' && /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value.trim())) {
        return value.trim();
      }
      return fallbackColors[index % fallbackColors.length];
    }

    function labelOf(app) {
      return app.title || app.name || app.id || '应用';
    }

    function iconOf(app) {
      var icon = typeof app.icon === 'string' ? app.icon.trim() : '';
      if (icon.length > 0 && icon.length <= 8) return icon;
      var label = labelOf(app);
      return label.slice(0, 1).toUpperCase();
    }

    function showToast(message, isError) {
      if (toastTimer !== null) clearTimeout(toastTimer);
      toast.textContent = message;
      toast.classList.toggle('error', isError === true);
      toast.classList.add('show');
      toastTimer = setTimeout(function () {
        toast.classList.remove('show');
        toastTimer = null;
      }, 1800);
    }

    function emitGpp(name, data) {
      var bridge = null;
      if (window.gpp && typeof window.gpp.emit === 'function') bridge = window.gpp;
      else if (window.viewworker && typeof window.viewworker.emit === 'function') bridge = window.viewworker;
      if (!bridge) return false;
      bridge.emit(name, data);
      return true;
    }

    function appTooltip(app) {
      var label = labelOf(app);
      var summary = typeof app.summary === 'string' ? app.summary.trim() : '';
      return summary === '' ? label : label + ' — ' + summary;
    }

    function launch(app) {
      if (emitGpp('gpp-open-app', { appId: app.id, appName: labelOf(app) })) {
        showToast('正在启动 ' + labelOf(app) + '…', false);
      } else {
        showToast('GPP 界面桥不可用', true);
      }
    }

    function sortApps() {
      sortedApps = Array.isArray(APPS) ? APPS.slice() : [];
      sortedApps.sort(function (a, b) {
        var oa = typeof a.order === 'number' ? a.order : Number.MAX_SAFE_INTEGER;
        var ob = typeof b.order === 'number' ? b.order : Number.MAX_SAFE_INTEGER;
        if (oa !== ob) return oa - ob;
        return String(labelOf(a)).localeCompare(String(labelOf(b)));
      });
    }

    function createIcon(app, index) {
      var icon = document.createElement('span');
      icon.className = 'app-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.style.setProperty('--tile', safeColor(app.color, index));
      icon.textContent = iconOf(app);
      return icon;
    }

    function createAppTile(app, index) {
      var label = labelOf(app);
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'app-tile';
      button.setAttribute('aria-label', '启动 ' + label);
      button.title = appTooltip(app);

      button.appendChild(createIcon(app, index));
      var name = document.createElement('span');
      name.className = 'app-name';
      name.textContent = label;
      button.appendChild(name);
      button.addEventListener('click', function () { launch(app); });
      return button;
    }

    function createDockApp(app, index) {
      var label = labelOf(app);
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'dock-app';
      button.setAttribute('aria-label', '启动 ' + label);
      button.title = appTooltip(app);

      var icon = createIcon(app, index);
      icon.classList.add('dock-icon');
      button.appendChild(icon);
      var name = document.createElement('span');
      name.className = 'dock-label';
      name.textContent = label;
      button.appendChild(name);
      button.addEventListener('click', function () { launch(app); });
      return button;
    }

    function renderDock() {
      dock.textContent = '';
      var favorites = sortedApps.slice(0, DOCK_SIZE);
      dock.hidden = favorites.length === 0;
      favorites.forEach(function (app, index) {
        dock.appendChild(createDockApp(app, index));
      });
    }

    function renderApps() {
      sortApps();
      var oldScreens = track.querySelectorAll('.app-screen');
      for (var i = 0; i < oldScreens.length; i += 1) oldScreens[i].remove();

      var appPageCount = sortedApps.length === 0 ? 0 : Math.ceil(sortedApps.length / PAGE_SIZE);
      pageMeta = [];
      overviewEmpty.hidden = sortedApps.length !== 0;
      swipeHint.hidden = sortedApps.length === 0;
      pager.hidden = appPageCount === 0;
      overviewAppCount.textContent = sortedApps.length === 0
        ? '还没有应用'
        : sortedApps.length + ' 个应用';

      for (var page = 0; page < appPageCount; page += 1) {
        var pageApps = sortedApps.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
        var section = document.createElement('section');
        section.className = 'screen app-screen';
        section.setAttribute('aria-label', appPageCount > 1 ? '应用页 ' + (page + 1) : '应用');

        var head = document.createElement('div');
        head.className = 'section-head';
        var title = document.createElement('h2');
        title.className = 'section-title';
        title.textContent = '应用';
        var count = document.createElement('span');
        count.className = 'app-count';
        count.textContent = appPageCount > 1
          ? (page + 1) + ' / ' + appPageCount
          : (sortedApps.length === 0 ? '' : '共 ' + sortedApps.length + ' 个');
        head.appendChild(title);
        head.appendChild(count);
        section.appendChild(head);

        var grid = document.createElement('div');
        grid.className = 'app-grid';
        pageApps.forEach(function (app, index) {
          grid.appendChild(createAppTile(app, page * PAGE_SIZE + index));
        });
        section.appendChild(grid);

        track.appendChild(section);
        pageMeta.push({ id: 'apps-' + (page + 1), title: appPageCount > 1 ? '应用 ' + (page + 1) : '应用' });
      }

      track.appendChild(overviewScreen);
      pageMeta.push({ id: 'overview', title: '概览' });
      pageIndex = Math.min(pageIndex, pageMeta.length - 1);
      renderPager();
      renderDock();
      updatePager();
      updateTrack(false);
    }

    function renderPager() {
      pager.textContent = '';
      pageMeta.forEach(function (meta, index) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'page-dot';
        button.dataset.page = String(index);
        button.setAttribute('aria-label', '切换到 ' + meta.title);
        button.title = meta.title;
        button.addEventListener('click', function () { goToPage(index, 'dot'); });
        pager.appendChild(button);
      });
      updatePager();
    }

    function updatePager() {
      var buttons = pager.querySelectorAll('.page-dot');
      for (var i = 0; i < buttons.length; i += 1) {
        if (i === pageIndex) buttons[i].setAttribute('aria-current', 'true');
        else buttons[i].removeAttribute('aria-current');
      }
      updateScreenAccessibility();
    }

    function updateScreenAccessibility() {
      var screens = track.children;
      for (var i = 0; i < screens.length; i += 1) {
        var active = i === pageIndex;
        screens[i].inert = !active;
        if (active) {
          screens[i].removeAttribute('inert');
          screens[i].removeAttribute('aria-hidden');
        } else {
          screens[i].setAttribute('inert', '');
          screens[i].setAttribute('aria-hidden', 'true');
        }
      }
      var meta = pageMeta[pageIndex];
      if (meta) {
        screenStatus.textContent = '第 ' + (pageIndex + 1) + ' 页，共 ' + pageMeta.length + ' 页：' + meta.title;
      }
    }

    function updateTrack(animate) {
      var width = viewport.clientWidth;
      var offset = -pageIndex * width;
      if (drag && drag.horizontal && drag.dx) offset += drag.dx;
      track.style.transition = animate ? 'transform 0.28s cubic-bezier(0.22, 0.7, 0.25, 1)' : 'none';
      track.style.transform = 'translate3d(' + offset + 'px, 0, 0)';
    }

    function emitScreenChange(source) {
      var meta = pageMeta[pageIndex] || { id: 'overview', title: '概览' };
      emitGpp('gpp-home-screen', {
        pageIndex: pageIndex,
        pageId: meta.id,
        pageTitle: meta.title,
        pageCount: pageMeta.length,
        source: source
      });
    }

    function goToPage(index, source) {
      if (index < 0 || index >= pageMeta.length) return;
      var changed = index !== pageIndex;
      pageIndex = index;
      updateTrack(true);
      updatePager();
      if (changed) emitScreenChange(source);
    }

    function beginDrag(event) {
      if (drag !== null) return;
      if (event.isPrimary === false) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      drag = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        dx: 0,
        horizontal: null,
        captured: false
      };
    }

    function moveDrag(event) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      var dx = event.clientX - drag.startX;
      var dy = event.clientY - drag.startY;
      if (drag.horizontal === null) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        drag.horizontal = Math.abs(dx) > Math.abs(dy);
        if (!drag.horizontal) {
          drag = null;
          return;
        }
        try { viewport.setPointerCapture(event.pointerId); drag.captured = true; } catch (error) {}
      }
      if (!drag.horizontal) return;
      event.preventDefault();
      drag.dx = dx;
      updateTrack(false);
    }

    function endDrag(event, cancelled) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      var current = drag;
      drag = null;
      if (current.captured) {
        try { viewport.releasePointerCapture(event.pointerId); } catch (error) {}
      }
      if (cancelled || !current.horizontal) {
        updateTrack(true);
        return;
      }
      var width = viewport.clientWidth;
      var threshold = Math.max(48, width * 0.18);
      var target = pageIndex;
      if (current.dx <= -threshold) target = pageIndex + 1;
      else if (current.dx >= threshold) target = pageIndex - 1;
      target = Math.max(0, Math.min(pageMeta.length - 1, target));
      suppressClickUntil = Date.now() + 300;
      if (target !== pageIndex) {
        pageIndex = target;
        updateTrack(true);
        updatePager();
        emitScreenChange('swipe');
      } else {
        updateTrack(true);
      }
    }

    viewport.addEventListener('pointerdown', beginDrag);
    viewport.addEventListener('pointermove', moveDrag);
    viewport.addEventListener('pointerup', function (event) { endDrag(event, false); });
    viewport.addEventListener('pointercancel', function (event) { endDrag(event, true); });
    window.addEventListener('pointerup', function (event) {
      if (drag && drag.pointerId === event.pointerId) endDrag(event, false);
    });
    window.addEventListener('pointercancel', function (event) {
      if (drag && drag.pointerId === event.pointerId) endDrag(event, true);
    });
    viewport.addEventListener('lostpointercapture', function (event) {
      if (drag && drag.pointerId === event.pointerId) endDrag(event, true);
    });
    window.addEventListener('blur', function () {
      if (drag) {
        drag = null;
        suppressClickUntil = 0;
        updateTrack(true);
      }
    });

    viewport.addEventListener('click', function (event) {
      if (Date.now() < suppressClickUntil) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
    window.addEventListener('click', function (event) {
      if (Date.now() >= suppressClickUntil) return;
      if (event.target !== viewport && !viewport.contains(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
    }, true);

    viewport.addEventListener('keydown', function (event) {
      if (event.target !== viewport) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === 'ArrowLeft') {
        goToPage(pageIndex - 1, 'keyboard');
        event.preventDefault();
      } else if (event.key === 'ArrowRight') {
        goToPage(pageIndex + 1, 'keyboard');
        event.preventDefault();
      }
    });

    window.addEventListener('resize', function () { updateTrack(false); });
    if (typeof ResizeObserver === 'function') {
      try { new ResizeObserver(function () { updateTrack(false); }).observe(viewport); } catch (error) {}
    }

    function refreshClock() {
      var now = new Date();
      var timeText = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
      var dateText = now.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' });
      clock.textContent = timeText;
      date.textContent = dateText;
      statusDate.textContent = dateText;
      statusTime.textContent = timeText;
    }

    refreshClock();
    setInterval(refreshClock, 15000);
    renderApps();
  })();
</script>
</body>
</html>
```
<!-- gpp-runtime-html:end -->

## 6. 版本记录

- `2026-12-24` v1.2：加入设备化外壳，主屏使用统一大圆角、细边框、投影和四周桌面边距。
- `2026-12-24` v1.1：应用页在前、概览在后；新增底部 dock、主屏页面轨道、页面指示器、滑动/方向键切换、`gpp-home-screen` 事件与滑动区域 gesture 捕获；非当前屏幕使用 `inert`/`aria-hidden`，切换时通过 `aria-live` 播报；补充无应用时的单屏空状态、长标题提示、窄屏换行和移动端安全区适配。
- `2026-12-24` v1.0：初始 GPP 主屏，显示时钟、系统品牌、应用图标网格和启动事件。
