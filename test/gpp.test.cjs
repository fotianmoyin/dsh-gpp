const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const root = process.cwd()
const tempHome = fs.mkdtempSync(path.join(os.tmpdir(), 'gpp-test-home-'))
const tempWorkspace = fs.mkdtempSync(path.join(os.tmpdir(), 'gpp-test-workspace-'))
process.env.DSH_HOME = tempHome

const tools = new Map()
const skills = new Map()
const projections = new Map()
const fetchRoutes = new Map()
const preStepHandlers = []
let currentViewProjection = null

const ctx = {
  effect(fn) {
    const dispose = fn()
    return typeof dispose === 'function' ? dispose : () => {}
  },
  tools: {
    register(tool) {
      tools.set(tool.name, tool)
      return () => tools.delete(tool.name)
    },
  },
  skills: {
    register(skill) {
      skills.set(skill.name, skill)
      return () => skills.delete(skill.name)
    },
  },
  connection: {
    fetch: {
      register(route) {
        fetchRoutes.set(route.path, route)
        return () => fetchRoutes.delete(route.path)
      },
    },
  },
  sessionProjections: {
    async register(definition) {
      projections.set(definition.key, definition)
      return { stateOf: () => null, readerFor: () => () => null, dispose: async () => {} }
    },
    snapshot() { return { asOfSeq: 0, values: { viewworker: currentViewProjection } } },
  },
  agents: { get() { return undefined } },
  workingDirectory: { get() { return tempWorkspace } },
  logger: { warn() {}, info() {}, error() {} },
  on(event, handler) {
    if (event === 'agent/pre-step') preStepHandlers.push(handler)
    return () => {}
  },
}

function execFor(sessionId) {
  return { agent: { id: sessionId, session: { id: sessionId } } }
}

async function callTool(name, args) {
  const tool = tools.get(name)
  const result = await tool.execute(args, execFor('session-test'))
  if (tool.output && typeof tool.output.presentationMeta === 'function') {
    const meta = tool.output.presentationMeta(args, result)
    if (meta && meta.kind === 'viewworker') currentViewProjection = meta
  }
  return result
}

function readView(viewId) {
  return JSON.parse(fs.readFileSync(path.join(tempHome, 'gpp', 'views', viewId, 'meta.json'), 'utf8'))
}

function writeCustomApp() {
  const file = path.join(tempWorkspace, 'custom-app.md')
  fs.writeFileSync(file, `---
gpp-app: true
app-id: test-app
app-name: 测试应用
app-title: 测试界面
app-version: "1.0"
app-icon: "🧪"
app-color: "#7a5cff"
app-summary: "用于验证 GPP 主屏与启动流程的测试应用"
app-order: 5
---
# 测试应用

<!-- gpp-runtime-html:start -->
\`\`\`html
<!doctype html><html><head><title>Test</title></head><body><h1>GPP test app</h1></body></html>
\`\`\`
<!-- gpp-runtime-html:end -->
`)
}

;(async () => {
  writeCustomApp()
  const mod = await import(pathToFileURL(path.join(root, 'index.js')).href)
  await mod.apply(ctx)

  const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  assert.equal(packageJson.name, 'dsh-gpp')
  assert.equal(packageJson.version, '2.2.2')
  for (const asset of ['gpp-home.html', 'survey-app.html', 'drawing-app.html']) {
    assert.ok(packageJson.files.includes('runtime/*.html'), 'runtime page templates are published with the package')
    assert.ok(fs.existsSync(path.join(root, 'runtime', asset)), `host runtime asset ${asset} exists`)
  }
  assert.equal(mod.name, 'gpp')
  assert.match(fs.readFileSync(path.join(root, 'client.js'), 'utf8'), /id: 'dsh-gpp'/)
  assert.match(fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8'), /name: 'dsh-gpp'/)

  for (const name of [
    'gpp_render', 'gpp_render_app', 'gpp_show_page', 'gpp_list_apps', 'gpp_start', 'gpp_open_app',
    'gpp_events', 'gpp_open', 'gpp_close', 'gpp_command',
    'gpp_app_data_list', 'gpp_app_data_read', 'gpp_app_data_write',
  ]) {
    assert.ok(tools.has(name), `tool ${name} is registered`)
  }
  assert.equal(tools.size, 13, 'only GPP tool names are registered')
  assert.ok(skills.has('gpp-apps'), 'GPP application skill is registered')
  const skill = skills.get('gpp-apps')
  assert.match(skill.description, /启动GPP/)
  assert.match(skill.content, /gpp_start/)
  assert.match(skill.content, /gpp_open_app/)
  assert.match(skill.content, /gpp_show_page/)
  assert.match(skill.content, /gpp_command/)
  assert.match(skill.content, /gpp_app_data_write/)

  const list = await tools.get('gpp_list_apps').execute({}, execFor('session-test'))
  const appIds = list.apps.map(app => app.id)
  assert.deepEqual(list.apps.slice(0, 3).map(app => app.id), ['test-app', 'survey-app', 'drawing-app'])
  assert.ok(appIds.includes('survey-app') && appIds.includes('drawing-app'))
  assert.ok(!appIds.includes('gpp'), 'GPP home is not listed as an application')
  assert.equal(list.apps.find(app => app.id === 'survey-app').icon, '📋')
  assert.equal(list.apps.find(app => app.id === 'drawing-app').color, '#e26d3c')
  assert.equal(list.apps.find(app => app.id === 'drawing-app').title, 'AI 画板')
  assert.equal(list.apps.find(app => app.id === 'drawing-app').version, '3.3')
  assert.equal(list.apps.find(app => app.id === 'survey-app').version, '1.8')
  assert.deepEqual(list.apps.find(app => app.id === 'survey-app').pages.map(page => page.id),
    ['survey-app.home', 'survey-app.question', 'survey-app.review', 'survey-app.detail'])
  assert.deepEqual(list.apps.find(app => app.id === 'drawing-app').pages.map(page => page.id),
    ['drawing-app.home', 'drawing-app.canvas'])

  // Opening this repository as a workspace must not downgrade the bundled
  // documents discovered there into custom, template-less workspace apps.
  const workspaceDirectory = ctx.workingDirectory.get
  ctx.workingDirectory.get = () => root
  let repositoryList
  try {
    repositoryList = await tools.get('gpp_list_apps').execute({}, execFor('session-repository'))
  } finally {
    ctx.workingDirectory.get = workspaceDirectory
  }
  for (const appId of ['survey-app', 'drawing-app']) {
    const app = repositoryList.apps.find(item => item.id === appId)
    assert.equal(app.source, 'builtin', `${appId} in the repository is still a bundled app`)
    assert.ok(app.pages.length > 0, `${appId} keeps its registered pages when its source is in the workspace`)
  }

  const home = await callTool('gpp_start', {})
  assert.equal(home.title, 'GPP')
  assert.equal(home.appCount, list.appCount)
  assert.ok(home.apps.some(app => app.id === 'test-app'))
  assert.equal(readView(home.viewId).gpp.kind, 'home')
  const homeHtml = readView(home.viewId).html
  assert.match(homeHtml, /GPP OS/)
  assert.match(homeHtml, /Genuine People Personalities/)
  assert.match(homeHtml, /gpp-open-app/)
  assert.match(homeHtml, /window\.gpp/)
  assert.doesNotMatch(homeHtml, /window\.viewworker/)
  assert.match(homeHtml, /调查问卷/)
  assert.match(homeHtml, /📋/)
  assert.match(homeHtml, /id="screenViewport"/)
  assert.match(homeHtml, /id="screenTrack"/)
  assert.match(homeHtml, /id="overviewScreen"/)
  assert.match(homeHtml, /id="overviewEmpty"/)
  assert.match(homeHtml, /id="screenStatus"/)
  assert.match(homeHtml, /id="pager"/)
  assert.match(homeHtml, /id="dock"/)
  assert.match(homeHtml, /data-gpp-gesture/)
  assert.match(homeHtml, /gpp-home-screen/)
  assert.match(homeHtml, /dock-app/)
  assert.match(homeHtml, /PAGE_SIZE = 8/)
  assert.match(homeHtml, /DOCK_SIZE = 4/)
  assert.match(homeHtml, /updateScreenAccessibility/)
  assert.match(homeHtml, /setAttribute\('inert'/)
  assert.match(homeHtml, /emitGpp\('gpp-open-app'/)
  assert.match(homeHtml, /window\.addEventListener\('click'/)

  const route = fetchRoutes.get('/api/viewworker/view')
  assert.ok(route, 'view route is registered')
  const response = await route.fetch(new Request(`http://localhost/api/viewworker/view?viewId=${encodeURIComponent(home.viewId)}`))
  assert.equal(response.status, 200)
  const homeMeta = JSON.parse(Buffer.from(response.headers.get('x-viewworker-gpp-meta'), 'base64').toString('utf8'))
  assert.equal(homeMeta.kind, 'home', 'view route exposes GPP home metadata to the client')
  const served = await response.text()
  assert.match(served, /window\.gpp = \{/, 'served page carries the GPP bridge')
  assert.doesNotMatch(served, /window\.viewworker/, 'served page has no ViewWorker bridge alias')
  assert.match(served, /data-viewworker-bridge/, 'the interface bridge is injected')

  const survey = await callTool('gpp_open_app', {
    app: '调查问卷应用',
    replacements: { responses: [], flash: null },
  })
  assert.equal(survey.appId, 'survey-app')
  assert.equal(survey.title, '调查问卷')
  assert.notEqual(survey.viewId, home.viewId)
  assert.equal(survey.updated, false)
  assert.match(readView(survey.viewId).html, /客户满意度调查/)
  const surveyHtml = readView(survey.viewId).html
  assert.match(surveyHtml, /id="surveyGrid"/)
  assert.match(surveyHtml, /调查模板/)
  assert.match(surveyHtml, /产品体验反馈/)
  assert.match(surveyHtml, /员工满意度调查/)
  assert.match(surveyHtml, /活动反馈调查/)
  assert.match(surveyHtml, /客户服务回访/)
  assert.match(surveyHtml, /survey-card/)
  assert.match(surveyHtml, /class="view sheet"/)
  assert.match(surveyHtml, /startNewSurvey/)
  assert.match(surveyHtml, /start-new/)
  assert.doesNotMatch(surveyHtml, /class="app-header"/)
  assert.doesNotMatch(surveyHtml, /id="pageTitle"/)
  assert.doesNotMatch(surveyHtml, /id="headerCount"/)
  let surveyMeta = readView(survey.viewId).gpp
  assert.equal(surveyMeta.kind, 'app')
  assert.equal(surveyMeta.appId, 'survey-app')
  assert.equal(surveyMeta.appIcon, '📋')
  assert.equal(surveyMeta.appColor, '#2f6fed')
  assert.equal(surveyMeta.homeViewId, home.viewId)
  const surveyResponse = await route.fetch(new Request(`http://localhost/api/viewworker/view?viewId=${encodeURIComponent(survey.viewId)}`))
  assert.equal(surveyResponse.status, 200)
  const surveyRouteMeta = JSON.parse(Buffer.from(surveyResponse.headers.get('x-viewworker-gpp-meta'), 'base64').toString('utf8'))
  assert.equal(surveyRouteMeta.kind, 'app', 'view route exposes GPP app metadata to the client')
  await surveyResponse.text()

  const surveyAgain = await callTool('gpp_open_app', {
    app: 'survey-app',
    view_id: survey.viewId,
    replacements: { responses: [], flash: { kind: 'success', text: '已保存' } },
  })
  assert.equal(surveyAgain.updated, true)
  assert.equal(surveyAgain.viewId, survey.viewId)
  surveyMeta = readView(survey.viewId).gpp
  assert.equal(surveyMeta.homeViewId, home.viewId, 'updating an app view keeps its GPP home link')

  const drawing = await callTool('gpp_open_app', { app: 'drawing-app' })
  assert.equal(drawing.appId, 'drawing-app')
  assert.equal(readView(drawing.viewId).title, 'AI 画板')
  assert.equal(readView(drawing.viewId).gpp.kind, 'app')
  assert.equal(readView(drawing.viewId).gpp.homeViewId, home.viewId, 'opening another app carries the GPP home link')
  const drawingHtml = readView(drawing.viewId).html
  assert.match(drawingHtml, /AI 画板/)
  assert.match(drawingHtml, /我爱GPP/)
  assert.match(drawingHtml, /id: 'slogan'/)
  assert.doesNotMatch(drawingHtml, /<h1\b/, 'GPP app bar supplies the title, not the page content')
  assert.doesNotMatch(drawingHtml, /class="eyebrow"/)
  assert.equal(readView(drawing.viewId).title, 'AI 画板')
  assert.match(drawingHtml, /viewBox="0 0 900 1200"/)
  assert.match(drawingHtml, /preserveAspectRatio="xMidYMid slice"/)
  assert.match(drawingHtml, /getScreenCTM/)
  assert.match(drawingHtml, /path: sampleAnnotationPath/)
  assert.match(drawingHtml, /id="worldLayer"/)
  assert.match(drawingHtml, /id="viewBadge"/)
  assert.match(drawingHtml, /id="markTool"/)
  assert.match(drawingHtml, /id="moveTool"/)
  assert.match(drawingHtml, /addEventListener\('wheel'/)
  assert.match(drawingHtml, /board-view/)
  assert.match(drawingHtml, /Math\.hypot/)
  assert.match(drawingHtml, /boardSvg/)
  assert.match(drawingHtml, /board-annotate/)
  assert.match(drawingHtml, /replace-artwork/)
  assert.match(drawingHtml, /window\.gpp\.onCommand\(runAgentCommand\)/)
  assert.doesNotMatch(drawingHtml, /draw-circle|draw-stroke|canvas-clear/)
  assert.doesNotMatch(drawingHtml, /border: 2px solid var\(--canvas-edge\)/)
  assert.match(drawingHtml, /\.board-frame \{[^}]*border: 0;/)
  assert.match(drawingHtml, /\.studio \{[^}]*padding: 0;/)
  assert.doesNotMatch(drawingHtml, /class="topbar"/)
  assert.doesNotMatch(drawingHtml, /id="canvasHint"/)
  assert.match(drawingHtml, /id="homeView"/)
  assert.match(drawingHtml, /id="newCanvasButton"/)
  assert.match(drawingHtml, /id="worksGrid"/)
  assert.match(drawingHtml, /id="saveImageButton"/)
  assert.match(drawingHtml, /artwork-save-chunk/)
  assert.match(drawingHtml, /artwork-save-complete/)
  assert.match(drawingHtml, /artwork-new/)
  assert.match(drawingHtml, /:works\*\/\[\]/)
  const shapeCountIndex = drawingHtml.indexOf('id="shapeCount"')
  const statusIndex = drawingHtml.indexOf('id="status"')
  const viewBadgeIndex = drawingHtml.indexOf('id="viewBadge"')
  const boardIndex = drawingHtml.indexOf('id="boardSvg"')
  const markToolIndex = drawingHtml.indexOf('id="markTool"')
  const markerIndex = drawingHtml.indexOf('class="marker-chip"')
  const clearIndex = drawingHtml.indexOf('id="clearMarks"')
  assert.ok(shapeCountIndex > 0 && statusIndex > shapeCountIndex, 'status sits after the shape count')
  assert.ok(viewBadgeIndex > statusIndex && viewBadgeIndex < boardIndex, 'zoom badge follows the status')
  assert.ok(boardIndex > 0 && markToolIndex > boardIndex && markerIndex > boardIndex && clearIndex > boardIndex, 'tool switch, marker reminder and clear button sit below the canvas')
  const drawingWithArtwork = await callTool('gpp_open_app', {
    app: 'drawing-app',
    view_id: drawing.viewId,
    replacements: {
      artwork: [{ id: 'unit-square', type: 'rect', x: 10, y: 10, width: 80, height: 80, fill: '#ff0000' }],
      works: [{ workId: 'work-test', title: '测试作品', createdAt: '2026-12-24T06:30:00.000Z', artwork: [{ id: 'work-square', type: 'rect', x: 0, y: 0, width: 40, height: 40, fill: '#00ff00' }] }],
      flash: { kind: 'success', text: '图片已保存' },
    },
  })
  assert.equal(drawingWithArtwork.updated, true)
  assert.match(readView(drawing.viewId).html, /"id":"unit-square"/, 'drawing app injects saved artwork through the artwork replacement marker')
  const drawingWithWorks = readView(drawing.viewId).html
  assert.match(drawingWithWorks, /"workId":"work-test"/, 'drawing app injects saved works through the works marker')
  assert.match(drawingWithWorks, /"title":"测试作品"/)
  assert.match(drawingWithWorks, /"kind":"success"/)
  const customDocument = await callTool('gpp_render_app', { path: 'custom-app.md', replacements: {} })
  assert.equal(customDocument.updated, false)
  const customView = readView(customDocument.viewId)
  assert.equal(customView.gpp.kind, 'app', 'a gpp-app Markdown document gets GPP app chrome metadata through render_app')
  assert.equal(customView.gpp.appId, 'test-app')
  assert.equal(customView.gpp.homeViewId, home.viewId)
  assert.match(customView.html, /GPP test app/)

  for (const doc of ['system/gpp-home.md', 'apps/survey-app.md', 'apps/drawing-app.md']) {
    const markdown = fs.readFileSync(path.join(root, doc), 'utf8')
    assert.doesNotMatch(markdown, /gpp-runtime-html:(?:start|end)/, `${doc} carries no embedded template code`)
    assert.doesNotMatch(markdown, /<!doctype html/i, `${doc} stays a text contract`)
  }
  assert.match(fs.readFileSync(path.join(root, 'apps/survey-app.md'), 'utf8'), /survey-app\.question/)
  const drawingDoc = fs.readFileSync(path.join(root, 'apps/drawing-app.md'), 'utf8')
  const drawingRuntime = fs.readFileSync(path.join(root, 'runtime/drawing-app.html'), 'utf8')
  assert.match(drawingDoc, /drawing-app\.canvas/)
  assert.match(drawingDoc, /\| `continue-drawing` \| — \| 从画板首页原地进入当前画布/)
  assert.match(drawingDoc, /gpp_command` 发送 `continue-drawing`/)
  assert.match(drawingRuntime, /if \(type === 'continue-drawing'\) \{\s*showCanvas\(\);\s*return \{ message: '已进入当前画布', state: boardSummary\(\) \};/)

  const overview = await callTool('gpp_show_page', { page: 'gpp.home.overview' })
  assert.equal(overview.pageId, 'gpp.home.overview')
  assert.equal(overview.appCount, list.appCount)
  assert.equal(readView(overview.viewId).gpp.kind, 'home')
  assert.match(readView(overview.viewId).html, /var INITIAL_PAGE = [^\n]*"overview"/)
  assert.match(readView(overview.viewId).html, /test-app/)

  const question = await callTool('gpp_show_page', {
    page: 'survey-app.question',
    replacements: {
      surveyId: 'product-experience',
      index: 2,
      phase: 'answer',
      answers: { q1: 'AI 画板' },
      responses: [],
      flash: null,
    },
  })
  assert.equal(question.pageId, 'survey-app.question')
  assert.equal(question.updated, false)
  assert.equal(readView(question.viewId).gpp.appId, 'survey-app')
  const questionHtml = readView(question.viewId).html
  assert.match(questionHtml, /var INITIAL_PAGE = [^\n]*"question"/)
  assert.match(questionHtml, /var INITIAL_SURVEY_ID = [^\n]*"product-experience"/)
  assert.match(questionHtml, /"q1":"AI 画板"/)

  const review = await callTool('gpp_show_page', {
    page: 'survey-app.review',
    view_id: question.viewId,
    replacements: { surveyId: 'product-experience', answers: { q1: 'AI 画板' }, responses: [], flash: null },
  })
  assert.equal(review.updated, true)
  assert.equal(review.viewId, question.viewId)
  assert.equal(review.pageId, 'survey-app.review')
  assert.match(readView(review.viewId).html, /var INITIAL_PAGE = [^\n]*"review"/)

  const canvas = await callTool('gpp_show_page', {
    page: 'drawing-app.canvas',
    view_id: drawing.viewId,
    replacements: {
      artwork: [{ id: 'canvas-square', type: 'rect', x: 1, y: 2, width: 30, height: 40, fill: '#123456' }],
      works: [],
      flash: null,
    },
  })
  assert.equal(canvas.updated, true)
  assert.equal(canvas.viewId, drawing.viewId)
  assert.equal(canvas.pageId, 'drawing-app.canvas')
  const canvasHtml = readView(canvas.viewId).html
  assert.match(canvasHtml, /var INITIAL_PAGE = [^\n]*"canvas"/)
  assert.match(canvasHtml, /"id":"canvas-square"/)

  const pageFromHome = await callTool('gpp_show_page', { page: 'drawing-app.home', view_id: home.viewId })
  assert.notEqual(pageFromHome.viewId, home.viewId, 'a page request never overwrites the GPP home view')
  assert.equal(readView(home.viewId).gpp.kind, 'home')
  await assert.rejects(
    callTool('gpp_show_page', { page: 'gpp.home.apps', replacements: { apps: [] } }),
    /does not accept replacements "apps"/,
  )
  await assert.rejects(
    callTool('gpp_show_page', { page: 'survey-app.home', replacements: { surveyId: 'product-experience' } }),
    /does not accept replacements "surveyId"/,
  )
  await assert.rejects(
    callTool('gpp_show_page', { page: 'survey-app.html' }),
    /unknown page/,
  )

  const wakeMessages = []
  ctx.agents.get = () => ({
    status: 'idle',
    followup(message) { wakeMessages.push(message) },
  })
  const eventsRoute = fetchRoutes.get('/api/viewworker/events')
  assert.ok(eventsRoute, 'events route is registered')
  async function postEvents(viewId, events) {
    return eventsRoute.fetch(new Request('http://localhost/api/viewworker/events', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ viewId, events }),
    }))
  }
  const clickResponse = await postEvents(home.viewId, [{ type: 'click', ts: Date.now(), localX: 12, localY: 18 }])
  assert.equal(clickResponse.status, 200)
  await new Promise(resolve => setTimeout(resolve, 450))
  assert.equal(wakeMessages.length, 1, 'an ordinary interaction wakes the agent')
  const clickText = wakeMessages[0].content.map(part => part.text || '').join('')
  assert.match(clickText, /GPP captured 1 new interaction/)
  const launcherResponse = await postEvents(home.viewId, [{
    type: 'custom',
    name: 'gpp-open-app',
    ts: Date.now(),
    data: { appId: 'drawing-app', appName: 'AI 画板' },
  }])
  assert.equal(launcherResponse.status, 200)
  await new Promise(resolve => setTimeout(resolve, 450))
  assert.equal(wakeMessages.length, 2, 'a GPP launcher click wakes the agent')
  const launcherText = wakeMessages[1].content.map(part => part.text || '').join('')
  assert.match(launcherText, /GPP launcher request/)
  assert.match(launcherText, /drawing-app/)
  assert.match(launcherText, /gpp_open_app/)
  // The title bar belongs to the currently active page. Events from an older,
  // already replaced app view must not reach the shared agent.
  const returnResponse = await postEvents(pageFromHome.viewId, [{
    type: 'custom',
    name: 'gpp-return-home',
    ts: Date.now(),
    data: { appId: 'drawing-app', appTitle: 'AI 画板', homeViewId: home.viewId },
  }])
  assert.equal(returnResponse.status, 200)
  await new Promise(resolve => setTimeout(resolve, 450))
  assert.equal(wakeMessages.length, 3, 'the GPP app bar return request wakes the agent')
  const returnText = wakeMessages[2].content.map(part => part.text || '').join('')
  assert.match(returnText, /GPP return-home request/)
  assert.match(returnText, /gpp_start/)
  assert.match(returnText, new RegExp(home.viewId))
  const returnedHome = await callTool('gpp_start', { view_id: home.viewId })
  assert.equal(returnedHome.updated, true)
  assert.equal(returnedHome.viewId, home.viewId)
  assert.equal(readView(home.viewId).gpp.kind, 'home')
  const guardedOpen = await callTool('gpp_open_app', { app: 'survey-app', view_id: home.viewId })
  assert.notEqual(guardedOpen.viewId, home.viewId, 'opening an app never overwrites the GPP home view')
  assert.equal(readView(home.viewId).gpp.kind, 'home')
  const generic = await callTool('gpp_render', { title: 'Generic Interface', html: '<!doctype html><html><body>generic</body></html>' })
  assert.equal(readView(generic.viewId).gpp, undefined)
  const fromGeneric = await callTool('gpp_open_app', { app: 'drawing-app' })
  assert.equal(readView(fromGeneric.viewId).gpp.homeViewId, home.viewId, 'a stored GPP home is reused even when the app is launched from a generic view')

  const runningWakeMessages = []
  let whenIdleCalls = 0
  ctx.agents.get = () => ({
    status: 'running',
    followup(message) { runningWakeMessages.push(message) },
    whenIdle() {
      whenIdleCalls += 1
      return new Promise(() => {})
    },
  })
  const whileRunning = await postEvents(generic.viewId, [{ type: 'click', ts: Date.now(), localX: 1, localY: 2 }])
  assert.equal(whileRunning.status, 200)
  await new Promise(resolve => setTimeout(resolve, 450))
  assert.equal(whenIdleCalls, 0, 'a running agent does not postpone delivery until the whole agent becomes idle')
  assert.equal(runningWakeMessages.length, 1, 'followup accepts an interaction notice while the agent is running')
  const whileRunningText = runningWakeMessages[0].content.map(part => part.text || '').join('')
  assert.match(whileRunningText, /GPP captured 1 new interaction/)
  assert.match(whileRunningText, /seq 1-1/)
  const whileStillRunning = await postEvents(generic.viewId, [{ type: 'click', ts: Date.now(), localX: 3, localY: 4 }])
  assert.equal(whileStillRunning.status, 200)
  await new Promise(resolve => setTimeout(resolve, 450))
  assert.equal(runningWakeMessages.length, 2, 'a later interaction wakes the running agent without replaying the acknowledged event')
  const whileStillRunningText = runningWakeMessages[1].content.map(part => part.text || '').join('')
  assert.match(whileStillRunningText, /GPP captured 1 new interaction/)
  assert.match(whileStillRunningText, /seq 2-2/)

  // A regular interaction runs in a dedicated lightweight operator instead of
  // growing the owner conversation's context and serialising behind its turns.
  // Use a non-GPP page here: interactions on an app page now belong to that
  // app's own dedicated AI session.
  const operatorBase = await callTool('gpp_render', {
    title: 'Operator Base',
    html: '<!doctype html><html><body>operator base</body></html>',
  })
  const ownerFollowups = []
  const ownerEvents = []
  let createdOperator = null
  const ownerAgent = {
    id: 'session-test',
    session: {
      id: 'session-test',
      seq: 0,
      append(inputs) {
        for (const [type, data, options] of inputs) {
          ownerAgent.session.seq += 1
          ownerEvents.push({ type, data, options, seq: ownerAgent.session.seq })
        }
        return ownerAgent.session.seq
      },
    },
    status: 'running',
    options: { provider: 'provider-a', model: 'model-a', reasoningEffort: 'low', maxTokens: 1024 },
    model: { current: () => ({ model: 'model-fast', reasoningEffort: 'medium' }) },
    followup(message) { ownerFollowups.push(message) },
  }
  const createOptions = []
  let operatorFollowups = []
  const operatorEvents = []
  let operatorSection = null
  let operatorRestriction = null
  ctx.agents.get = (id) => id === 'operator-one' ? createdOperator : ownerAgent
  ctx.agents.create = async (options) => {
    createOptions.push(options)
    createdOperator = {
      id: 'operator-one',
      session: {
        id: 'operator-one',
        get seq() { return operatorEvents.length },
        snapshotEvents(fromSeq = 0) {
          return operatorEvents.filter(event => event.seq >= fromSeq)
        },
      },
      followup(message) {
        operatorFollowups.push(message)
        if (message.source && (message.source.form === 'chat' || message.source.form === 'dialog')) {
          operatorEvents.push({ type: 'user/message', data: message, seq: operatorEvents.length + 1 })
          setTimeout(() => {
            operatorEvents.push({
              type: 'assistant/message',
              data: { message: { role: 'assistant', content: [{ type: 'text', text: '已添加一架飞机。' }] } },
              seq: operatorEvents.length + 1,
            })
          }, 5)
        }
      },
      whenIdle() { return new Promise(resolve => setTimeout(resolve, 25)) },
    }
    options.setup({
      systemPrompt: {
        section(section) {
          operatorSection = section
          return () => {}
        },
      },
      tools: {
        restrict(restriction) {
          operatorRestriction = restriction
          return () => {}
        },
      },
    }, createdOperator)
    return { agent: createdOperator, dispose: async () => {} }
  }
  const operatorFirst = await postEvents(operatorBase.viewId, [{ type: 'click', ts: Date.now(), localX: 5, localY: 6 }])
  assert.equal(operatorFirst.status, 200)
  await new Promise(resolve => setTimeout(resolve, 450))
  assert.equal(createOptions.length, 1, 'the first automatic interaction creates one dedicated operator')
  assert.match(createOptions[0].sessionId, /^gpp-operator-/, 'the operator gets its own session')
  assert.equal(createOptions[0].meta.parentSession, 'session-test')
  assert.equal(createOptions[0].meta.origin, 'subagent')
  assert.equal(createOptions[0].meta.cwd, tempWorkspace)
  assert.equal(createOptions[0].agentOptions.model, 'model-fast', 'the operator inherits the current model selection')
  assert.equal(createOptions[0].agentOptions.provider, 'provider-a')
  assert.equal(createOptions[0].agentOptions.maxTokens, 1024)
  assert.equal(operatorSection.name, 'gpp-operator')
  assert.equal(operatorSection.order, 900)
  assert.equal(operatorSection.complete, true)
  assert.match(operatorSection.text, /# GPP Operator/)
  assert.match(operatorSection.text, /gpp_show_page/)
  assert.match(operatorSection.text, /drawing-app\.canvas/)
  assert.ok(operatorRestriction && Array.isArray(operatorRestriction.allow), 'the operator may only use GPP page tools')
  assert.ok(operatorRestriction.allow.includes('gpp_command'))
  assert.ok(!operatorRestriction.allow.includes('gpp_close'), 'the operator cannot close the whole GPP viewer')
  assert.ok(!operatorRestriction.allow.some(name => name.startsWith('gpp_app_data_')), 'the GPP operator cannot touch an app\'s business data')
  assert.equal(operatorFollowups.length, 1, 'the operator receives the interaction notice')
  assert.equal(ownerFollowups.length, 0, 'the owner conversation is not woken for a regular interaction')
  const operatorText = operatorFollowups[0].content.map(part => part.text || '').join('')
  assert.match(operatorText, /GPP captured 1 new interaction/)
  assert.match(operatorText, /never read, regenerate or send page HTML/)

  const operatorExec = execFor('operator-one')
  const liveRoute = fetchRoutes.get('/api/viewworker/live')
  assert.ok(liveRoute, 'the client live-state route is registered')
  const readLive = async (ownerId, tab = false) => {
    const response = await liveRoute.fetch(new Request(`http://localhost/api/viewworker/live?ownerId=${encodeURIComponent(ownerId)}${tab ? '&tab=1' : ''}`))
    return { status: response.status, body: await response.json() }
  }
  const presenceRoute = fetchRoutes.get('/api/viewworker/presence')
  assert.ok(presenceRoute, 'the GPP tab presence route is registered')
  const reportPresence = async (open) => {
    const current = await readLive('session-test')
    const viewId = current.body.active ? current.body.active.viewId : ''
    const response = await presenceRoute.fetch(new Request('http://localhost/api/viewworker/presence', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ viewId, open }),
    }))
    return { status: response.status, body: await response.json() }
  }
  assert.equal((await readLive('')).status, 400)
  // Keep this regression focused on the existing GPP operator. With app agent
  // creation disabled temporarily, the operator still owns and renders pages
  // for the owner session, as before.
  const appAgentCreator = ctx.agents.create
  ctx.agents.create = undefined
  const operatorCanvas = await tools.get('gpp_show_page').execute({ page: 'drawing-app.canvas' }, operatorExec)
  assert.equal(operatorCanvas.pageId, 'drawing-app.canvas')
  assert.equal(readView(operatorCanvas.viewId).sessionId, 'session-test', 'operator pages belong to the owner session')
  const liveAfterPage = await readLive('session-test')
  assert.equal(liveAfterPage.status, 200)
  assert.equal(liveAfterPage.body.active.viewId, operatorCanvas.viewId, 'live state publishes the operator page to the owner tab')
  assert.ok(liveAfterPage.body.active.renderId)
  assert.ok(liveAfterPage.body.active.stamp > 0)
  assert.equal(liveAfterPage.body.command, null)
  const operatorCommand = await tools.get('gpp_command').execute({
    command: { type: 'replace-artwork', artwork: [] },
  }, operatorExec)
  assert.equal(operatorCommand.viewId, operatorCanvas.viewId)
  const liveAfterCommand = await readLive('session-test')
  assert.equal(liveAfterCommand.body.command.commandId, operatorCommand.commandId)
  assert.equal(liveAfterCommand.body.command.command.type, 'replace-artwork')
  const operatorBack = await callTool('gpp_render', {
    title: 'Operator Back',
    html: '<!doctype html><html><body>operator back</body></html>',
  })
  ctx.agents.create = appAgentCreator
  const operatorSecond = await postEvents(operatorBack.viewId, [{ type: 'click', ts: Date.now(), localX: 2, localY: 3 }])
  assert.equal(operatorSecond.status, 200)
  await new Promise(resolve => setTimeout(resolve, 450))
  assert.equal(createOptions.length, 1, 'the same owner keeps reusing its operator')
  assert.equal(operatorFollowups.length, 2, 'the existing operator receives later interactions')
  assert.equal(ownerFollowups.length, 0, 'the owner conversation stays untouched')

  // A plain human message typed in the main composer while the GPP tab is
  // active goes to that same operator. The main model is never entered; the
  // operator's short answer is recorded once in the owner session.
  assert.equal(preStepHandlers.length, 1, 'the plugin registers one pre-step chat router')
  const humanMessage = {
    id: 'human-1',
    role: 'user',
    content: [{ type: 'text', text: '给画板加一架飞机' }],
    source: { kind: 'user', rpcId: 'rpc-1' },
  }
  let passedWithoutTabPresence = false
  await preStepHandlers[0]({
    agent: ownerAgent,
    turn: 4,
    step: 1,
    signal: new AbortController().signal,
    modelSelection: { provider: 'provider-a', model: 'model-fast' },
    messages: [humanMessage],
  }, () => {
    passedWithoutTabPresence = true
    return { kind: 'enter', messages: [humanMessage] }
  })
  assert.equal(passedWithoutTabPresence, true, 'a stored view alone does not capture the main composer')
  assert.equal(operatorFollowups.length, 2, 'no operator turn is created without a mounted GPP tab')
  await readLive('session-test', true)
  let mainModelCalled = false
  const routed = await preStepHandlers[0]({
    agent: ownerAgent,
    turn: 4,
    step: 1,
    signal: new AbortController().signal,
    modelSelection: { provider: 'provider-a', model: 'model-fast' },
    messages: [humanMessage],
  }, () => {
    mainModelCalled = true
    return { kind: 'enter', messages: [humanMessage] }
  })
  assert.deepEqual(routed, { kind: 'enter', messages: [] })
  assert.equal(mainModelCalled, false, 'the large main conversation is not entered for a routed GPP chat request')
  assert.equal(operatorFollowups.length, 3, 'the live operator receives the owner chat text')
  assert.equal(operatorFollowups[2].source.form, 'chat')
  const chatText = operatorFollowups[2].content.map(part => part.text || '').join('')
  assert.match(chatText, /给画板加一架飞机/)
  assert.match(chatText, /这是用户本人对当前界面的操作请求/)
  assert.deepEqual(ownerEvents.map(event => event.type), [
    'step/start', 'user/message', 'assistant/message', 'step/end',
  ])
  assert.equal(ownerEvents[1].data, humanMessage, 'the original user message is preserved in the owner log')
  assert.equal(ownerEvents[2].data.turn, 4)
  assert.equal(ownerEvents[2].data.step, 1)
  assert.equal(ownerEvents[2].data.stream.length, 0)
  assert.equal(ownerEvents[2].data.message.source.kind, 'model')
  assert.equal(ownerEvents[2].data.message.source.provider, 'provider-a')
  assert.equal(ownerEvents[2].data.message.content[0].text, '已添加一架飞机。')
  assert.equal(ownerFollowups.length, 0, 'routed chat does not duplicate the request in the owner inbox')

  const presenceClosed = await reportPresence(false)
  assert.equal(presenceClosed.status, 200)
  let passedAfterTabHidden = false
  await preStepHandlers[0]({
    agent: ownerAgent,
    turn: 99,
    step: 1,
    signal: new AbortController().signal,
    modelSelection: { provider: 'provider-a', model: 'model-fast' },
    messages: [{ ...humanMessage, id: 'human-hidden', source: { kind: 'user', rpcId: 'rpc-hidden' } }],
  }, () => {
    passedAfterTabHidden = true
    return { kind: 'enter', messages: [humanMessage] }
  })
  assert.equal(passedAfterTabHidden, true, 'hiding the GPP tab immediately releases the main composer')
  assert.equal(operatorFollowups.length, 3, 'a composer message after the tab hides stays in the main session')

  await callTool('gpp_close', {})
  let passThrough = null
  const closedDecision = await preStepHandlers[0]({
    agent: ownerAgent,
    turn: 5,
    step: 1,
    signal: new AbortController().signal,
    modelSelection: { provider: 'provider-a', model: 'model-fast' },
    messages: [{ ...humanMessage, id: 'human-2', source: { kind: 'user', rpcId: 'rpc-2' } }],
  }, () => {
    passThrough = 'next'
    return { kind: 'enter', messages: [humanMessage] }
  })
  assert.equal(passThrough, 'next', 'normal chat goes back to the owner when the GPP tab is closed')
  assert.equal(closedDecision.kind, 'enter')
  assert.equal(operatorFollowups.length, 3, 'closed GPP does not wake the operator')

  // ───────────────────────────────────────────────────────────────────────
  // Title-bar dialog → dedicated app AI sessions → restore the GPP AI
  // ───────────────────────────────────────────────────────────────────────
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
  async function waitFor(predicate, label, timeout = 2000) {
    const startedAt = Date.now()
    while (!(await predicate())) {
      if (Date.now() - startedAt > timeout) throw new Error(`timed out waiting for ${label}`)
      await delay(10)
    }
  }
  const chatRoute = fetchRoutes.get('/api/viewworker/chat')
  assert.ok(chatRoute, 'the title-bar dialogue route is registered')
  async function chatGet(ownerId, viewId) {
    const query = new URLSearchParams({ ownerId, viewId })
    const response = await chatRoute.fetch(new Request(`http://localhost/api/viewworker/chat?${query.toString()}`))
    return { status: response.status, body: await response.json() }
  }
  async function chatPost(ownerId, viewId, text) {
    const response = await chatRoute.fetch(new Request('http://localhost/api/viewworker/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ownerId, viewId, text }),
    }))
    return { status: response.status, body: await response.json() }
  }

  // App agents are real child sessions: same owner/model inheritance, a
  // narrowly scoped GPP tool set, and complete application-local instructions.
  const appAgents = new Map()
  const appCreateOptions = []
  let appReplies = 0
  ctx.agents.create = async (options) => {
    appCreateOptions.push(options)
    const events = []
    const agent = {
      id: options.sessionId,
      kind: 'app',
      status: 'idle',
      options: options.agentOptions,
      model: { current: () => ({ provider: 'provider-a', model: 'model-fast', reasoningEffort: 'medium' }) },
      sections: [],
      restrictions: [],
      followups: [],
      events,
      disposed: false,
      replyDelay: 5,
      session: {
        id: options.sessionId,
        get seq() { return events.length },
        snapshotEvents(fromSeq = 0) { return events.filter(event => event.seq >= fromSeq) },
        append(inputs) {
          for (const [type, data] of inputs) events.push({ type, data, seq: events.length + 1 })
          return events.length
        },
      },
      followup(message) {
        agent.followups.push(message)
        events.push({ type: 'user/message', data: message, seq: events.length + 1 })
        const form = message.source && message.source.form
        if (form === 'dialog' || form === 'chat') {
          if (agent.manualReply === true) return
          const text = message.content.map(part => part.text || '').join('')
          const replyDelay = agent.replyDelay
          setTimeout(() => {
            if (agent.disposed) return
            appReplies += 1
            events.push({
              type: 'assistant/message',
              data: { message: { role: 'assistant', content: [{ type: 'text', text: `已处理：${text}` }] } },
              seq: events.length + 1,
            })
          }, replyDelay)
        }
      },
      whenIdle() { return new Promise(resolve => setTimeout(resolve, 5)) },
    }
    options.setup({
      systemPrompt: {
        section(section) {
          agent.sections.push(section)
          return () => {}
        },
      },
      tools: {
        restrict(restriction) {
          agent.restrictions.push(restriction)
          return () => {}
        },
      },
    }, agent)
    appAgents.set(agent.id, agent)
    return { agent, dispose: async () => { agent.disposed = true } }
  }
  ctx.agents.get = (id) => id === 'operator-one' ? createdOperator : (appAgents.get(id) || ownerAgent)

  const returned = await callTool('gpp_start', { view_id: home.viewId })
  assert.equal(returned.viewId, home.viewId)
  assert.equal(readView(home.viewId).gpp.kind, 'home')

  // A wake notice in the operator log must stay invisible in the title-bar
  // chat, just like old main-composer traffic.
  operatorEvents.push({
    type: 'user/message',
    data: {
      id: 'notice-1',
      role: 'user',
      content: [{ type: 'text', text: 'GPP captured a click' }],
      source: { kind: 'viewworker', form: 'notice', viewId: home.viewId },
    },
    seq: operatorEvents.length + 1,
  })
  const homeChatBefore = await chatGet('session-test', home.viewId)
  assert.equal(homeChatBefore.status, 200)
  assert.equal(homeChatBefore.body.ok, true)
  assert.deepEqual(homeChatBefore.body.target, { kind: 'home', viewId: home.viewId, title: 'GPP', appId: null })
  assert.equal(homeChatBefore.body.ready, true, 'the GPP operator already exists and serves the home dialogue')
  assert.deepEqual(homeChatBefore.body.messages, [], 'only direct dialog turns are shown, not notices or main-composer chat')
  assert.equal(homeChatBefore.body.busy, false)
  assert.equal(homeChatBefore.body.activity, null, 'an idle dialog exposes no activity indicator')

  const operatorDialogStart = operatorEvents.filter(event => event.type === 'assistant/message').length
  const homeSent = await chatPost('session-test', home.viewId, '在 GPP 主屏打开 AI 画板')
  assert.equal(homeSent.status, 202)
  assert.deepEqual(homeSent.body, { ok: true, accepted: true })
  assert.equal(operatorFollowups.length, 4, 'the home dialogue uses the existing GPP operator')
  assert.equal(operatorFollowups[3].source.kind, 'viewworker')
  assert.equal(operatorFollowups[3].source.form, 'dialog')
  assert.equal(operatorFollowups[3].source.viewId, home.viewId)
  await waitFor(() => operatorEvents.filter(event => event.type === 'assistant/message').length > operatorDialogStart, 'the GPP operator answer')
  await waitFor(async () => {
    const state = await chatGet('session-test', home.viewId)
    return state.body.messages.length === 2 && state.body.busy === false
  }, 'the home dialogue transcript')
  const homeChatAfter = await chatGet('session-test', home.viewId)
  assert.deepEqual(homeChatAfter.body.messages.map(message => [message.role, message.text]), [
    ['user', '在 GPP 主屏打开 AI 画板'],
    ['assistant', '已添加一架飞机。'],
  ])
  assert.deepEqual(ownerFollowups, [], 'title-bar dialogue never duplicates into the owner inbox')
  assert.equal(ownerEvents.length, 4, 'title-bar dialogue does not run the main composer pre-step')

  // Open an app: the dialog now belongs to a fresh, dedicated app session.
  const drawingChatView = await callTool('gpp_open_app', { app: 'drawing-app' })
  assert.equal(readView(drawingChatView.viewId).gpp.appId, 'drawing-app')
  await waitFor(() => appAgents.size === 1, 'the drawing app AI session')
  const drawingAgent = [...appAgents.values()][0]
  assert.match(drawingAgent.id, /^gpp-app-/)
  assert.notEqual(drawingAgent.id, 'operator-one', 'opening an app creates a brand new AI session, not the GPP operator or owner')
  const drawingChars = readView(drawingChatView.viewId).gpp.pageId
  const drawingOptions = appCreateOptions[0]
  assert.equal(drawingOptions.sessionId, drawingAgent.id)
  assert.equal(drawingOptions.meta.parentSession, 'session-test')
  assert.equal(drawingOptions.meta.origin, 'subagent')
  assert.equal(drawingOptions.meta.cwd, tempWorkspace)
  assert.equal(drawingOptions.agentOptions.provider, 'provider-a')
  assert.equal(drawingOptions.agentOptions.model, 'model-fast', 'the app AI inherits the current model selection')
  assert.equal(drawingOptions.agentOptions.reasoningEffort, 'medium')
  assert.equal(drawingOptions.agentOptions.maxTokens, 1024)
  const expectedAppTools = [
    'gpp_render', 'gpp_render_app', 'gpp_show_page', 'gpp_open_app', 'gpp_start',
    'gpp_list_apps', 'gpp_events', 'gpp_open', 'gpp_command',
    'gpp_app_data_list', 'gpp_app_data_read', 'gpp_app_data_write',
  ]
  assert.deepEqual(drawingAgent.restrictions, [{ allow: expectedAppTools }],
    'the app AI can drive GPP pages and its own data, but cannot reach shell, desktop or workspace file tools')
  assert.ok(!drawingAgent.restrictions[0].allow.includes('gpp_close'))
  assert.ok(!drawingAgent.restrictions[0].allow.includes('cua_run_code'))
  assert.ok(!drawingAgent.restrictions[0].allow.includes('pwsh'))
  const drawingSection = drawingAgent.sections.find(section => section.name === 'gpp-app-agent')
  assert.ok(drawingSection, 'the app AI receives its own system-prompt section')
  assert.equal(drawingSection.order, 900)
  assert.equal(drawingSection.complete, false)
  assert.match(drawingSection.text, /^# GPP 应用专用 AI 会话/)
  assert.match(drawingSection.text, /应用 ID：drawing-app/)
  assert.match(drawingSection.text, /应用名：AI 画板/)
  assert.match(drawingSection.text, /应用定位：AI 负责绘制画面，支持保存图片和画作首页/)
  assert.match(drawingSection.text, new RegExp(`当前视图：${drawingChatView.viewId}`))
  if (drawingChars) assert.match(drawingSection.text, new RegExp(`当前固定页面：${drawingChars.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
  assert.match(drawingSection.text, /如何退出当前应用并返回 GPP/)
  assert.match(drawingSection.text, /gpp-return-home/)
  assert.match(drawingSection.text, /立即调用 gpp_start/)
  assert.match(drawingSection.text, new RegExp(home.viewId))
  assert.match(drawingSection.text, /不要调用 gpp_close/)
  assert.match(drawingSection.text, /# AI 画板/)
  assert.match(drawingSection.text, /drawing-app\.canvas/, 'the complete application document is loaded into the new app session')
  assert.match(drawingSection.text, /gpp_command/)
  assert.match(drawingSection.text, /gpp_app_data_list/)
  assert.match(drawingSection.text, /gpp_app_data_read/)
  assert.match(drawingSection.text, /gpp_app_data_write/)
  assert.match(drawingSection.text, /返回成功才算数据已落盘/)
  assert.ok(!drawingSection.text.includes('使用你当前可用的文件或终端工具'), 'the app AI no longer falls back to approval-gated generic tools')

  // The dedicated app data tools work only for the live app AI and only on
  // that app's own directory. They need no desktop/approval grant.
  const dataList = tools.get('gpp_app_data_list')
  const dataRead = tools.get('gpp_app_data_read')
  const dataWrite = tools.get('gpp_app_data_write')
  const appAgentExec = execFor(drawingAgent.id)
  const drawingDataRoot = path.join(tempHome, 'gpp', 'app-data', 'drawing-app')
  const emptyDrawingData = await dataList.execute({}, appAgentExec)
  assert.deepEqual(emptyDrawingData, { appId: 'drawing-app', path: '', entries: [], truncated: false },
    'a first-time app with no data lists an empty root')
  assert.equal(fs.existsSync(drawingDataRoot), false, 'listing does not create the data directory')
  await assert.rejects(dataWrite.execute({ path: 'x.json', content: '{}' }, execFor('session-test')),
    /only the dedicated AI session/, 'the main conversation and GPP operator cannot use the app data tools')
  await assert.rejects(dataWrite.execute({ path: 'x.json', content: '{}' }, operatorExec),
    /only the dedicated AI session/, 'the GPP operator cannot use the app data tools')

  const workFile = path.join(drawingDataRoot, 'works', 'work-1.json')
  const workJson = JSON.stringify({ title: '午后', artwork: [{ color: '#e26d3c' }] })
  const savedWork = await dataWrite.execute({ path: 'works/work-1.json', content: workJson }, appAgentExec)
  assert.deepEqual(savedWork, {
    appId: 'drawing-app', path: 'works/work-1.json', encoding: 'utf8', bytes: Buffer.byteLength(workJson),
  })
  assert.equal(fs.readFileSync(workFile, 'utf8'), workJson, 'the complete UTF-8 file is on disk')
  assert.deepEqual(fs.readdirSync(path.dirname(workFile)), ['work-1.json'], 'no temporary write file is left behind')
  assert.equal(dataWrite.output.render({}, savedWork)[0].text,
    `Saved ${Buffer.byteLength(workJson)} bytes to "works/work-1.json" in app "drawing-app" private data (utf8). The complete file is now on disk.`)
  const readWork = await dataRead.execute({ path: 'works/work-1.json' }, appAgentExec)
  assert.deepEqual(readWork, {
    appId: 'drawing-app', path: 'works/work-1.json', encoding: 'utf8', bytes: Buffer.byteLength(workJson), content: workJson,
  })
  assert.equal(dataRead.output.render({}, readWork)[0].text, `Read "works/work-1.json" from app "drawing-app" private data (${Buffer.byteLength(workJson)} bytes, utf8):\n${workJson}`)
  const drawingRootList = await dataList.execute({}, appAgentExec)
  assert.deepEqual(drawingRootList.entries.map(entry => [entry.path, entry.kind]), [['works', 'directory']])
  assert.equal(drawingRootList.truncated, false)
  const drawingWorksList = await dataList.execute({ path: 'works' }, appAgentExec)
  assert.deepEqual(drawingWorksList.entries.map(entry => [entry.path, entry.kind, entry.size]),
    [['works/work-1.json', 'file', Buffer.byteLength(workJson)]])
  assert.match(drawingWorksList.entries[0].modified, /^\d{4}-\d{2}-\d{2}T/)
  assert.match(dataList.output.render({}, drawingRootList)[0].text, /DIR {2}works/)
  assert.match(dataList.output.render({}, drawingWorksList)[0].text, /FILE works\/work-1\.json/)

  const binary = Buffer.from([0, 255, 1, 254, 128, 10, 13])
  const savedBinary = await dataWrite.execute({
    path: 'images/blob.bin', content: binary.toString('base64'), encoding: 'base64',
  }, appAgentExec)
  assert.equal(savedBinary.bytes, binary.length)
  assert.deepEqual(fs.readFileSync(path.join(drawingDataRoot, 'images', 'blob.bin')), binary)
  const readBinary = await dataRead.execute({ path: 'images/blob.bin', encoding: 'base64' }, appAgentExec)
  assert.equal(readBinary.encoding, 'base64')
  assert.equal(readBinary.content, binary.toString('base64'))
  await assert.rejects(dataRead.execute({ path: 'images/blob.bin' }, appAgentExec), /not valid UTF-8 text/)

  // Whole-file replacement keeps earlier bytes intact after a failed write.
  await dataWrite.execute({ path: 'settings.json', content: '{"volume":1}' }, appAgentExec)
  await assert.rejects(dataWrite.execute({ path: 'settings.json', content: '{"volume":2}' + ' '.repeat(1024 * 1024) }, appAgentExec),
    /exceeds the 1048576-byte write limit/)
  assert.equal(fs.readFileSync(path.join(drawingDataRoot, 'settings.json'), 'utf8'), '{"volume":1}')
  await dataWrite.execute({ path: 'settings.json', content: '{"volume":3}' }, appAgentExec)
  assert.equal(fs.readFileSync(path.join(drawingDataRoot, 'settings.json'), 'utf8'), '{"volume":3}')

  for (const badPath of [
    '../survey-app/responses/forged.json',
    'works/../../survey-app/responses/forged.json',
    '..\\survey-app\\responses\\forged.json',
    path.join(tempHome, 'gpp', 'app-data', 'survey-app', 'responses', 'forged.json'),
    'C:\\temp\\forged.json',
    'works/CON',
    'works/name.txt:stream',
  ]) {
    await assert.rejects(dataWrite.execute({ path: badPath, content: '{}' }, appAgentExec),
      /path must|not portable|reserved device name/, `app data rejects out-of-root path ${badPath}`)
  }
  await assert.rejects(dataWrite.execute({ path: 'works', content: 'not a directory' }, appAgentExec),
    /already exists and is not a regular file|not a regular directory/)
  await assert.rejects(dataRead.execute({ path: 'missing.json' }, appAgentExec), /does not exist/)
  await assert.rejects(dataList.execute({ path: 'missing-folder' }, appAgentExec),
    /does not exist|do not exist/)
  await dataWrite.execute({ path: 'a/b/c.txt', content: 'nested' }, appAgentExec)
  assert.equal(fs.readFileSync(path.join(drawingDataRoot, 'a', 'b', 'c.txt'), 'utf8'), 'nested')
  await assert.rejects(dataWrite.execute({ path: 'settings.json/x', content: 'x' }, appAgentExec), /not a regular directory/)

  // A link inside app data cannot become a way out of the app's directory.
  const drawingEscapeLink = path.join(drawingDataRoot, 'escape-link')
  let escapeLinkCreated = false
  try {
    fs.symlinkSync(tempWorkspace, drawingEscapeLink, process.platform === 'win32' ? 'junction' : 'dir')
    escapeLinkCreated = true
  } catch {}
  if (escapeLinkCreated) {
    await assert.rejects(dataWrite.execute({ path: 'escape-link/escaped.json', content: '{}' }, appAgentExec),
      /not a regular directory/)
    await assert.rejects(dataRead.execute({ path: 'escape-link/custom-app.md' }, appAgentExec),
      /outside this app's private data directory/)
    await assert.rejects(dataList.execute({ path: 'escape-link' }, appAgentExec),
      /outside this app's private data directory/)
    assert.equal(fs.existsSync(path.join(tempWorkspace, 'escaped.json')), false)
    const listedWithLink = await dataList.execute({}, appAgentExec)
    assert.ok(!listedWithLink.entries.some(entry => entry.path === 'escape-link'), 'lists omit links instead of exposing external targets')
  }

  const drawingChatInitial = await chatGet('session-test', drawingChatView.viewId)
  assert.equal(drawingChatInitial.status, 200)
  assert.deepEqual(drawingChatInitial.body.target, {
    kind: 'app', viewId: drawingChatView.viewId, title: 'AI 画板', appId: 'drawing-app',
  })
  assert.equal(drawingChatInitial.body.ready, true)
  assert.deepEqual(drawingChatInitial.body.messages, [])
  assert.equal(drawingChatInitial.body.busy, false)

  // The new session's tool calls act on the owner's live page.
  const agentCommand = await tools.get('gpp_command').execute({
    command: { type: 'set-status', text: '专用会话测试' },
  }, appAgentExec)
  assert.equal(agentCommand.viewId, drawingChatView.viewId)
  assert.equal(readView(drawingChatView.viewId).sessionId, 'session-test')
  const appAgentEvents = await tools.get('gpp_events').execute({
    view_id: drawingChatView.viewId, after: 0, wait_ms: 0,
  }, appAgentExec)
  assert.deepEqual(appAgentEvents.events, [])
  const appAgentLive = await readLive('session-test')
  assert.equal(appAgentLive.body.active.viewId, drawingChatView.viewId)
  assert.equal(appAgentLive.body.command.command.type, 'set-status')

  const drawingNoticesBefore = drawingAgent.followups.length
  const drawingClick = await postEvents(drawingChatView.viewId, [{
    type: 'click', ts: Date.now(), localX: 7, localY: 8,
  }])
  assert.equal(drawingClick.status, 200)
  await waitFor(() => drawingAgent.followups.length > drawingNoticesBefore, 'the app-dedicated agent wake')
  assert.equal(drawingAgent.followups.at(-1).source.form, 'notice')
  const appWakeText = drawingAgent.followups.at(-1).content.map(part => part.text || '').join('')
  assert.match(appWakeText, /GPP captured 1 new interaction/)
  assert.equal(ownerFollowups.length, 0, 'app-page interactions no longer fall back to the owner')
  assert.equal(operatorFollowups.length, 4, 'app-page interactions do not wake the GPP operator')

  const drawingDialog = await chatPost('session-test', drawingChatView.viewId, '画一个太阳')
  assert.equal(drawingDialog.status, 202)
  assert.equal(drawingAgent.followups.at(-1).source.form, 'dialog')
  assert.equal(drawingAgent.followups.at(-1).source.kind, 'viewworker')
  assert.equal(drawingAgent.followups.at(-1).source.viewId, drawingChatView.viewId)
  assert.equal(operatorFollowups.length, 4, 'an app dialogue never enters the GPP operator')
  await waitFor(async () => {
    const state = await chatGet('session-test', drawingChatView.viewId)
    return state.body.messages.length === 2 && state.body.busy === false
  }, 'the drawing app dialogue transcript')
  const drawingChatAfter = await chatGet('session-test', drawingChatView.viewId)
  assert.deepEqual(drawingChatAfter.body.messages.map(message => [message.role, message.text]), [
    ['user', '画一个太阳'],
    ['assistant', '已处理：画一个太阳'],
  ])
  assert.equal(ownerFollowups.length, 0)
  assert.equal(ownerEvents.length, 4)

  // Switching apps retires the previous app session and starts another fresh one.
  const drawingFollowupsAtSwitch = drawingAgent.followups.length
  const surveyChatView = await callTool('gpp_open_app', { app: 'survey-app' })
  await waitFor(() => drawingAgent.disposed, 'the drawing AI session disposal after it becomes idle')
  await waitFor(() => appAgents.size === 2, 'the survey app AI session')
  const surveyAgent = [...appAgents.values()].find(agent => agent.id !== drawingAgent.id)
  assert.match(surveyAgent.id, /^gpp-app-/)
  assert.notEqual(surveyAgent.id, drawingAgent.id)
  assert.equal(appCreateOptions.length, 2)
  const surveySection = surveyAgent.sections.find(section => section.name === 'gpp-app-agent')
  assert.match(surveySection.text, /应用 ID：survey-app/)
  assert.match(surveySection.text, /应用定位：5 种调查模板，支持跳过、补答和历史答卷/)
  assert.match(surveySection.text, new RegExp(`当前视图：${surveyChatView.viewId}`))
  assert.match(surveySection.text, /# 调查问卷应用/)
  assert.match(surveySection.text, /gpp_start/)
  assert.equal(surveyAgent.disposed, false)

  // Retired AIs lose data access, and a new app AI is confined to its own app.
  await assert.rejects(dataRead.execute({ path: 'works/work-1.json' }, appAgentExec),
    /only the dedicated AI session/, 'a retired app AI can no longer read its previous app data')
  const surveyAgentExec = execFor(surveyAgent.id)
  const responseJson = JSON.stringify({ id: 'resp-test', answers: { q1: 'A' } })
  const savedResponse = await dataWrite.execute({ path: 'responses/resp-test.json', content: responseJson }, surveyAgentExec)
  assert.deepEqual(savedResponse, {
    appId: 'survey-app', path: 'responses/resp-test.json', encoding: 'utf8', bytes: Buffer.byteLength(responseJson),
  })
  assert.equal(fs.readFileSync(path.join(tempHome, 'gpp', 'app-data', 'survey-app', 'responses', 'resp-test.json'), 'utf8'), responseJson)
  await assert.rejects(dataRead.execute({ path: 'works/work-1.json' }, surveyAgentExec),
    /does not exist/, 'the survey AI cannot see the drawing app data directory')
  const surveyOwnWork = await dataWrite.execute({ path: 'works/work-1.json', content: '{"owner":"survey"}' }, surveyAgentExec)
  assert.equal(surveyOwnWork.appId, 'survey-app')
  assert.equal(fs.readFileSync(path.join(tempHome, 'gpp', 'app-data', 'survey-app', 'works', 'work-1.json'), 'utf8'), '{"owner":"survey"}')
  assert.equal(fs.readFileSync(workFile, 'utf8'), workJson, 'the drawing app\'s data is isolated from the survey AI')

  const staleGet = await chatGet('session-test', drawingChatView.viewId)
  assert.equal(staleGet.status, 409)
  assert.match(staleGet.body.error, /页面已切换/)
  const stalePost = await chatPost('session-test', drawingChatView.viewId, '这条旧消息不应送达')
  assert.equal(stalePost.status, 409)
  await delay(30)
  assert.equal(drawingAgent.followups.length, drawingFollowupsAtSwitch, 'a dialog message for the old app view is never delivered')
  assert.equal(operatorFollowups.length, 4)
  const staleEvents = await postEvents(drawingChatView.viewId, [{ type: 'click', ts: Date.now(), localX: 9, localY: 9 }])
  assert.equal(staleEvents.status, 200)
  await delay(450)
  assert.equal(drawingAgent.followups.length, drawingFollowupsAtSwitch, 'stale app interactions never wake the disposed app AI')
  assert.equal(surveyAgent.followups.length, 0, 'stale events from the previous app never wake the new app AI')

  const surveyInitial = await chatGet('session-test', surveyChatView.viewId)
  assert.equal(surveyInitial.status, 200)
  assert.equal(surveyInitial.body.target.kind, 'app')
  assert.equal(surveyInitial.body.target.appId, 'survey-app')
  assert.equal(surveyInitial.body.ready, true)
  assert.deepEqual(surveyInitial.body.messages, [])

  // Moving within the same app keeps the same session (same viewId).
  const surveyQuestion = await callTool('gpp_show_page', {
    page: 'survey-app.question',
    view_id: surveyChatView.viewId,
    replacements: {
      surveyId: 'product-experience',
      index: 2,
      phase: 'answer',
      answers: { q1: 'AI 画板' },
      responses: [],
      flash: null,
    },
  })
  assert.equal(surveyQuestion.viewId, surveyChatView.viewId)
  assert.equal(appAgents.size, 2, 'moving to another page of the same app does not create another AI session')
  assert.equal(surveyAgent.disposed, false)
  const surveyNoticeCount = surveyAgent.followups.length
  assert.equal((await postEvents(surveyChatView.viewId, [{ type: 'click', ts: Date.now(), localX: 1, localY: 1 }])).status, 200)
  await waitFor(() => surveyAgent.followups.length > surveyNoticeCount, 'the survey app AI wake')
  assert.equal(surveyAgent.followups.at(-1).source.form, 'notice')

  surveyAgent.replyDelay = 90
  const surveyFollowupsBefore = surveyAgent.followups.length
  const surveyDialog = await chatPost('session-test', surveyChatView.viewId, '请选择第一个选项')
  assert.equal(surveyDialog.status, 202)
  assert.equal(surveyAgent.followups.length, surveyFollowupsBefore + 1)
  assert.equal(surveyAgent.followups.at(-1).source.form, 'dialog')
  assert.equal(operatorFollowups.length, 4)
  const surveyDuring = await chatGet('session-test', surveyChatView.viewId)
  assert.equal(surveyDuring.body.busy, true, 'the dialog is busy while the app AI is still working')
  assert.deepEqual(surveyDuring.body.activity, { kind: 'thinking' }, 'a thinking turn reports a short thinking activity')
  assert.deepEqual(surveyDuring.body.messages.map(message => [message.role, message.text]), [
    ['user', '请选择第一个选项'],
  ])
  await waitFor(async () => {
    const state = await chatGet('session-test', surveyChatView.viewId)
    return state.body.messages.length === 2 && state.body.busy === false
  }, 'the survey app dialogue transcript')
  const surveyAfter = await chatGet('session-test', surveyChatView.viewId)
  assert.deepEqual(surveyAfter.body.messages.map(message => [message.role, message.text]), [
    ['user', '请选择第一个选项'],
    ['assistant', '已处理：请选择第一个选项'],
  ])
  assert.ok(appReplies >= 2)

  // Returning home retires the app AI and restores the original GPP dialogue.
  const operatorFollowupsBeforeHome = operatorFollowups.length
  const returnedAgain = await callTool('gpp_start', { view_id: home.viewId })
  assert.equal(returnedAgain.viewId, home.viewId)
  await waitFor(() => surveyAgent.disposed, 'the survey AI session disposal after returning home')
  assert.equal(appCreateOptions.length, 2, 'returning home does not create another app AI session')
  assert.equal((await chatGet('session-test', surveyChatView.viewId)).status, 409)
  const homeRestored = await chatGet('session-test', home.viewId)
  assert.equal(homeRestored.status, 200)
  assert.equal(homeRestored.body.ready, true)
  assert.equal(homeRestored.body.target.kind, 'home')
  assert.deepEqual(homeRestored.body.messages.map(message => [message.role, message.text]), [
    ['user', '在 GPP 主屏打开 AI 画板'],
    ['assistant', '已添加一架飞机。'],
  ], 'the original GPP dialogue history is restored')
  assert.equal(createdOperator.disposed, undefined, 'returning home never disposes the GPP operator')
  const homeSentAgain = await chatPost('session-test', home.viewId, '回到 GPP 后继续', 0)
  assert.equal(homeSentAgain.status, 202)
  assert.equal(operatorFollowups.length, operatorFollowupsBeforeHome + 1)
  assert.equal(operatorFollowups.at(-1).source.form, 'dialog')
  await waitFor(async () => {
    const state = await chatGet('session-test', home.viewId)
    return state.body.messages.length === 4 && state.body.busy === false
  }, 'the restored home dialogue reply')
  const homeRestoredAgain = await chatGet('session-test', home.viewId)
  assert.deepEqual(homeRestoredAgain.body.messages.slice(2).map(message => [message.role, message.text]), [
    ['user', '回到 GPP 后继续'],
    ['assistant', '已添加一架飞机。'],
  ])

  // Re-opening an app gives a brand new session with a clean transcript.
  const secondDrawing = await callTool('gpp_open_app', { app: 'drawing-app' })
  await waitFor(() => appAgents.size === 3, 'a brand new drawing app AI session after re-opening')
  const secondDrawingAgent = [...appAgents.values()].find(agent => agent.id !== drawingAgent.id && agent.id !== surveyAgent.id)
  assert.notEqual(secondDrawingAgent.id, drawingAgent.id, 're-opening an app does not reuse its retired session')
  assert.notEqual(secondDrawingAgent.id, surveyAgent.id)
  await waitFor(async () => {
    const state = await chatGet('session-test', secondDrawing.viewId)
    return state.status === 200 && state.body.ready === true
  }, 'the re-opened drawing dialogue readiness')
  const secondDrawingChat = await chatGet('session-test', secondDrawing.viewId)
  assert.deepEqual(secondDrawingChat.body.messages, [], 'the new app session starts with a clean title-bar transcript')
  assert.equal(secondDrawingChat.body.activity, null)
  assert.deepEqual(secondDrawingChat.body.target, {
    kind: 'app', viewId: secondDrawing.viewId, title: 'AI 画板', appId: 'drawing-app',
  })

  // While an app AI works through reasoning and tool rounds, the dialog reads
  // only short activity labels. Raw reasoning stays private to the agent.
  secondDrawingAgent.manualReply = true
  const progressText = '查看当前页面的交互记录'
  assert.equal((await chatPost('session-test', secondDrawing.viewId, progressText)).status, 202)
  const pushProgress = (type, data) => {
    secondDrawingAgent.events.push({ type, data, seq: secondDrawingAgent.events.length + 1 })
  }
  const progressStart = await chatGet('session-test', secondDrawing.viewId)
  assert.equal(progressStart.body.busy, true)
  assert.deepEqual(progressStart.body.activity, { kind: 'thinking' })
  assert.deepEqual(progressStart.body.messages.map(message => [message.role, message.text]), [
    ['user', progressText],
  ])
  pushProgress('assistant/message', {
    message: {
      role: 'assistant',
      content: [
        { type: 'reasoning', text: 'PRIVATE_REASONING_MUST_NOT_LEAK' },
        { type: 'tool-call', id: 'call_events_1', name: 'gpp_events', arguments: '{}' },
        { type: 'tool-call', id: 'call_data_1', name: 'gpp_app_data_list', arguments: '{}' },
      ],
    },
  })
  const progressTools = await chatGet('session-test', secondDrawing.viewId)
  assert.equal(progressTools.body.busy, true)
  assert.deepEqual(progressTools.body.activity, { kind: 'tool', tool: 'gpp_events' })
  assert.ok(!JSON.stringify(progressTools.body).includes('PRIVATE_REASONING_MUST_NOT_LEAK'),
    'the dialog transcript never exposes the model reasoning')
  pushProgress('tool/call', { turn: 1, step: 1, callId: 'call_events_1', name: 'gpp_events', arguments: '{}' })
  pushProgress('tool/call', { turn: 1, step: 1, callId: 'call_data_1', name: 'gpp_app_data_list', arguments: '{}' })
  assert.deepEqual((await chatGet('session-test', secondDrawing.viewId)).body.activity,
    { kind: 'tool', tool: 'gpp_events' })
  pushProgress('tool/result', {
    turn: 1,
    step: 1,
    message: { role: 'tool', source: { kind: 'tool', callId: 'call_events_1' }, content: [] },
  })
  assert.deepEqual((await chatGet('session-test', secondDrawing.viewId)).body.activity,
    { kind: 'tool', tool: 'gpp_app_data_list' }, 'the next pending tool becomes the current activity')
  pushProgress('tool/result', {
    turn: 1,
    step: 1,
    message: { role: 'tool', source: { kind: 'tool', callId: 'call_data_1' }, content: [] },
  })
  const progressThinkingAgain = await chatGet('session-test', secondDrawing.viewId)
  assert.equal(progressThinkingAgain.body.busy, true)
  assert.deepEqual(progressThinkingAgain.body.activity, { kind: 'thinking' },
    'after tool results the agent is shown thinking again while it prepares the reply')
  pushProgress('assistant/message', {
    message: {
      role: 'assistant',
      content: [
        { type: 'reasoning', text: 'PRIVATE_FINAL_REASONING' },
        { type: 'text', text: '已经查看完记录。' },
      ],
    },
  })
  const progressDone = await chatGet('session-test', secondDrawing.viewId)
  assert.equal(progressDone.body.busy, false)
  assert.equal(progressDone.body.activity, null, 'the activity indicator is cleared with the final reply')
  assert.deepEqual(progressDone.body.messages.slice(-2).map(message => [message.role, message.text]), [
    ['user', progressText],
    ['assistant', '已经查看完记录。'],
  ])

  // Input validation and route guards never leak a message to any AI session.
  const allFollowupCounts = () => [
    ownerFollowups.length,
    operatorFollowups.length,
    drawingAgent.followups.length,
    surveyAgent.followups.length,
    secondDrawingAgent.followups.length,
  ].reduce((total, count) => total + count, 0)
  const beforeInvalid = allFollowupCounts()
  assert.equal((await chatGet('', home.viewId)).status, 400, 'an empty ownerId is rejected')
  assert.equal((await chatGet('session-test', 'not-a-view')).status, 400)
  assert.equal((await chatPost('session-test', home.viewId, '   ')).status, 400)
  const longText = 'x'.repeat(4001)
  const tooLong = await chatPost('session-test', home.viewId, longText)
  assert.equal(tooLong.status, 413)
  assert.match(tooLong.body.error, /4000/)
  const invalidJson = await chatRoute.fetch(new Request('http://localhost/api/viewworker/chat', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{',
  }))
  assert.equal(invalidJson.status, 400)
  const wrongMethod = await chatRoute.fetch(new Request('http://localhost/api/viewworker/chat', { method: 'PUT' }))
  assert.equal(wrongMethod.status, 405)
  const plainChatView = await callTool('gpp_render', {
    title: 'Plain Dialog Guard', html: '<!doctype html><html><body>plain</body></html>',
  })
  const plainGet = await chatGet('session-test', plainChatView.viewId)
  assert.equal(plainGet.status, 400)
  assert.match(plainGet.body.error, /标题栏对话框只用于 GPP 主屏或 GPP 应用/)
  const plainPost = await chatPost('session-test', plainChatView.viewId, '普通界面不走 GPP 对话框')
  assert.equal(plainPost.status, 400)
  assert.equal((await chatPost('session-test', surveyChatView.viewId, '旧应用已不是当前页面')).status, 409)
  await delay(30)
  assert.equal(allFollowupCounts(), beforeInvalid, 'rejected dialog requests are never delivered')

  const clientSource = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
  assert.ok(!clientSource.includes('vw-appbar-brand'), 'the app title bar only shows the app identity, not a GPP brand label')
  assert.match(clientSource, /const isGppHome = gppMeta !== null && gppMeta\.kind === 'home'/)
  assert.match(clientSource, /height: calc\(100% - 28px\)/, 'the GPP tab shell owns the device frame height')
  assert.match(clientSource, /margin: 14px/, 'the GPP tab shell owns the device frame margin')
  assert.match(clientSource, /border-radius: 30px/, 'the GPP tab shell owns the device frame radius')
  assert.match(clientSource, /const chat = useGppChat\(ownerId, viewId, sending \|\| optimistics\.length > 0, revision\)/, 'the dock polls through its dedicated state hook')
  assert.match(clientSource, /api\/viewworker\/chat\?\$\{query\.toString\(\)\}/, 'the dock reads its target-bound transcript from the title-bar route')
  assert.match(clientSource, /function useGppChat\(ownerId, viewId, fast, revision\) \{/)
  assert.match(clientSource, /function GppChatDock\(props\) \{/)
  assert.match(clientSource, /\.vw-chat-panel \{[\s\S]{0,500}position: absolute/i, 'the title-bar dialogue panel floats over the page')
  assert.match(clientSource, /\.vw-chat-panel \{[\s\S]{0,700}max-height: min\(420px, 58vh\)/, 'the panel height is bounded')
  assert.match(clientSource, /className: open \? 'vw-chat vw-chat-expanded' : 'vw-chat'/,
    'opening the transcript marks the composer as expanded and closing restores it')
  assert.match(clientSource, /--vw-chat-user-bubble-bg: #dcfce7;[\s\S]{0,500}--vw-chat-assistant-bubble-bg: #dbeafe;/,
    'the GPP dialogue uses green for user bubbles and blue for AI bubbles in the light theme')
  assert.match(clientSource, /body\[data-ds-dark-theme\] \.vw-chat \{[\s\S]{0,500}--vw-chat-user-bubble-bg: #123b27;[\s\S]{0,400}--vw-chat-assistant-bubble-bg: #122d4a;/,
    'the GPP dialogue keeps green user bubbles and blue AI bubbles in the dark theme')
  assert.match(clientSource, /\.vw-chat-msg\.vw-chat-user \{[\s\S]{0,240}background: var\(--vw-chat-user-bubble-bg\);[\s\S]{0,100}color: var\(--vw-chat-user-bubble-fg\);/,
    'user bubbles consume the green bubble tokens')
  assert.match(clientSource, /\.vw-chat-msg\.vw-chat-assistant \{[\s\S]{0,240}background: var\(--vw-chat-assistant-bubble-bg\);[\s\S]{0,100}color: var\(--vw-chat-assistant-bubble-fg\);/,
    'AI reply bubbles consume the blue bubble tokens')
  assert.match(clientSource, /\.vw-chat-busy \{[\s\S]{0,320}border: 1px dashed var\(--vw-chat-assistant-bubble-border\);[\s\S]{0,160}background: var\(--vw-chat-assistant-bubble-bg\);[\s\S]{0,100}color: var\(--vw-chat-assistant-bubble-fg\);/,
    'the thinking bubble shares the blue AI bubble palette')
  assert.match(clientSource, /\.vw-chat\.vw-chat-expanded \.vw-chat-composer \{[\s\S]{0,400}border-radius: 16px 16px 0 0;[\s\S]{0,160}background: var\(--dsw-alias-bg-layer-1\);[\s\S]{0,80}box-shadow: none;/,
    'the open composer drops its round bottom and becomes the flush top of the transcript surface')
  assert.match(clientSource, /\.vw-chat-panel \{[\s\S]{0,800}right: 0;[\s\S]{0,60}left: 0;[\s\S]{0,700}border-top: 0;[\s\S]{0,160}border-radius: 0 0 16px 16px;[\s\S]{0,220}background: var\(--dsw-alias-bg-layer-1\);/,
    'the transcript matches the composer width and continues directly from it as one rounded surface')
  assert.match(clientSource, /\.vw-chat-messages \{[\s\S]{0,500}background: transparent;/,
    'the transcript shares the expanded surface instead of painting a separate popover background')
  assert.match(clientSource, /animation: vw-chat-unfold 150ms ease-out;/,
    'the transcript unfolds from the composer when it opens')
  assert.match(clientSource, /\.vw-chat-composer,\s*\.vw-chat-panel \{\s*transition: none;\s*animation: none;/,
    'the expand and collapse motion is disabled when reduced motion is requested')
  assert.match(clientSource, /className: 'vw-homebar'/, 'the GPP home now has its own slim title bar with the dialogue')
  assert.match(clientSource, /kind: 'app',\s*title: appTitle,/, 'the app title bar mounts the app-bound dialogue')
  assert.match(clientSource, /kind: 'home',\s*title: 'GPP',/, 'the GPP home title bar mounts the home-bound dialogue')
  assert.match(clientSource, /GPP 正在处理…|chatThinking/, 'the dialogue shows a working indicator')
  assert.match(clientSource, /chatThinking: '思考中…'/, 'the working indicator is a short thinking label')
  assert.match(clientSource, /chatUsingTool: '正在调用 \{tool\}…'/, 'active tools are named briefly inside the dialogue')
  assert.match(clientSource, /chatPlaceholderHome: '让 GPP 会话帮你操作主屏、打开应用…'/,
    'the idle home watermark explains the GPP session purpose')
  assert.match(clientSource, /chatPlaceholderApp: '让 APP 会话帮你操作当前应用…'/,
    'the idle app watermark explains the APP session purpose')
  assert.match(clientSource, /chatDialogLabelHome: 'GPP session'[\s\S]{0,120}chatDialogLabelApp: 'APP session'/,
    'the English dialogue labels name the GPP session and APP session')
  assert.match(clientSource, /chatDialogLabelHome: 'GPP 会话'[\s\S]{0,100}chatDialogLabelApp: 'APP 会话'/,
    'the Chinese dialogue labels name the GPP 会话 and APP 会话')
  assert.match(clientSource, /chatTitleHome: 'GPP session'[\s\S]{0,80}chatTitleApp: '\{title\} · APP session'/,
    'the English dialogue title switches from GPP session to APP session inside an app')
  assert.match(clientSource, /chatTitleHome: 'GPP 会话'[\s\S]{0,80}chatTitleApp: '\{title\} · APP 会话'/,
    'the dialogue title switches from GPP 会话 to APP 会话 inside an app')
  assert.match(clientSource, /chatHintHome: '当前对话由 GPP 会话处理'/,
    'the home dialogue hint uses the GPP 会话 name')
  assert.match(clientSource, /chatHintApp: 'APP 会话 · 已载入应用定位与退出方式'/,
    'the app dialogue hint uses the APP 会话 name')
  assert.match(clientSource, /chatEmptyHome: '告诉 GPP 会话你想在主屏做什么，比如“打开调查问卷”。'/,
    'the empty home dialogue addresses the GPP 会话')
  assert.match(clientSource, /chatEmptyApp: '这是 \{title\} 的 APP 会话。告诉它你想在这个应用里做什么。'/,
    'the empty app dialogue addresses the APP 会话')
  assert.match(clientSource, /t\(kind === 'app' \? 'chatDialogLabelApp' : 'chatDialogLabelHome'\)/,
    'dialogue accessibility labels follow the active session kind')
  assert.match(clientSource, /chatAiHintThinking: 'AI 正在思考，请稍候…'/, 'busy thinking uses a short AI reminder')
  assert.match(clientSource, /chatAiHintTool: 'AI 正在执行操作，请稍候…'/, 'busy tool work uses a short AI reminder')
  assert.match(clientSource, /\.vw-chat-input\.vw-chat-ai-hint::placeholder \{[^}]*color: #2563eb;[^}]*opacity: 1;/,
    'AI reminders turn the watermark blue while idle text keeps the normal hint color')
  assert.match(clientSource, /placeholder: chatPlaceholder\.text/, 'the input renders the resolved watermark text')
  assert.match(clientSource, /className: chatPlaceholder\.ai \? 'vw-chat-input vw-chat-ai-hint' : 'vw-chat-input'/,
    'only AI reminders add the blue watermark class')
  assert.match(clientSource, /'data-ai-hint': chatPlaceholder\.ai \? 'true' : undefined/,
    'the input exposes whether its watermark is an AI reminder')
  assert.match(clientSource, /function normalizeChatActivity\(value\) \{/, 'the client normalizes server activity labels')
  assert.match(clientSource, /const activity = busy \? normalizeChatActivity\(body\.activity\) : null/,
    'activity is ignored unless the server reports the dialog busy')
  assert.match(clientSource, /CHAT_AUTO_COLLAPSE_MS = 3600/, 'a completed reply leaves a short reading window before collapse')
  assert.match(clientSource, /window\.addEventListener\('blur', onWindowBlur\)/,
    'focus moving into the GPP iframe collapses the floating dialogue')
  assert.match(clientSource, /message\.__viewworker === true && message\.kind === 'events'/,
    'frame interaction events also collapse the dialogue')
  assert.match(clientSource, /'data-activity': chat\.activity && chat\.activity\.kind === 'tool' \? 'tool' : 'thinking'/,
    'the working bubble exposes its current activity kind')
  assert.match(clientSource, /if \(!awaitingReplyRef\.current \|\| !chat\.loaded \|\| chat\.failed\) return undefined[\s\S]{0,400}CHAT_AUTO_COLLAPSE_MS/,
    'the dock auto-collapses only after a reply to the open dialogue has finished')
  const latestRoundHelper = clientSource.match(/function latestChatRound\(messages\) \{[\s\S]*?\n    \}/)
  const visibleRoundHelper = clientSource.match(/function visibleChatMessages\(messages, pending\) \{[\s\S]*?\n    \}/)
  assert.ok(latestRoundHelper && visibleRoundHelper, 'the dialog exposes helpers for selecting its visible round')
  const { latestChatRound, visibleChatMessages } = new Function(
    `${latestRoundHelper[0]}\n${visibleRoundHelper[0]}\nreturn { latestChatRound, visibleChatMessages }`)()
  const chatRounds = [
    { id: 'u1', role: 'user', text: '第一问' },
    { id: 'a1', role: 'assistant', text: '第一答' },
    { id: 'u2', role: 'user', text: '第二问' },
    { id: 'a2', role: 'assistant', text: '第二答' },
  ]
  const roleAndText = items => items.map(item => [item.role, item.text])
  assert.deepEqual(roleAndText(visibleChatMessages(chatRounds, [])), [
    ['user', '第二问'],
    ['assistant', '第二答'],
  ], 'the dialog renders only the most recent question and its final answer')
  assert.deepEqual(roleAndText(latestChatRound(chatRounds.slice(0, 3))), [
    ['user', '第二问'],
  ], 'a pending reply shows its question without an older answer')
  assert.deepEqual(roleAndText(visibleChatMessages(chatRounds, [
    { localId: 'local-old', text: '较早的待确认问题', baseline: 4 },
    { localId: 'local-new', text: '第三问', baseline: 4 },
  ])), [
    ['user', '第三问'],
  ], 'a just-sent question immediately replaces the previous round')
  assert.equal(visibleChatMessages(chatRounds, [
    { localId: 'local-old', text: '较早的待确认问题', baseline: 4 },
    { localId: 'local-new', text: '第三问', baseline: 4 },
  ])[0].key, 'local-new')
  assert.equal(visibleChatMessages(chatRounds, []).some(message => message.pending), false)
  assert.deepEqual(visibleChatMessages([], []), [], 'a fresh conversation still renders its empty state')
  assert.ok(!clientSource.includes('chat.messages.map(message => h(\'div\''),
    'the dialog never renders the complete stored transcript directly')
  assert.ok(!clientSource.includes('pending.map(item => h(\'div\''),
    'the dialog never renders every optimistic question at once')
  const watermarkHelper = clientSource.match(/function resolveChatPlaceholder\(t, kind, state\) \{[\s\S]*?\n    \}/)
  assert.ok(watermarkHelper, 'the client exposes a pure watermark resolver')
  const { resolveChatPlaceholder } = new Function(
    `${watermarkHelper[0]}\nreturn { resolveChatPlaceholder }`)()
  const watermarkLabels = {
    chatPlaceholderHome: 'GPP purpose',
    chatPlaceholderApp: 'App purpose',
    chatAiHintPreparing: 'AI preparing',
    chatAiHintSending: 'AI receiving',
    chatAiHintThinking: 'AI thinking',
    chatAiHintTool: 'AI operating',
  }
  const watermarkT = key => watermarkLabels[key]
  assert.deepEqual(resolveChatPlaceholder(watermarkT, 'home', {}), { text: 'GPP purpose', ai: false },
    'an idle home input advertises the GPP dialog purpose')
  assert.deepEqual(resolveChatPlaceholder(watermarkT, 'app', {
    preparing: false, busy: false, sending: false, pending: false, activity: null,
  }), { text: 'App purpose', ai: false }, 'an idle app input advertises the app dialog purpose')
  assert.deepEqual(resolveChatPlaceholder(watermarkT, 'app', { preparing: true }),
    { text: 'AI preparing', ai: true }, 'session preparation is an AI reminder')
  assert.deepEqual(resolveChatPlaceholder(watermarkT, 'app', { sending: true }),
    { text: 'AI receiving', ai: true }, 'sending a message is an AI reminder')
  assert.deepEqual(resolveChatPlaceholder(watermarkT, 'app', { pending: true }),
    { text: 'AI receiving', ai: true }, 'a queued question is an AI reminder')
  assert.deepEqual(resolveChatPlaceholder(watermarkT, 'app', {
    busy: true, activity: { kind: 'thinking' },
  }), { text: 'AI thinking', ai: true }, 'thinking shows the short thinking reminder')
  assert.deepEqual(resolveChatPlaceholder(watermarkT, 'home', {
    busy: true, activity: { kind: 'tool', tool: 'gpp_events' },
  }), { text: 'AI operating', ai: true }, 'tool work shows a short reminder without leaking tool detail')
  assert.deepEqual(resolveChatPlaceholder(watermarkT, 'app', {
    preparing: false, busy: false, sending: false, pending: false,
    activity: { kind: 'thinking' },
  }), { text: 'App purpose', ai: false }, 'stale activity never colors or changes an idle watermark')
  assert.match(clientSource, /function ViewWorkerTabTitle\(props\) \{[\s\S]{0,200}t\('tabTitle'\)/)
  assert.ok(!clientSource.includes("view !== null ? (view.title || t('interfaceTitle')) : t('tabTitle')"), 'the GPP tab label never follows the app title')
  assert.match(clientSource, /function useLiveView\(ownerId, reportPresence = false\)/)
  assert.match(clientSource, /api\/viewworker\/presence/)
  assert.match(clientSource, /api\/viewworker\/live\?/)
  assert.match(clientSource, /LIVE_POLL_MS = 350/)

  console.log('GPP TESTS PASSED')
  console.log(JSON.stringify({
    toolCount: tools.size,
    toolNames: [...tools.keys()],
    skill: skill.name,
    homeViewId: home.viewId,
    appIds,
  }, null, 2))
})().catch((error) => {
  console.error(error && error.stack ? error.stack : String(error))
  process.exitCode = 1
}).finally(() => {
  for (const dir of [tempHome, tempWorkspace]) {
    try { fs.rmSync(dir, { recursive: true, force: true }) } catch {}
  }
})
