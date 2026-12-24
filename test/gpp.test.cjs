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
    snapshot() { return { asOfSeq: 0, values: {} } },
  },
  agents: { get() { return undefined } },
  workingDirectory: { get() { return tempWorkspace } },
  logger: { warn() {}, info() {}, error() {} },
  on() { return () => {} },
}

function execFor(sessionId) {
  return { agent: { id: sessionId, session: { id: sessionId } } }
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

  const home = await tools.get('gpp_start').execute({}, execFor('session-test'))
  assert.equal(home.title, 'GPP')
  assert.equal(home.appCount, list.appCount)
  assert.ok(home.apps.some(app => app.id === 'test-app'))
  const homeHtml = readView(home.viewId).html
  assert.match(homeHtml, /GPP OS/)
  assert.match(homeHtml, /Genuine People Personalities/)
  assert.match(homeHtml, /gpp-open-app/)
  assert.match(homeHtml, /window\.gpp/)
  assert.match(homeHtml, /window\.viewworker/)
  assert.match(homeHtml, /调查问卷/)
  assert.match(homeHtml, /📋/)

  const route = fetchRoutes.get('/api/viewworker/view')
  assert.ok(route, 'view route is registered')
  const response = await route.fetch(new Request(`http://localhost/api/viewworker/view?viewId=${encodeURIComponent(home.viewId)}`))
  assert.equal(response.status, 200)
  const served = await response.text()
  assert.match(served, /window\.gpp = window\.viewworker/, 'served page carries the GPP bridge alias')
  assert.match(served, /data-viewworker-bridge/, 'ViewWorker transport bridge is injected')

  const survey = await tools.get('gpp_open_app').execute({
    app: '调查问卷应用',
    view_id: home.viewId,
    replacements: { responses: [], flash: null },
  }, execFor('session-test'))
  assert.equal(survey.appId, 'survey-app')
  assert.equal(survey.title, '调查问卷')
  assert.equal(survey.viewId, home.viewId)
  assert.equal(survey.updated, true)
  assert.match(readView(home.viewId).html, /客户满意度调查/)

  const drawing = await tools.get('gpp_open_app').execute({ app: 'drawing-app' }, execFor('session-test'))
  assert.equal(drawing.appId, 'drawing-app')
  assert.match(readView(drawing.viewId).html, /900/)
  assert.match(readView(drawing.viewId).html, /canvas/)
  const legacyDocument = await tools.get('viewworker_render_app').execute({ path: 'custom-app.md', replacements: {} }, execFor('session-test'))
  assert.equal(legacyDocument.updated, false)
  assert.match(readView(legacyDocument.viewId).html, /GPP test app/)
  const legacyOpen = await tools.get('viewworker_open').execute({ view_id: drawing.viewId }, execFor('session-test'))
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
  async function postEvents(events) {
    return eventsRoute.fetch(new Request('http://localhost/api/viewworker/events', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ viewId: home.viewId, events }),
    }))
  }
  const clickResponse = await postEvents([{ type: 'click', ts: Date.now(), localX: 12, localY: 18 }])
  assert.equal(clickResponse.status, 200)
  await new Promise(resolve => setTimeout(resolve, 450))
  assert.equal(wakeMessages.length, 1, 'an ordinary interaction wakes the agent')
  const clickText = wakeMessages[0].content.map(part => part.text || '').join('')
  assert.match(clickText, /GPP captured 1 new interaction/)
  const launcherResponse = await postEvents([{
    type: 'custom',
    name: 'gpp-open-app',
    ts: Date.now(),
    data: { appId: 'drawing-app', appName: '绘图应用' },
  }])
  assert.equal(launcherResponse.status, 200)
  await new Promise(resolve => setTimeout(resolve, 450))
  assert.equal(wakeMessages.length, 2, 'a GPP launcher click wakes the agent')
  const launcherText = wakeMessages[1].content.map(part => part.text || '').join('')
  assert.match(launcherText, /GPP launcher request/)
  assert.match(launcherText, /drawing-app/)
  assert.match(launcherText, /gpp_open_app/)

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
