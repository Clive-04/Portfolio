// Design-mode regression snapshots (Pixel protection for the Cyberpunk redesign).
//
// For each design / color theme / viewport it records:
//   - a full-page screenshot (PNG), for looking at;
//   - every CSS custom property on <html> (the token values);
//   - a computed-style fingerprint of every element and its ::before/::after,
//     for an exact before/after comparison.
// The companion and its speech bubble move over time, so they are left out of
// the fingerprint (their own suite, `npm run qa:companion`, covers them).
//
// Drives an installed Edge or Chrome over the DevTools protocol, so it needs no
// extra dependencies. Reduced motion is emulated so scroll reveals settle at once.
//
//   npm run dev                                    (in one terminal)
//   npm run qa:snapshot -- capture <dir>           (records a baseline)
//   npm run qa:snapshot -- compare <before> <after> (prints what changed)
//
// A second pair covers interaction states (the fingerprint above only sees the page at rest):
//   npm run qa:snapshot -- states <dir>                      (records rest, hover, focus and pressed)
//   npm run qa:snapshot -- compare-states <before> <after>   (prints differing paths and properties)
// `states` visits every a[href], button, [role="tab"] and summary in main, header and footer. For each
// it records the computed style of the element, its ::before/::after and all its descendants (icons
// move on hover) at rest, under a real mouse hover, with focus + focus-visible forced, and with
// active forced. Each read waits for the subtree's animations to finish (700 ms at most).
// Both run under reduced motion and no-preference (names end -reduce / -motion); on mobile the phone menu
// is opened for a second pass over its links. A covered element gets forced :hover instead of the pointer.
// compare-states exits non-zero when it finds any difference.
//
// Options: QA_URL (default http://localhost:5173/), QA_DESIGNS (default "pixel").
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { launch, sleep as pause } from './cdp.mjs'

const [mode, a, b] = process.argv.slice(2)

/* ---------- compare ---------- */

if (mode === 'compare') {
  if (!a || !b) throw new Error('Usage: compare <before-dir> <after-dir>')
  const names = JSON.parse(readFileSync(join(a, 'index.json'), 'utf8'))
  let failed = false
  for (const name of names) {
    const before = JSON.parse(readFileSync(join(a, `${name}.json`), 'utf8'))
    const afterPath = join(b, `${name}.json`)
    if (!existsSync(afterPath)) {
      console.log(`Failed  ${name}: missing in ${b}`)
      failed = true
      continue
    }
    const after = JSON.parse(readFileSync(afterPath, 'utf8'))
    const diffs = []
    for (const key of new Set([...Object.keys(before.tokens), ...Object.keys(after.tokens)])) {
      // A token this design never sets reads as empty, whether or not another design declares it.
      const was = before.tokens[key] ?? ''
      const now = after.tokens[key] ?? ''
      if (was !== now) diffs.push(`token ${key}: ${was || '(unset)'} -> ${now || '(unset)'}`)
    }
    if (before.page.height !== after.page.height) diffs.push(`page height: ${before.page.height} -> ${after.page.height}`)
    // The page's own origin (e.g. a baseline served on another port) is not a style difference.
    const local = (v) => (typeof v === 'string' ? v.replace(/https?:\/\/(localhost|127\.0\.0\.1):\d+/g, '') : v)
    const afterEls = new Map(after.elements.map((e) => [e.path, e]))
    for (const el of before.elements) {
      const other = afterEls.get(el.path)
      if (!other) {
        diffs.push(`element removed: ${el.path}`)
        continue
      }
      afterEls.delete(el.path)
      // Hidden (display:none) in both captures: it draws nothing, so only a change of `display` itself matters.
      if (el.style.display === 'none' && other.style.display === 'none') continue
      for (const prop of Object.keys(el.style)) {
        if (local(el.style[prop]) !== local(other.style[prop])) diffs.push(`${el.path} { ${prop}: ${el.style[prop]} -> ${other.style[prop]} }`)
      }
    }
    for (const path of afterEls.keys()) diffs.push(`element added: ${path}`)
    if (diffs.length) failed = true
    console.log(`${diffs.length ? 'Failed ' : 'Passed '} ${name}: ${before.elements.length} elements, ${Object.keys(before.tokens).length} tokens, ${diffs.length} differences`)
    for (const d of diffs.slice(0, 40)) console.log(`    ${d}`)
    if (diffs.length > 40) console.log(`    … ${diffs.length - 40} more`)
  }
  process.exit(failed ? 1 : 0)
}

/* ---------- states / compare-states ---------- */

const STATE_NAMES = ['rest', 'hover', 'focus', 'pressed']

if (mode === 'compare-states') {
  if (!a || !b) throw new Error('Usage: compare-states <before-dir> <after-dir>')
  // One flat map per capture: "path | state | descendant | part | property" -> value.
  const flatten = (data) => {
    const out = new Map()
    for (const [path, states] of Object.entries(data.elements)) {
      for (const state of STATE_NAMES) {
        const entry = states[state]
        if (typeof entry === 'string') {
          out.set(`${path} | ${state}`, entry)
          continue
        }
        for (const [rel, parts] of Object.entries(entry)) {
          for (const [part, style] of Object.entries(parts)) {
            for (const [prop, value] of Object.entries(style)) out.set(`${path} | ${state} | ${rel || '.'} | ${part} | ${prop}`, value)
          }
        }
      }
    }
    return out
  }
  const names = JSON.parse(readFileSync(join(a, 'index.json'), 'utf8'))
  let failed = false
  for (const name of names) {
    const afterPath = join(b, `${name}.states.json`)
    if (!existsSync(afterPath)) {
      console.log(`Failed  ${name}: missing in ${b}`)
      failed = true
      continue
    }
    const before = JSON.parse(readFileSync(join(a, `${name}.states.json`), 'utf8'))
    const after = JSON.parse(readFileSync(afterPath, 'utf8'))
    const was = flatten(before)
    const now = flatten(after)
    const diffs = []
    for (const [key, value] of was) {
      if (!now.has(key)) diffs.push(`${key}: ${value} -> (missing)`)
      else if (now.get(key) !== value) diffs.push(`${key}: ${value} -> ${now.get(key)}`)
    }
    for (const key of now.keys()) if (!was.has(key)) diffs.push(`${key}: (missing) -> ${now.get(key)}`)
    if (diffs.length) failed = true
    const c = after.counts ?? {}
    console.log(`${diffs.length ? 'Failed ' : 'Passed '} ${name}: ${Object.keys(before.elements).length} entries, ${was.size} values, ${diffs.length} differences (after: ${c.forcedHover ?? '?'} forced hover, ${c.notRendered ?? '?'} not rendered, ${c.menu ?? 0} menu items)`)
    for (const d of diffs.slice(0, 40)) console.log(`    ${d}`)
    if (diffs.length > 40) console.log(`    … ${diffs.length - 40} more`)
  }
  process.exit(failed ? 1 : 0)
}

if (mode === 'states') {
  if (!a) throw new Error('Usage: states <out-dir>')
  const url = process.env.QA_URL ?? 'http://localhost:5173/'
  const designs = (process.env.QA_DESIGNS ?? 'pixel').split(',')
  const viewports = [
    { name: 'desktop', width: 1280, height: 800, mobile: false },
    { name: 'mobile', width: 390, height: 844, mobile: true },
  ]
  mkdirSync(a, { recursive: true })
  const cdp = await launch()
  const { send, evaluate } = cdp
  await send('DOM.enable')
  await send('CSS.enable')
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })

  // In the page: the interactive elements, and a reader for one element's subtree.
  const SETUP = `(() => {
    const PROPS = ['display', 'position', 'top', 'left', 'width', 'height', 'margin', 'padding', 'color',
      'background-color', 'background-image', 'border-top', 'border-right', 'border-bottom', 'border-left',
      'border-radius', 'box-shadow', 'outline', 'outline-offset', 'font-family', 'font-size', 'font-weight',
      'line-height', 'letter-spacing', 'text-transform', 'text-decoration', 'text-decoration-thickness',
      'text-underline-offset', 'opacity', 'transform', 'translate', 'scale', 'rotate', 'clip-path', 'filter',
      'z-index', 'visibility', 'content', 'grid-template-columns', 'gap']
    const skip = (el) => el.closest('[class*=Companion], [class*=sprite], [class*=bubble]')
    const pathOf = (el) => {
      const parts = []
      for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
        const i = n.parentElement ? [...n.parentElement.children].indexOf(n) : 0
        parts.unshift(n.tagName.toLowerCase() + ':' + i)
      }
      return parts.join('>')
    }
    const read = (cs) => Object.fromEntries(PROPS.map((p) => [p, cs.getPropertyValue(p)]))
    const pseudoOf = (el, pseudo) => {
      const cs = getComputedStyle(el, pseudo)
      return cs.content !== 'none' && cs.content !== 'normal' ? read(cs) : { content: cs.content }
    }
    const sel = ['a[href]', 'button', '[role="tab"]', 'summary']
    const els = [...new Set(['main', 'header', 'footer'].flatMap((r) => sel.map((s) => r + ' ' + s)).flatMap((q) => [...document.querySelectorAll(q)]))]
      .filter((el) => !skip(el))
    window.__qa = {
      els,
      paths: els.map(pathOf),
      point(i) {
        const el = els[i]
        el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' })
        const box = el.getBoundingClientRect()
        if (box.width === 0 || box.height === 0) return { hidden: true }
        const r = el.getClientRects()[0] || box
        const x = r.left + r.width / 2, y = r.top + r.height / 2
        const top = document.elementFromPoint(x, y)
        return { x, y, covered: !(top && (top === el || el.contains(top))) }
      },
      async read(i) {
        const el = els[i]
        getComputedStyle(el).opacity
        // Endless animations never finish: freeze them at their start so every read is the same.
        const running = el.getAnimations({ subtree: true })
        for (const an of running) if (an.effect.getComputedTiming().iterations === Infinity) { an.pause(); an.currentTime = 0 }
        const settle = Promise.allSettled(running.filter((an) => an.effect.getComputedTiming().iterations !== Infinity).map((an) => an.finished))
        await Promise.race([settle, new Promise((r) => setTimeout(r, 700))])
        const out = {}
        for (const node of [el, ...el.querySelectorAll('*')]) {
          let rel = ''
          if (node !== el) {
            const chain = []
            for (let n = node; n !== el; n = n.parentElement) chain.unshift(n.tagName.toLowerCase() + ':' + [...n.parentElement.children].indexOf(n))
            rel = chain.join('>')
          }
          out[rel] = { self: read(getComputedStyle(node)), before: pseudoOf(node, '::before'), after: pseudoOf(node, '::after') }
        }
        return out
      },
    }
    return els.length
  })()`

  const forceState = async (i, classes) => {
    await send('DOM.getDocument', { depth: 0 })
    const { result } = await send('Runtime.evaluate', { expression: `window.__qa.els[${i}]` })
    const { nodeId } = await send('DOM.requestNode', { objectId: result.objectId })
    await send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: classes })
  }
  const move = (x, y) => send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })

  const index = []
  // One pass over the page's interactive elements. `only` limits it to some paths; `suffix` tags the keys.
  const pass = async (name, elements, methods, counts, { only = null, suffix = '' } = {}) => {
    const count = await evaluate(SETUP)
    const paths = await evaluate('window.__qa.paths')
    for (let i = 0; i < count; i++) {
      if (only && !only.has(paths[i])) continue
      const key = paths[i] + suffix
      await move(0, 0)
      const p = await evaluate(`window.__qa.point(${i})`)
      await pause(80)
      const entry = { rest: await evaluate(`window.__qa.read(${i})`) }
      if (p.hidden) {
        for (const s of ['hover', 'focus', 'pressed']) entry[s] = 'not rendered'
      } else {
        if (p.covered) {
          // The pointer would hit something else here, so force :hover instead.
          await forceState(i, ['hover'])
          await pause(60)
          entry.hover = await evaluate(`window.__qa.read(${i})`)
          await forceState(i, [])
          methods[key] = 'forced'
          counts.forcedHover += suffix ? 0 : 1
        } else {
          await move(p.x, p.y)
          await pause(60)
          entry.hover = await evaluate(`window.__qa.read(${i})`)
          await move(0, 0)
          await pause(60)
          methods[key] = 'mouse'
        }
        await forceState(i, ['focus', 'focus-visible'])
        await pause(60)
        entry.focus = await evaluate(`window.__qa.read(${i})`)
        await forceState(i, ['active'])
        await pause(60)
        entry.pressed = await evaluate(`window.__qa.read(${i})`)
        await forceState(i, [])
      }
      elements[key] = entry
    }
    return { count, paths }
  }

  for (const design of designs) {
    const themes = design === 'pixel' ? ['day', 'night'] : ['day']
    for (const theme of themes) {
      for (const vp of viewports) {
        for (const motion of ['reduce', 'motion']) {
          const base = design === 'pixel' ? `${design}-${theme}-${vp.name}` : `${design}-${vp.name}`
          const name = `${base}-${motion}`
          await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion === 'reduce' ? 'reduce' : 'no-preference' }] })
          await send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile })
          await send('Page.navigate', { url })
          await pause(500)
          await evaluate(`localStorage.clear(); sessionStorage.setItem('portfolio:gate-seen','1'); localStorage.setItem('portfolio:sound-prompt-dismissed','true'); localStorage.setItem('portfolio:color-theme','${theme}'); localStorage.setItem('portfolio:design','${design}')`)
          await send('Page.navigate', { url })
          await pause(2500)
          await evaluate('document.fonts.ready.then(() => true)')
          const loaded = await evaluate('document.documentElement.dataset.design')
          if (loaded !== design) throw new Error(`${name}: page loaded as ${loaded}`)
          const elements = {}
          const methods = {}
          const counts = { forcedHover: 0, notRendered: 0, menu: 0 }
          const { paths } = await pass(name, elements, methods, counts)
          if (vp.mobile) {
            // The phone menu keeps its links off-screen or covered until the toggle is pressed: record those with it open.
            const hidden = new Set(paths.filter((p) => elements[p].hover === 'not rendered' || methods[p] === 'forced'))
            const opened = await evaluate(`(() => { const t = document.querySelector('header button[aria-expanded]'); if (!t) return false; t.click(); return true })()`)
            if (opened) {
              await pause(700)
              await pass(name, elements, methods, counts, { only: hidden, suffix: '#menu' })
              counts.menu = hidden.size
              await evaluate(`document.querySelector('header button[aria-expanded]').click()`)
              await pause(300)
            }
          }
          // Blind spots: still unrendered after the menu pass (a base entry with a rendered #menu twin is covered).
          counts.notRendered = Object.keys(elements).filter((k) => elements[k].hover === 'not rendered' && !(elements[k + '#menu'] && elements[k + '#menu'].hover !== 'not rendered')).length
          writeFileSync(join(a, `${name}.states.json`), JSON.stringify({ name, elements, methods, counts }, null, 1))
          index.push(name)
          console.log(`Captured ${name}: ${Object.keys(elements).length} entries, ${counts.forcedHover} forced hover, ${counts.notRendered} not rendered, ${counts.menu} menu items re-read`)
        }
      }
    }
  }
  writeFileSync(join(a, 'index.json'), JSON.stringify(index))
  await cdp.close()
  process.exit(0)
}

if (mode !== 'capture' || !a) throw new Error('Usage: capture <out-dir> | compare <before-dir> <after-dir> | states <out-dir> | compare-states <before-dir> <after-dir>')

/* ---------- capture ---------- */

const URL = process.env.QA_URL ?? 'http://localhost:5173/'
const DESIGNS = (process.env.QA_DESIGNS ?? 'pixel').split(',')
const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800, mobile: false },
  { name: 'mobile', width: 390, height: 844, mobile: true },
]
const BROWSERS = [
  process.env.QA_BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)
const browserPath = BROWSERS.find((p) => existsSync(p))
if (!browserPath) throw new Error('No Edge or Chrome found; set QA_BROWSER to its path.')

mkdirSync(a, { recursive: true })
const PORT = 9800 + Math.floor(Math.random() * 150)
const profile = mkdtempSync(join(tmpdir(), 'design-snapshot-'))
const browser = spawn(
  browserPath,
  [
    '--headless=new',
    '--disable-extensions',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-color-profile=srgb',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
)
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => (browser.kill(), process.exit(130)))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let targets = []
for (let i = 0; i < 60 && !targets.some((t) => t.type === 'page'); i++) {
  await sleep(200)
  targets = await fetch(`http://127.0.0.1:${PORT}/json/list`).then((r) => r.json(), () => [])
}
const page = targets.find((t) => t.type === 'page')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => ws.addEventListener('open', r, { once: true }))
let id = 0
const pending = new Map()
ws.addEventListener('message', (e) => {
  const msg = JSON.parse(e.data)
  if (msg.id) pending.get(msg.id)?.(msg)
})
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const n = ++id
    pending.set(n, (m) => (pending.delete(n), m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)))
    ws.send(JSON.stringify({ id: n, method, params }))
  })
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
  return r.result.value
}
await send('Runtime.enable')
await send('Page.enable')
await send('Page.bringToFront')
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })

/** Runs in the page: tokens plus a computed-style fingerprint of every element. */
const FINGERPRINT = `(async () => {
  await document.fonts.ready
  const PROPS = ['display', 'position', 'top', 'left', 'width', 'height', 'margin', 'padding', 'color',
    'background-color', 'background-image', 'border-top', 'border-right', 'border-bottom', 'border-left',
    'border-radius', 'box-shadow', 'outline', 'font-family', 'font-size', 'font-weight', 'line-height',
    'letter-spacing', 'text-transform', 'text-decoration', 'opacity', 'transform', 'translate', 'clip-path',
    'filter', 'z-index', 'visibility', 'content', 'grid-template-columns', 'gap']
  const skip = (el) => el.closest('[class*=Companion], [class*=sprite], [class*=bubble]')
  const pathOf = (el) => {
    const parts = []
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const i = n.parentElement ? [...n.parentElement.children].indexOf(n) : 0
      parts.unshift(n.tagName.toLowerCase() + ':' + i)
    }
    return parts.join('>')
  }
  const read = (cs) => Object.fromEntries(PROPS.map((p) => [p, cs.getPropertyValue(p)]))
  const elements = []
  for (const el of document.body.querySelectorAll('*')) {
    if (skip(el) || el.tagName === 'SCRIPT') continue
    const path = pathOf(el)
    elements.push({ path, style: read(getComputedStyle(el)) })
    for (const pseudo of ['::before', '::after']) {
      const cs = getComputedStyle(el, pseudo)
      if (cs.content !== 'none' && cs.content !== 'normal') elements.push({ path: path + pseudo, style: read(cs) })
    }
  }
  const names = new Set()
  const walk = (rules) => { for (const r of rules) { if (r.style) for (const p of r.style) if (p.startsWith('--')) names.add(p); if (r.cssRules) walk(r.cssRules) } }
  for (const sheet of document.styleSheets) { try { walk(sheet.cssRules) } catch {} }
  const root = getComputedStyle(document.documentElement)
  const tokens = Object.fromEntries([...names].sort().map((n) => [n, root.getPropertyValue(n).trim()]))
  return {
    page: { height: document.documentElement.scrollHeight, design: document.documentElement.dataset.design, theme: document.documentElement.dataset.colorTheme },
    tokens,
    elements,
  }
})()`

const index = []
for (const design of DESIGNS) {
  const themes = design === 'pixel' ? ['day', 'night'] : ['day']
  for (const theme of themes) {
    for (const vp of VIEWPORTS) {
      const name = design === 'pixel' ? `${design}-${theme}-${vp.name}` : `${design}-${vp.name}`
      await send('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.mobile })
      await send('Page.navigate', { url: URL })
      await sleep(500)
      await evaluate(`localStorage.clear(); localStorage.setItem('portfolio:sound-prompt-dismissed','true'); localStorage.setItem('portfolio:color-theme','${theme}'); localStorage.setItem('portfolio:design','${design}')`)
      await send('Page.navigate', { url: URL })
      await sleep(2500)
      const data = await evaluate(FINGERPRINT)
      if (data.page.design !== design) throw new Error(`${name}: page loaded as ${data.page.design}`)
      writeFileSync(join(a, `${name}.json`), JSON.stringify(data, null, 1))
      const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })
      writeFileSync(join(a, `${name}.png`), Buffer.from(shot.data, 'base64'))
      index.push(name)
      console.log(`Captured ${name}: ${data.elements.length} elements, ${Object.keys(data.tokens).length} tokens, ${data.page.height}px tall`)
    }
  }
}
writeFileSync(join(a, 'index.json'), JSON.stringify(index))
ws.close()
browser.kill()
await sleep(300)
try {
  rmSync(profile, { recursive: true, force: true })
} catch {
  // The browser can hold its profile for a moment after exit; the OS temp cleanup removes it later.
}
