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
  on() { return () => {} },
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

function writeLegacyStorage() {
  const legacyViewId = 'vw_11111111-1111-4111-8111-111111111111'
  const legacyView = path.join(tempHome, 'viewworker', 'views', legacyViewId)
  const legacyResponses = path.join(tempHome, 'viewworker', 'app-data', 'survey-app', 'responses')
  fs.mkdirSync(legacyView, { recursive: true })
  fs.mkdirSync(legacyResponses, { recursive: true })
  fs.writeFileSync(path.join(legacyView, 'meta.json'), JSON.stringify({
    viewId: legacyViewId,
    sessionId: 'session-legacy',
    title: 'Legacy interface',
    html: '<!doctype html><html><body>legacy</body></html>',
    createdAt: 1,
    updatedAt: 2,
  }))
  fs.writeFileSync(path.join(legacyView, 'events.jsonl'), '{"seq":1,"receivedAt":1,"type":"click","data":{}}\n')
  fs.writeFileSync(path.join(legacyResponses, 'legacy.json'), JSON.stringify({ responseId: 'legacy' }))
  return legacyViewId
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

<!-- viewworker-runtime-html:start -->
\`\`\`html
<!doctype html><html><head><title>Test</title></head><body><h1>GPP test app</h1></body></html>
\`\`\`
<!-- viewworker-runtime-html:end -->
`)
}

;(async () => {
  writeCustomApp()
  const legacyViewId = writeLegacyStorage()
  const mod = await import(pathToFileURL(path.join(root, 'index.js')).href)
  await mod.apply(ctx)

  assert.ok(fs.existsSync(path.join(tempHome, 'gpp', 'views', legacyViewId, 'meta.json')), 'legacy view is copied into GPP storage')
  assert.ok(fs.existsSync(path.join(tempHome, 'viewworker', 'views', legacyViewId, 'meta.json')), 'legacy storage remains as backup')
  assert.ok(fs.existsSync(path.join(tempHome, 'gpp', 'app-data', 'survey-app', 'responses', 'legacy.json')), 'legacy app data is copied into GPP storage')
  assert.ok(fs.existsSync(path.join(tempHome, 'gpp', '.gpp-storage-migrated')), 'storage migration marker is written')
  const migratedEvents = await tools.get('gpp_events').execute({ view_id: legacyViewId, after: 0 }, execFor('session-test'))
  assert.equal(migratedEvents.total, 1, 'migrated views are readable through GPP tools')

  const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  assert.equal(packageJson.name, 'dsh-gpp')
  assert.equal(packageJson.version, '2.0.0')
  assert.equal(mod.name, 'gpp')
  assert.match(fs.readFileSync(path.join(root, 'client.js'), 'utf8'), /id: 'dsh-gpp'/)
  assert.match(fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8'), /name: 'dsh-gpp'/)

  for (const name of [
    'gpp_render', 'gpp_render_app', 'gpp_list_apps', 'gpp_start', 'gpp_open_app',
    'gpp_events', 'gpp_open', 'gpp_close', 'gpp_command',
    'viewworker_render', 'viewworker_render_app', 'viewworker_events',
    'viewworker_open', 'viewworker_close', 'viewworker_command',
  ]) {
    assert.ok(tools.has(name), `tool ${name} is registered`)
  }
  assert.ok(tools.get('viewworker_render').description.includes('gpp_render'), 'legacy render alias points to the GPP tool')
  assert.ok(skills.has('gpp-apps'), 'GPP application skill is registered')
  assert.ok(!skills.has('viewworker-apps'), 'legacy skill name is not registered twice')
  const skill = skills.get('gpp-apps')
  assert.match(skill.description, /启动GPP/)
  assert.match(skill.content, /gpp_start/)
  assert.match(skill.content, /gpp_open_app/)

  const list = await tools.get('gpp_list_apps').execute({}, execFor('session-test'))
  const appIds = list.apps.map(app => app.id)
  assert.deepEqual(list.apps.slice(0, 3).map(app => app.id), ['test-app', 'survey-app', 'drawing-app'])
  assert.ok(appIds.includes('survey-app') && appIds.includes('drawing-app'))
  assert.ok(!appIds.includes('gpp'), 'GPP home is not listed as an application')
  assert.equal(list.apps.find(app => app.id === 'survey-app').icon, '📋')
  assert.equal(list.apps.find(app => app.id === 'drawing-app').color, '#e26d3c')
  assert.equal(list.apps.find(app => app.id === 'drawing-app').title, 'AI 画板')
  assert.equal(list.apps.find(app => app.id === 'drawing-app').version, '3.0')
  assert.equal(list.apps.find(app => app.id === 'survey-app').version, '1.7')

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
  assert.match(homeHtml, /window\.viewworker/)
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
  assert.match(served, /window\.gpp = window\.viewworker/, 'served page carries the GPP bridge alias')
  assert.match(served, /data-viewworker-bridge/, 'ViewWorker transport bridge is injected')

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
  assert.match(drawingHtml, /中国，我爱你/)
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
  const legacyDocument = await callTool('viewworker_render_app', { path: 'custom-app.md', replacements: {} })
  assert.equal(legacyDocument.updated, false)
  const legacyView = readView(legacyDocument.viewId)
  assert.equal(legacyView.gpp.kind, 'app', 'a gpp-app Markdown document gets GPP app chrome metadata through render_app')
  assert.equal(legacyView.gpp.appId, 'test-app')
  assert.equal(legacyView.gpp.homeViewId, home.viewId)
  assert.match(legacyView.html, /GPP test app/)
  const legacyOpen = await callTool('viewworker_open', { view_id: drawing.viewId })
  assert.equal(legacyOpen.viewId, drawing.viewId)
  assert.equal(legacyOpen.changed, true)

  const legacyEvents = await tools.get('viewworker_events').execute({ view_id: home.viewId, after: 0 }, execFor('session-test'))
  assert.ok(Array.isArray(legacyEvents.events))
  assert.equal(legacyEvents.timedOut, false)

  const legacyClose = await tools.get('viewworker_close').execute({}, execFor('session-test'))
  assert.equal(typeof legacyClose.commandId, 'string')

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
  const returnResponse = await postEvents(drawing.viewId, [{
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

  const clientSource = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
  assert.ok(!clientSource.includes('vw-appbar-brand'), 'the app title bar only shows the app identity, not a GPP brand label')
  assert.match(clientSource, /const isGppHome = gppMeta !== null && gppMeta\.kind === 'home'/)
  assert.match(clientSource, /height: calc\(100% - 28px\)/, 'the GPP tab shell owns the device frame height')
  assert.match(clientSource, /margin: 14px/, 'the GPP tab shell owns the device frame margin')
  assert.match(clientSource, /border-radius: 30px/, 'the GPP tab shell owns the device frame radius')
  assert.match(clientSource, /isGppHome[\s\S]{0,60}\? null[\s\S]{0,120}vw-tab-header/, 'the GPP home has no in-tab header')
  assert.match(clientSource, /function ViewWorkerTabTitle\(props\) \{[\s\S]{0,200}t\('tabTitle'\)/)
  assert.ok(!clientSource.includes("view !== null ? (view.title || t('interfaceTitle')) : t('tabTitle')"), 'the GPP tab label never follows the app title')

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
