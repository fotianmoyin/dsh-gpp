---
gpp-system: home
app-id: gpp
app-name: GPP
app-title: GPP
app-version: "1.0"
---

# GPP 主屏

> 系统：GPP（Genuine People Personalities）
> 界面标题：GPP
> 本文件是 GPP 系统主屏的界面基线与行为约定，不作为普通应用出现在应用列表中。

## 1. 系统定位

- GPP 是一个基于 AI 的操作系统层，底层通过 ViewWorker 透传界面与用户交互。
- 每个 GPP 应用都是一份可执行任务清单；主屏以应用图标的形式陈列这些应用。
- 用户可以点击主屏图标启动应用，也可以直接在对话中让 AI 启动应用。
- 点击图标产生 `gpp-open-app` 事件，由 GPP 的 AI 系统打开对应应用并继续执行任务。

## 2. 主屏界面

- 全屏、响应式、带系统托盘与状态栏。
- 深色/浅色外观跟随 `prefers-color-scheme`。
- 顶部显示 GPP 系统标识、日期和时间。
- 主视觉显示大号时钟、日期、GPP 品牌和 “Genuine People Personalities” 副标题。
- 应用区域以网格排列 GPP 应用图标；每个图标包含应用图标、应用名称和可访问标签。
- 没有应用时显示空状态，并说明应用作为 GPP 任务清单出现在此处。
- 底部显示提示文字和系统 home indicator。
- 主屏不显示普通错误弹窗；启动请求通过轻量 toast 反馈。

## 3. 应用图标

- 应用数据来自宿主注入的 `apps` 数组：id、name、title、icon、color、summary、version。
- `icon` 通常是一个 emoji 或最多 8 个字符的短字形；缺失时使用应用名首字符。
- `color` 为合法的十六进制颜色；缺失或非法时使用系统配色。
- 图标、名称、提示文字在窄侧边栏中也不能溢出。
- 图标和名称支持键盘聚焦，按 Enter/Space 与点击等价。

## 4. 交互与数据契约

- 主屏加载时不发送任何事件。
- 点击应用图标后，向 GPP 界面桥发送自定义事件：

  `gpp-open-app`，数据为 `{ "appId": "<应用 ID>", "appName": "<显示名称>" }`。

- 页面优先使用 `window.gpp.emit`；兼容旧桥时回退到 `window.viewworker.emit`。
- 不在主屏中嵌入或直接渲染其他应用；应用启动由 GPP 系统打开对应任务清单/界面。
- `apps` 由 GPP 宿主在启动时通过可运行基线的数据注入点提供，不由浏览器读取磁盘。
- 主屏本身不持久化运行数据。

## 5. 可运行基线（HTML）

<!-- viewworker-runtime-html:start -->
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
    --muted: rgba(20, 32, 51, 0.57);
    --faint: rgba(20, 32, 51, 0.36);
    --glass: rgba(255, 255, 255, 0.55);
    --glass-strong: rgba(255, 255, 255, 0.78);
    --glass-line: rgba(255, 255, 255, 0.68);
    --shadow: 0 20px 50px rgba(38, 58, 98, 0.16);
    --focus: #5b5bf5;
    --success: #22a06b;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      color-scheme: dark;
      --bg: #080c1c;
      --bg-2: #0f1434;
      --text: #eef4ff;
      --muted: rgba(238, 244, 255, 0.64);
      --faint: rgba(238, 244, 255, 0.38);
      --glass: rgba(17, 26, 56, 0.58);
      --glass-strong: rgba(19, 29, 62, 0.78);
      --glass-line: rgba(137, 160, 255, 0.18);
      --shadow: 0 24px 60px rgba(0, 0, 0, 0.42);
      --focus: #a5a1ff;
      --success: #54d49c;
    }
  }
  * { box-sizing: border-box; }
  [hidden] { display: none !important; }
  html, body { min-height: 100%; }
  body {
    margin: 0;
    min-height: 100vh;
    overflow-x: hidden;
    color: var(--text);
    background:
      radial-gradient(circle at 14% 10%, rgba(120, 151, 255, 0.42), transparent 28rem),
      radial-gradient(circle at 88% 12%, rgba(255, 178, 221, 0.38), transparent 25rem),
      radial-gradient(circle at 50% 92%, rgba(141, 246, 208, 0.28), transparent 30rem),
      linear-gradient(150deg, var(--bg), var(--bg-2));
    font: 14px/1.5 "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
    position: relative;
  }
  body::before {
    content: "";
    position: fixed;
    inset: 0;
    pointer-events: none;
    opacity: 0.34;
    background-image:
      linear-gradient(rgba(255, 255, 255, 0.18) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, 0.18) 1px, transparent 1px);
    background-size: 46px 46px;
    mask-image: linear-gradient(to bottom, black, transparent 76%);
    -webkit-mask-image: linear-gradient(to bottom, black, transparent 76%);
  }
  @media (prefers-color-scheme: dark) {
    body::before { opacity: 0.12; }
  }
  button { font: inherit; }
  .gpp {
    position: relative;
    z-index: 1;
    width: min(100%, 980px);
    min-height: 100vh;
    margin: 0 auto;
    padding: 20px 20px 26px;
    display: flex;
    flex-direction: column;
  }
  .status-bar {
    display: flex;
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
  .hero {
    margin-top: 30px;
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
  .section-head {
    margin-top: 34px;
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
  }
  .app-name {
    width: 100%;
    overflow: hidden;
    color: var(--text);
    font-size: 11px;
    font-weight: 600;
    line-height: 1.25;
    text-align: center;
    text-overflow: ellipsis;
    white-space: nowrap;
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
  .dock-hint {
    margin-top: auto;
    padding-top: 28px;
    color: var(--faint);
    font-size: 11px;
    letter-spacing: 0.02em;
    text-align: center;
  }
  .home-indicator {
    width: 118px;
    height: 4px;
    margin: 18px auto 0;
    border-radius: 999px;
    background: var(--muted);
    opacity: 0.32;
  }
  .toast {
    position: fixed;
    left: 50%;
    bottom: 36px;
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
  @media (max-width: 460px) {
    .gpp { padding: 16px 14px 22px; }
    .status-date { display: none; }
    .hero { margin-top: 24px; }
    .system-card { flex-basis: 100%; max-width: none; }
    .app-grid { grid-template-columns: repeat(auto-fill, minmax(70px, 1fr)); gap: 16px 6px; }
    .app-icon { width: 58px; height: 58px; border-radius: 17px; font-size: 27px; }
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

  <section aria-labelledby="appsTitle">
    <div class="section-head">
      <h2 class="section-title" id="appsTitle">应用</h2>
      <span class="app-count" id="appCount"></span>
    </div>
    <div class="app-grid" id="appGrid"></div>
    <div class="empty" id="empty" hidden>还没有 GPP 应用。<br>把应用需求文档放入工作区，它们会出现在这里。</div>
  </section>

  <div class="dock-hint">点击应用图标启动，或在对话中直接让 GPP 打开它</div>
  <div class="home-indicator" aria-hidden="true"></div>
</div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>

<script>
  (function () {
    // APP_DATA_START
    var APPS = /*__VIEWWORKER_DATA_START__:apps*/[]/*__VIEWWORKER_DATA_END__:apps*/;
    // APP_DATA_END

    var grid = document.getElementById('appGrid');
    var empty = document.getElementById('empty');
    var appCount = document.getElementById('appCount');
    var clock = document.getElementById('clock');
    var date = document.getElementById('date');
    var statusDate = document.getElementById('statusDate');
    var statusTime = document.getElementById('statusTime');
    var toast = document.getElementById('toast');
    var toastTimer = null;
    var fallbackColors = ['#2f6fed', '#e26d3c', '#7a5cff', '#0f9d8a', '#d9467f', '#b66a00'];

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

    function launch(app) {
      var bridge = window.gpp || window.viewworker;
      if (bridge && typeof bridge.emit === 'function') {
        showToast('正在启动 ' + labelOf(app) + '…', false);
        bridge.emit('gpp-open-app', { appId: app.id, appName: labelOf(app) });
      } else {
        showToast('GPP 界面桥不可用', true);
      }
    }

    function renderApps() {
      var apps = Array.isArray(APPS) ? APPS.slice() : [];
      apps.sort(function (a, b) {
        var oa = typeof a.order === 'number' ? a.order : Number.MAX_SAFE_INTEGER;
        var ob = typeof b.order === 'number' ? b.order : Number.MAX_SAFE_INTEGER;
        if (oa !== ob) return oa - ob;
        return String(labelOf(a)).localeCompare(String(labelOf(b)));
      });

      grid.textContent = '';
      appCount.textContent = apps.length === 0 ? '' : apps.length + ' 个应用';
      empty.hidden = apps.length !== 0;

      apps.forEach(function (app, index) {
        var label = labelOf(app);
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'app-tile';
        button.setAttribute('aria-label', '启动 ' + label);
        if (typeof app.summary === 'string' && app.summary.trim() !== '') button.title = app.summary.trim();

        var icon = document.createElement('span');
        icon.className = 'app-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.style.setProperty('--tile', safeColor(app.color, index));
        icon.textContent = iconOf(app);

        var name = document.createElement('span');
        name.className = 'app-name';
        name.textContent = label;

        button.appendChild(icon);
        button.appendChild(name);
        button.addEventListener('click', function () { launch(app); });
        grid.appendChild(button);
      });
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
<!-- viewworker-runtime-html:end -->
