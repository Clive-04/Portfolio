// Production build under the real Content Security Policy.
// Serves dist/ with every response header from vercel.json (like production),
// then checks both designs in headless Edge/Chrome for CSP violations, console
// errors, fonts, images, saved preferences, and design switching.
//
//   npm run build && npm run qa:csp
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, reporter, sleep } from './cdp.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const dist = join(root, 'dist')
if (!existsSync(join(dist, 'index.html'))) throw new Error('dist/ is missing: run `npm run build` first.')
const rule = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')).headers.find((h) => h.source === '/(.*)')
const headers = Object.fromEntries(rule.headers.map((h) => [h.key, h.value]))
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json',
  '.pdf': 'application/pdf', '.ico': 'image/x-icon', '.txt': 'text/plain', '.xml': 'application/xml',
}
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = normalize(join(dist, path))
  if (!file.startsWith(dist)) return res.writeHead(403).end()
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html')
  res.writeHead(200, { ...headers, 'Content-Type': types[extname(file)] ?? 'application/octet-stream' })
  res.end(readFileSync(file))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const PAGE = `http://localhost:${server.address().port}/`

const b = await launch()
const { check, done } = reporter()
const problems = []
const requests = []
b.onEvent((m) => {
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') problems.push(`log/${m.params.entry.source}: ${m.params.entry.text}`)
  if (m.method === 'Runtime.exceptionThrown') problems.push(`exception: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`)
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push(`console.error: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`)
  if (m.method === 'Network.loadingFailed' && !m.params.canceled) problems.push(`request failed: ${m.params.errorText}`)
  if (m.method === 'Network.requestWillBeSent') requests.push(m.params.request.url)
})
for (const d of ['Log', 'Network']) await b.send(`${d}.enable`)
// Count CSP violation events and record every write of the design preference.
await b.send('Page.addScriptToEvaluateOnNewDocument', {
  source: `window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI));
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'portfolio:design') { const w = JSON.parse(sessionStorage.getItem('__writes') || '[]'); w.push(String(v)); set.call(sessionStorage, '__writes', JSON.stringify(w)) }
      return set.call(this, k, v)
    };`,
})
await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])

async function load(prefs) {
  await b.send('Page.navigate', { url: PAGE })
  await sleep(500)
  await b.evaluate(`localStorage.clear(); sessionStorage.clear(); localStorage.setItem('portfolio:sound-prompt-dismissed','true'); ${Object.entries(prefs).map(([k, v]) => `localStorage.setItem('portfolio:${k}','${v}')`).join(';')}`)
  problems.length = 0
  requests.length = 0
  await b.send('Page.navigate', { url: PAGE })
  await sleep(1500)
}
const STATE = `(() => { const r = document.documentElement, cs = getComputedStyle(r); return { design: r.dataset.design, cp: cs.getPropertyValue('--cp-action').trim(), focus: cs.getPropertyValue('--color-focus').trim().toLowerCase() } })()`
/** Scrolls the page so lazy images load; images in closed case-study dialogs load only on open (by design). */
const ASSETS = `(async () => {
  for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)) }
  await new Promise((r) => setTimeout(r, 1200)); scrollTo(0, 0)
  await document.fonts.ready
  const fonts = [...new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')))]
  const imgs = [...document.images].filter((i) => !i.closest('dialog:not([open])'))
  return { fonts, images: imgs.length, broken: imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.currentSrc || i.src) }
})()`

for (const vp of [{ n: 'desktop 1280', w: 1280, h: 800, m: false }, { n: 'mobile 390', w: 390, h: 844, m: true }]) {
  await b.size(vp.w, vp.h, vp.m)
  for (const [label, prefs, want] of [
    ['Pixel Day', { design: 'pixel', 'color-theme': 'day' }, { design: 'pixel', focus: '#245aa5', fonts: ['Plus Jakarta Sans Variable', 'Pixelify Sans UI'] }],
    ['Pixel Night', { design: 'pixel', 'color-theme': 'night' }, { design: 'pixel', focus: '#72a7ff', fonts: ['Plus Jakarta Sans Variable', 'Pixelify Sans UI'] }],
    ['Cyberpunk', { design: 'classic' }, { design: 'classic', focus: '#00f0ff', fonts: ['Plus Jakarta Sans Variable', 'Chakra Petch UI'] }],
  ]) {
    await load(prefs)
    const s = await b.evaluate(STATE)
    const a = await b.evaluate(ASSETS)
    const csp = await b.evaluate('window.__csp.length')
    const tag = `${vp.n} ${label}`
    const pixel = want.design === 'pixel'
    check(`${tag}: saved ${prefs.design} loads`, s.design === want.design, JSON.stringify(s))
    check(`${tag}: Cyberpunk tokens ${pixel ? 'unset' : 'set'}`, pixel ? s.cp === '' : s.cp === '#f5e900', s.cp || '(unset)')
    check(`${tag}: focus color ${want.focus}`, s.focus === want.focus, s.focus)
    check(`${tag}: fonts load`, want.fonts.every((f) => a.fonts.includes(f)), a.fonts.join(', '))
    if (pixel) check(`${tag}: no Chakra Petch download`, !requests.some((u) => u.includes('chakra-petch')), requests.filter((u) => u.includes('chakra')).join(', ') || 'none')
    check(`${tag}: images load`, a.images > 0 && a.broken.length === 0, `${a.images} images, broken: ${a.broken.join(', ') || 'none'}`)
    check(`${tag}: 0 CSP violations, 0 console errors`, csp === 0 && problems.length === 0, [...problems, csp ? `${csp} CSP events` : ''].filter(Boolean).join(' | '))
  }
}

// Switching through the real buttons writes only `classic` or `pixel`, and reload keeps it.
await b.size(1280, 800, false)
await load({ design: 'pixel', 'color-theme': 'day' })
const click = (text) => b.evaluate(`(() => { const x = [...document.querySelectorAll('button')].find((y) => y.textContent.trim() === '${text}'); x?.click(); return !!x })()`)
check('switch: Pixel shows "Switch to Cyberpunk"', await click('Switch to Cyberpunk'))
await sleep(500)
await b.send('Page.reload')
await sleep(1500)
check('switch: reload keeps Cyberpunk (classic)', (await b.evaluate(STATE)).design === 'classic')
check('switch: Cyberpunk shows "Switch to Pixel"', await click('Switch to Pixel'))
await sleep(500)
await b.send('Page.reload')
await sleep(1500)
check('switch: reload keeps Pixel', (await b.evaluate(STATE)).design === 'pixel')
const writes = JSON.parse(await b.evaluate(`sessionStorage.getItem('__writes') || '[]'`))
check('switch: only "classic" or "pixel" is ever written', writes.length >= 2 && writes.every((w) => w === 'classic' || w === 'pixel'), writes.join(', '))
check('switch: 0 CSP violations, 0 console errors', problems.length === 0, problems.join(' | '))

// No-script fallback: theme-init.js and React never run, so <html> has no data-design.
// The full Cyberpunk dive (motion on: shard, traces, canvas sampling, handoff, reconstruction) under the production headers.
await b.media([])
await b.size(1280, 800, false)
await load({ design: 'classic' })
const diveRun = await b.evaluate(`(async () => {
  const d = document.querySelector('dialog[aria-labelledby="gate-name"]')
  if (!d) return { gate: false }
  let canvas = false
  new MutationObserver(() => { if (document.querySelector('canvas')) canvas = true }).observe(document.body, { childList: true, subtree: true })
  ;[...d.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Dive into the net').click()
  // Wait for the gate to close (the full motion dive runs about 5 s), at most 10 s.
  await new Promise((r) => { const t = performance.now(); (function poll() { if (!document.querySelector('dialog[aria-labelledby="gate-name"]') || performance.now() - t > 10000) setTimeout(r, 1200); else setTimeout(poll, 50) })() })
  return { gate: true, canvas, closed: !document.querySelector('dialog[aria-labelledby="gate-name"]'), csp: window.__csp.length }
})()`)
check(
  'Cyberpunk dive: 0 CSP violations, 0 console errors',
  diveRun.gate && diveRun.canvas && diveRun.closed && diveRun.csp === 0 && problems.length === 0,
  JSON.stringify({ ...diveRun, problems }),
)
await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])

// Entry gate cover: theme-init.js runs but the app bundle is blocked, so React never
// opens the gate. The production stylesheet still loads, so the cover is drawn,
// and it must hide itself after 3 s so the page is never trapped behind it.
await b.send('Network.setBlockedURLs', { urls: ['*/assets/index-*.js'] })
await load({ design: 'classic' })
const coverAt = `(() => { const s = getComputedStyle(document.body, '::after'); return { gate: document.documentElement.dataset.gate ?? null, app: !!document.querySelector('#main'), content: s.content, visibility: s.visibility } })()`
const early = await b.evaluate(coverAt)
await sleep(2000)
const late = await b.evaluate(coverAt)
check(
  'gate cover: drawn before React, gone after 3 s without it',
  early.gate === 'pending' && !early.app && early.content !== 'none' && early.visibility === 'visible' && late.visibility === 'hidden',
  JSON.stringify({ early, late }),
)
await b.send('Network.setBlockedURLs', { urls: [] })

await b.send('Emulation.setScriptExecutionDisabled', { value: true })
await b.send('Page.navigate', { url: PAGE })
await sleep(1200)
const fb = await b.evaluate(`(() => { const r = document.documentElement, cs = getComputedStyle(r); return { attr: r.getAttribute('data-design'), bg: getComputedStyle(document.body).backgroundColor, scheme: cs.colorScheme } })()`)
check('no-script: dark Cyberpunk fallback applies', fb.attr === null && fb.bg === 'rgb(5, 6, 8)' && fb.scheme === 'dark', JSON.stringify(fb))
await b.send('Emulation.setScriptExecutionDisabled', { value: false })

await b.close()
server.close()
process.exit(done())
