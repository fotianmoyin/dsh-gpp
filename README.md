# GPP (Genuine People Personalities)

[English](README.md) | [简体中文](README.zh-CN.md)

> Break the application apart. Give it to AI.

GPP takes its name from *The Hitchhiker's Guide to the Galaxy*, where the Sirius Cybernetics Corporation installs "Genuine People Personalities" in its machines. I was captivated by that idea: a machine need not be a cold tool waiting for instructions; it could be more like a person who understands what you want to accomplish and works alongside you to get it done.

Most applications today are still closed black boxes, with AI bolted on as a feature: it answers at a fixed entry point, while the rest of the flow is decided by pre-written code. How do we make AI a genuine part of an application and create applications that are truly intelligent? My answer is: **break the application apart and integrate it into AI.**

In GPP, an application is no longer a black box fixed in code. I describe it as an executable task list written in text and hand that list to AI. This is like giving a piece of work to a person: they understand the goal, use their own intelligence, call on the tools at hand, and communicate with the user through interfaces, text, or voice until the application process described in the list is complete. AI can take part in every screen and every operation. There is no need to build a separate set of interfaces for AI to operate the application. Because the whole process is carried out by AI in real time, it always knows which step is underway, what the interface is showing, and what the user has just done.

So when you look at an interface and are unsure what to do, just ask AI. It can answer at any moment, demonstrate the next step, perform the action for you, or listen to your spoken answer and carry the task through automatically. It is like talking with a person: they can show you information as a drawing (an interface) and they can also simply listen to your thoughts.

That is GPP: not putting AI inside an application, but handing the application to AI.

## Overview

As an implementation of this idea, GPP is an AI-based application system. It presents an OS-style home screen in the right sidebar's **GPP** view: GPP apps are shown as icons, and users can start an app by clicking its icon or by asking the agent. Every GPP app is an executable task-list document (a Markdown application document with a runnable baseline and, when needed, persistent runtime data). The GPP home also shows a clock, system branding, the current app count, a bottom dock, and horizontally swipeable overview and app screens with page indicators.

The interface-transport layer renders the interface and transports interactions for GPP. The current interface of a session is shown in the right sidebar. The agent can open a stored interface or close that tab with dedicated tools. The opener above the composer keeps the current interface reachable after the tab is closed. Clicks, typing, changes, focus, form submissions, scrolling, pointer drags, and events emitted by the page itself are recorded, and every captured interaction is delivered back automatically; when the agent is idle, that starts a GPP notice turn. Pointer drags on canvas, SVG, and marked surfaces carry target-local coordinates and a sampled path, so the agent can interpret visual selections and sketches. The same events remain readable on demand through `gpp_events`.

## Screenshots

These screenshots are rendered from the bundled GPP application documents. In use, they appear in the GPP tab in the right sidebar of DSH.

| GPP home · Overview | GPP home · Apps |
| :---: | :---: |
| <img src="docs/screenshots/gpp-overview.png" width="320" alt="GPP home overview with clock, GPP brand card, and app count"> | <img src="docs/screenshots/gpp-home.png" width="320" alt="GPP home app page with Survey and AI Canvas icons and a bottom dock"> |

| Survey · Templates | Survey · One question at a time |
| :---: | :---: |
| <img src="docs/screenshots/survey-app.png" width="320" alt="Survey app template list"> | <img src="docs/screenshots/survey-question.png" width="320" alt="Survey app question screen"> |

| AI Canvas · Artwork home | AI Canvas · Canvas |
| :---: | :---: |
| <img src="docs/screenshots/drawing-app.png" width="320" alt="AI Canvas home with the current canvas and saved artwork gallery"> | <img src="docs/screenshots/drawing-canvas.png" width="320" alt="AI Canvas with an AI-drawn landscape, status bar, and annotation tools"> |

## Installation

GPP ships as a DSH plugin bundle containing the GPP system layer and its interface transport. Install it with the DSH plugin manager from the latest release tarball:

```sh
dsh plugin add https://github.com/fotianmoyin/dsh-gpp/releases/latest/download/gpp.tgz
```

Alternatively, install it from this repository URL or through a configured plugin market. The profile applies the bundle immediately when hot reload is available; otherwise restart DSH after installation. After installation, the GPP system tools, the `gpp-apps` skill, and the interface transport tools are available in sessions.

## GPP system

GPP adds three system-level tools on top of the interface transport:

### `gpp_start`

Starts GPP and renders the OS-style home screen with app icons. It discovers GPP apps in the current workspace and the apps bundled with GPP, using Markdown documents with `gpp-app: true`. The home lists the survey and AI canvas apps from this package, plus any apps found in the workspace. Each tile shows the app's icon, title, and color from its metadata.

### `gpp_list_apps`

Lists discovered GPP apps with their ids, names, document paths, versions, icons, colors, summaries, and source (workspace or bundled). Every app document is an executable task list; the agent can use this list to resolve an app and read its runtime-data contract.

### `gpp_open_app`

Opens a GPP app by id, name, title, or filename. Runtime data can be injected through the app baseline's data markers. It reuses the same interface transport, so interactions, commands, and the event stream work exactly as for any other GPP interface.

Clicking an app icon on the GPP home emits a `gpp-open-app` custom event with the app id. The automatic wake notice identifies it as a GPP launcher request, and the agent or the `gpp-apps` skill responds by calling `gpp_open_app`. The AI can also start the same app directly with `gpp_open_app`.

The GPP tab content sits inside a shared device-like frame: a rounded border, shadow, and inset margin wrap both the GPP home and the app title bar plus app content. Apps are clipped to that frame instead of filling the whole tab. While a GPP app is open, the GPP tab adds a GPP app bar above the app: a Back button, the app icon and title, the interaction count, and a Close button. Back and Close emit a `gpp-return-home` custom event. The automatic wake notice identifies it as a GPP return-home request and the agent calls `gpp_start`, passing the event's `homeViewId` when present so the stored home view is reused. Closing an app therefore returns to the GPP home screen; closing the DSH tab itself still closes the GPP interface. This bar is driven by the view's GPP metadata and is not shown for the home screen or generic interfaces. The GPP home also hides the generic in-tab interface header, leaving the outer GPP tab label as the only chrome; generic non-GPP interfaces keep their compact header.

The GPP home resource lives in [system/gpp-home.md](system/gpp-home.md). App metadata supports `gpp-app: true`, `app-id`, `app-name`, `app-title`, `app-version`, `app-icon`, `app-color`, `app-summary`, and `app-order`.

## Interface transport tools (GPP names)

The interface transport tools use the GPP `gpp_*` names.

### `gpp_render`

Renders or updates an interface from a complete HTML document.

- `title`: short title shown in the Interface opener and used as the interface page/app header; the GPP tab label itself always remains GPP.
- `html`: self-contained HTML with inline CSS and JavaScript, up to 2 MiB.
- `view_id`: optional existing view to update. Omit it to create a new interface.

A new render makes a best-effort attempt to surface the GPP tab without stealing focus from non-empty text: it opens a tab when none is open and expands the sidebar when the tab exists in a collapsed column. Auto-open is evaluated once at render time. If it skips while the user is typing, the Interface opener above the composer opens the tab, expands a collapsed sidebar, and focuses the current interface. A tab that is already open behind another tab in an expanded sidebar stays where it is until that opener is used. The result identifies the view and its current event cursor. The agent can end its turn after rendering; new interactions are delivered automatically.

### `gpp_render_app`

Renders or updates an interface from a workspace file without sending its HTML through the model.

- `path`: a Markdown GPP application document with an embedded baseline, or a self-contained HTML file. Relative paths resolve against the session workspace, and the file must stay inside it.
- `title`: optional title override. Otherwise the document's `app-title`, its first heading, or the HTML title or file name is used.
- `view_id`: optional existing view to update. Omit it to create a new interface.
- `replacements`: optional JSON values keyed by runtime data markers in the baseline. A marker wraps its current default as `/*__GPP_DATA_START__:key*/value/*__GPP_DATA_END__:key*/`; provided keys replace the value, omitted keys keep their defaults, and unknown keys are rejected.

For a Markdown document, the tool reads the block between `<!-- gpp-runtime-html:start -->` and `<!-- gpp-runtime-html:end -->`. A document without those markers may contain exactly one `html` code block instead. This is the fast path for “启动xxx应用”: the model locates the document, reads the requirements and runtime data, and passes only the path plus a small `replacements` object. It does not regenerate the interface HTML, which is the usual reason a first launch in a new environment is slow. Rendering, storage, projections, auto-open, and interaction capture are identical to `gpp_render`. A Markdown document with `gpp-app: true` carries GPP app metadata into the view, so apps started through this path share the same GPP app bar; a document with `gpp-system: home` is marked as a GPP home view.

### `gpp_open`

Opens or reveals a stored interface in the GPP tab without rendering new HTML.

- `view_id`: optional stored interface to open. Omit it to open the session's current interface.

Opening the current interface preserves its live page state and does not reload the page. Opening a different interface makes it the session's current interface; an already-open GPP tab loads that stored HTML, which resets the previous page's local state. The tab is opened or focused, and a collapsed sidebar is expanded. Only interfaces owned by the owning session can be opened. Stored HTML and event history are not modified; use `gpp_render` or `gpp_render_app` to change an interface.

### `gpp_close`

Closes the whole GPP tab for the session. This closes the GPP interface, not just the currently open app; use `gpp_start` to return from an app to the GPP home screen. The stored view, its HTML, and its event history remain unchanged and can be reopened with `gpp_open` or the Interface opener. If no GPP tab is open, the request is a no-op. Closing never deletes an interface or its data.

### `gpp_events`

Reads interaction events from one view.

- `view_id`: the view returned by `gpp_render` or `gpp_render_app`.
- `after`: the last event sequence already read; defaults to 0.
- `wait_ms`: optional wait for a new event, up to 300000 milliseconds; defaults to 0.
- `limit`: optional maximum events to return, 1 through 100; defaults to 50.

The result carries the events, the next cursor, the total stored count, a truncated flag, and whether the wait timed out. Call it again with the returned cursor to read only new events. Events returned by this tool are counted as seen, so they are not repeated in an automatic notice.

### `gpp_command`

Sends an app-defined structured command to the session's current live interface without reloading or replacing it. This is how the agent carries out a chat request such as “select option 2” on an interface that supports commands; the page keeps its in-memory state.

- `view_id`: optional current view identifier. Only the session's current interface can receive commands.
- `command`: an object with a non-empty string `type` plus optional app-specific fields. The application defines what each command type means.

The call returns once the command is queued for the live page. The page handles it only if its HTML registered `window.gpp.onCommand(handler)`. Every attempt produces a custom `gpp-command-result` event with `data.commandId`, `data.ok`, and either `data.error` (rejected) or `data.result` (the handler's return value). Read `gpp_events` after the returned cursor to confirm the acknowledgement and see any click, change, input, or custom events caused by the command. A page without a command handler replies with `ok:false`; the agent must not claim the action succeeded without a successful acknowledgement.

For example, a page can register a handler that reuses its normal UI behaviour:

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

### Automatic wake-up

Every accepted interaction event — click, input, change, focus, submit, scroll, gesture, and page-emitted custom events — is delivered back to the view's owning agent as a new turn using a bounded GPP notice. The notice identifies the view, summarizes the event range, lists recent event JSON, and points the agent at `gpp_events` for the complete trace. Gesture rows in the notice show target, bounds, size, and point count but omit the full point list to keep the notice bounded; the full path remains in the stored event. It is produced automatically and is not a message typed by the user.

A burst is coalesced: a notice waits for a 350 ms quiet period, and continuous interaction during an idle period is still delivered at least every 1.5 s. When the agent already has a turn in flight, unseen events are held until that turn finishes, then delivered together. If the active turn reads the events itself through `gpp_events`, they are removed from the pending notice, so the agent does not receive the same interaction twice. After a Host restart, auto-wake starts from the stored event tail; older events remain readable but are not replayed.

A typical agent loop is now: call `gpp_render` and finish the turn. New interactions are delivered automatically as merged notices; while the agent is idle, each notice starts a new turn, and the agent can respond or call `gpp_render` again. Use `gpp_events` with `wait_ms` only when the agent specifically needs to block inside the current turn until an interaction arrives. Automatic wake delivery is best-effort; the stored event trace remains the source of truth if a turn is cancelled or a notice cannot be delivered.

## Application documents and start skill

An application can be shared as a single Markdown document placed in a DSH workspace. GPP app documents start with YAML front matter:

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

The document also embeds its runnable baseline HTML between `<!-- gpp-runtime-html:start -->` and `<!-- gpp-runtime-html:end -->`. Run-specific data can be marked inside that HTML with `/*__GPP_DATA_START__:key*/default/*__GPP_DATA_END__:key*/` blocks.

The plugin registers the model-facing `gpp-apps` skill at runtime. When the user says “启动GPP”, “打开GPP”, “进入GPP”, “回到GPP主屏”, “启动xxx应用”, “执行应用 xxx”, “运行xxx应用”, or “打开xxx应用”, the skill guides the agent to start GPP or launch the matching app. The agent can call `gpp_start` for the home screen, `gpp_list_apps` to inspect the app list, and `gpp_open_app` with the app id/name and a small `replacements` object. The HTML is read from the file by the Host rather than regenerated by the model. Document-level app data and the executable task-list semantics remain in the app document. A document's saved view IDs are local references and are not portable between sessions; a shared document is executed in the receiving environment and produces its own view. The complete workflow, metadata rules, fast-start markers, and optional data sharing are documented in [apps/README.md](apps/README.md).

## Generated interface contract

The generated page is loaded into an iframe with `sandbox="allow-scripts allow-forms"`. It cannot read the DSH page, its storage, or its authenticated API responses. Browser storage (`localStorage`, `sessionStorage`, cookies), `alert`/`confirm`/`prompt`, popups, downloads, and top-level navigation are unavailable. The page is self-contained: relative asset URLs resolve against the DSH page rather than the generated document, so external assets should use absolute or data URLs.

The injected bridge provides `window.gpp.emit(name, data)` for application-level events. Those events reach the agent as `type: "custom"` with the given name and a bounded JSON value. Automated events use these types: `click`, `input`, `change`, `focus`, `submit`, `scroll`, `gesture`, and `custom`. Password field values are redacted. Input values are clipped, input events are debounced by field, and scroll events are throttled. A pending input is flushed before a click, change, focus, submit, page hide, or custom event so the recorded event order stays readable. Call `emit` only in response to user action or a deliberate one-off notice; emitting on every load or update can make an automatic wake trigger a render that emits again in a loop. Because focus and scroll are captured too, autofocusing a field or scrolling the page can itself wake the agent.

The bridge also provides `window.gpp.onCommand(handler)` so a page can accept structured commands sent by `gpp_command`. The handler runs synchronously in the sandboxed page and receives the command object. Its return value becomes `data.result` in the `gpp-command-result` event; a thrown error becomes `ok:false` with the error message in `data.error`. Registering a handler again replaces the previous one. The bridge ignores repeated deliveries of the same command id for the lifetime of the page. Commands addressed to another view or older than the freshness window are ignored. A page that needs chat-driven actions should validate the command, reuse its normal state transitions and validation, and return a small JSON-serializable summary. The handler must not send app-level events on page load.

Click events include element-local coordinates (`localX`, `localY`) and the target's displayed size, plus intrinsic canvas dimensions when the target is a canvas. This lets the agent map a click onto the interface it generated.

Pointer drags become `gesture` events when a primary pointer is pressed on a `canvas`, an `svg`, or an element with the `data-gpp-gesture` attribute. The bridge samples the path at up to 80 points, in coordinates local to that surface, and reports the target display size, canvas intrinsic size, path bounds, pointer type, and duration. A gesture is emitted on pointer release or cancellation. It does not prevent the page's own pointer handlers from running, and it does not record hovering without a press. For a visual interaction surface built from ordinary elements, add `data-gpp-gesture` to its container so circling, dragging, and selection gestures carry an interpretable path. The page's own `window.gpp.emit` events remain the place for semantic labels, colors, and values.

The interface transport reports interaction geometry, not screenshots or canvas pixels. Because the agent generated the interface, it can map local coordinates onto the elements it created. A page that needs the agent to know values beyond geometry should also call `window.gpp.emit` with those values.

## Storage and lifetime

Views and their event traces are stored below `$DSH_HOME/gpp/views/<viewId>/`:

- `meta.json`: title, owner session, HTML, timestamps, and optional GPP app or home metadata.
- `events.jsonl`: one recorded event per line.

GPP stores its views and app data below `$DSH_HOME/gpp/`.

The current interface is carried by a session projection, so the GPP tab and opener remain available after a page reload or a Host restart without replaying the HTML. A second projection carries one-shot open/close requests; the client applies each command once by command id and ignores stale requests. A third projection delivers one-shot structured commands from `gpp_command` to the mounted live page through `postMessage`; it never reloads the frame. The interface itself is fetched from the Host when the tab mounts. The tab header's interaction count is read from the Host when the view loads and after each accepted event batch; the Interface opener shows only the title. A view accepts at most 10000 events and 2 MiB of HTML. Event batches are retried by the browser when the Host cannot be reached.

The GPP tab always shows the session's current interface. A new render, or an explicit open of a different interface, replaces its complete document in place, which resets page-local state such as input values, focus, scroll position, and timers. Opening the current interface and closing the tab do not reload it. Closing leaves the interface current, so the Interface opener stays available. Older views remain in storage addressable by their identifiers but have no dedicated history interface.

## Security and limits

- The interface is untrusted agent-generated content. The sandbox withholds same-origin access, browser storage, modal dialogs, top-level navigation, popups, and downloads.
- The endpoints serving view HTML and receiving events are part of the authenticated `/api` channel. Only an authenticated owner connection can reach them.
- The view endpoint adds a restrictive `Content-Security-Policy: sandbox; default-src 'none'; ...` header, so navigating directly to that URL cannot run the generated scripts or embed the page. Inside the tab, the generated page's scripts run in the sandboxed iframe and can make network calls; those calls are not captured.
- Changing the theme setting does not automatically restyle a generated interface. The generated page can use its own CSS; the tab and opener chrome use DSH theme tokens.
- Hovering without pressing a pointer is not recorded, and interactions after the generated page navigates the frame away are not captured. A form submission is recorded, but the page it navigates to is outside the captured flow.
- The tab header's interaction count is host-confirmed: it is initialized from the view's stored count and updated from accepted event batches. The Interface opener shows only the title, not a count.
- `gpp_command` can only target the owning session's current interface. Delivery is one-way: the page decides whether to accept the command, and its handler executes with the same sandbox restrictions as the page script. Command results are recorded as ordinary custom events, so they share the event size and count limits.

## License

MIT. See [LICENSE](LICENSE).
