// Browser checks for the Cyberpunk shell (design stored as `classic`):
// the node line and its top bar, themed headings and chips, and that Pixel is untouched.
// Spec: docs/superpowers/specs/2026-11-27-cyberpunk-shell-design.md
//
//   npm run dev               (in one terminal)
//   npm run qa:cyberpunk      (in another; QA_URL to change the address)
//
// The checks are split into named groups. `smoke` always runs; add `--only a,b` to run just those
// groups (plus smoke); every group opens its own page, so each passes alone and in any order.
//   node scripts/qa/cyberpunk-shell.mjs --only gate,top
//
// Headless, so animation frames run whether or not any window is visible.
import { launch, reporter, sleep } from './cdp.mjs'
import { published, stats } from '../../src/content/derived.ts'
import { profile } from '../../src/content/profile.ts'
import { projects } from '../../src/content/projects.ts'
import { sections } from '../../src/content/sections.ts'

const URL = process.env.QA_URL ?? 'http://localhost:5173/'
const ORIGIN = new globalThis.URL(URL).origin
const groups = new Map()

const args = process.argv.slice(2)
const onlyAt = args.findIndex((a) => a === '--only' || a.startsWith('--only='))
const only = onlyAt < 0 ? null : (args[onlyAt].startsWith('--only=') ? args[onlyAt].slice(7) : (args[onlyAt + 1] ?? '')).split(',').map((x) => x.trim()).filter(Boolean)

const b = await launch()
const { check, done, count } = reporter()

// Top-level scratch variables that a group may assign without declaring.
let navs, g

/** Resolves once the page's finite animations and transitions (the ones that will end) have finished. */
const SETTLE = `(async () => {
  const frame = () => new Promise((r) => { requestAnimationFrame(r); setTimeout(r, 100) })
  await frame(); await frame()
  const live = document.getAnimations().filter((a) => a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime))
  await Promise.race([Promise.allSettled(live.map((a) => a.finished)), new Promise((r) => setTimeout(r, 3000))])
  return true
})()`
const settle = () => b.evaluate(SETTLE)

/** In-page promise: resolves once `cond` (an expression) is truthy, or after `ms` so a stuck page fails its check instead of hanging. */
const until = (cond, ms = 3000) => `new Promise((r) => { const t = performance.now(); (function poll() { if (${cond} || performance.now() - t > ${ms}) r(); else setTimeout(poll, 20) })() })`

/** In-page promise: resolves once the scroll position has held still for 8 frames (a smooth scroll has landed). */
const STILL = `new Promise((r) => { let y = scrollY, n = 0; const t = performance.now(); (function poll() { requestAnimationFrame(() => { if (scrollY === y) n++; else { n = 0; y = scrollY } if (n >= 8 || performance.now() - t > 4000) r(); else poll() }) })() })`

/**
 * Waits for a freshly loaded page: the app mounted and fonts in; with `gated`, the entry gate up and (unless
 * `arrive` is false, when the boot line is the subject) past its boot; otherwise the page quiet, so a gate that
 * should be absent has had its chance to appear. `mount: false` is for a page whose app is blocked.
 */
async function ready({ gated = false, arrive = true, mount = true, scrolled = false } = {}) {
  const mounted = mount ? `document.fonts.status === 'loaded' && !!document.querySelector('main, #main')` : 'true'
  const gate = gated ? `(() => { const d = ${GATE}; return !!d && (${!arrive} || !d.hasAttribute('data-booting')) })()` : 'true'
  await b.waitFor(`!window.__qaOld && location.origin === '${ORIGIN}' && document.readyState !== 'loading' && ${mounted} && ${gate}`, 8000)
  if (!gated && mount) await settle()
  if (scrolled) await b.evaluate(STILL)
}

/**
 * Loads the page with saved preferences, optionally at a #hash. The entry gate
 * is marked seen unless `gate` is true, so shell checks see the page itself.
 * With `gate` it waits until the gate has arrived, unless `arrive` is false.
 */
async function open({ design = 'classic', width = 1280, height = 800, mobile = false, hash = '', theme = 'day', gate = false, arrive = true, mount = true } = {}) {
  await b.size(width, height, mobile)
  // `__qaOld` marks the page being left, so a wait never mistakes it for the one being loaded.
  await b.evaluate('window.__qaOld = true').catch(() => {})
  await b.send('Page.navigate', { url: URL })
  await b.waitFor(`!window.__qaOld && location.origin === '${ORIGIN}' && document.readyState !== 'loading'`)
  await b.evaluate(`localStorage.clear(); localStorage.setItem('portfolio:sound-prompt-dismissed','true'); localStorage.setItem('portfolio:color-theme','${theme}'); localStorage.setItem('portfolio:design','${design}'); sessionStorage.clear(); ${gate ? '' : "sessionStorage.setItem('portfolio:gate-seen','1');"} history.scrollRestoration = 'manual'; window.__qaOld = true`)
  // A fragment-only navigation would not reload, so saved preferences would never apply: always load afresh.
  if (hash) await b.send('Page.navigate', { url: 'about:blank' })
  await b.send('Page.navigate', { url: URL + hash })
  await ready({ gated: mount && gate && design === 'classic' && !hash, arrive, mount })
  // A deep link scrolls once, when the app mounts, and the section moves again as images and fonts size
  // themselves: wait for those, then for the scroll to hold still.
  if (hash) {
    // The first section's own hash (Identity, window 1) stays at the top.
    await b.waitFor(`document.readyState === 'complete' && document.fonts.status === 'loaded' && [...document.images].every((i) => i.complete) && (scrollY > 0 || '${hash}' === '#${sections[0].id}')`, 6000)
    await settle()
    await b.evaluate(STILL)
  }
}

/** Reloads the current page (keeping its storage), then waits as `ready` does. */
async function reload(options = {}) {
  await b.evaluate('window.__qaOld = true').catch(() => {})
  await b.send('Page.reload')
  await ready({ ...options, scrolled: true })
}

/** With the gate showing, scrolls the page behind it to `y` (QA only: a plain refresh starts at the top since V15, so the gate cannot be restored mid-page). */
async function scrollBehindGate(y) {
  await b.evaluate(`window.scrollTo({ top: ${y}, behavior: 'instant' })`)
  await settle()
}

// Shared helpers
// The node line and top bar (v2 spec 5.1): one `nav` labelled Sections inside the banner, the fixed right-edge line from 56rem
// (tall enough), a top bar with a "Nodes" menu otherwise.
const rail = `document.querySelector('header nav[aria-label="Sections"]')`
const state = `(() => { const r = ${rail}; return r ? { current: r.querySelector('[aria-current]')?.dataset.node ?? null, states: [...r.querySelectorAll('a')].map((a) => a.dataset.state).join(',') } : null })()`
const exposedNavs = `[...document.querySelectorAll('nav')].filter((n) => !n.closest('dialog') && getComputedStyle(n).display !== 'none').map((n) => n.getAttribute('aria-label'))`
const scrollToId = (id) => b.evaluate(`document.getElementById('${id}').scrollIntoView({ behavior: 'instant' }); ${SETTLE}`)
const toggle = `document.querySelector('header button[aria-controls]')`
// The dive's landing spot: Identity's portrait and name lines (v2 spec V18), docked onto at the top of the page from 64rem only.
const DOCK = '[data-dock-target]'

// Identity is in view at load now (V18), so its entrance plays behind the gate: a dive check that measures layout or transforms
// waits for it to be over first (its own layout shift is the identity group's check).
const ENTRANCE_OVER = `(() => { const d = document.querySelector('[data-dossier]'); return d.dataset.phase === 'go' && [...d.querySelectorAll('[data-vis]')].every((s) => s.textContent === s.previousElementSibling.textContent) && d.getAnimations({ subtree: true }).every((a) => a.playState !== 'running' || !Number.isFinite(a.effect.getComputedTiming().endTime)) })()`

// Real mouse input through CDP, so :hover and pointer events are the browser's own.
const BTNS = `[...document.querySelectorAll('[data-cp-acquire="button"]')].filter((el) => !el.closest('dialog') && el.checkVisibility())`
const mouse = (type, x, y, extra = {}) => b.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...extra })
// A press must not navigate, download, or open a dialog: swallow the one click it causes.
const swallowClick = () => b.evaluate(`window.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation() }, { capture: true, once: true })`)
const AWAY = [4, 796]
/**
 * Brings `el` (an expression) to the middle of the screen. In the section stack (spec V13) the browser counts a
 * stuck window as already in view, so scrollIntoView can leave it covered: put its window on top first, then
 * center the element within the window's own scroll room.
 */
const SHOW = (el) => `((t) => {
  const ws = [...document.querySelectorAll('main > [data-window]')], w = ws.find((x) => x.contains(t))
  if (!w || !document.documentElement.dataset.stack) return t.scrollIntoView({ block: 'center', behavior: 'instant' })
  const v = getComputedStyle(document.documentElement).getPropertyValue('--stack-inset').trim()
  const bar = (parseFloat(v) || 0) * (v.endsWith('rem') ? parseFloat(getComputedStyle(document.documentElement).fontSize) : 1)
  let y = ws[0].parentElement.getBoundingClientRect().top + scrollY
  for (const x of ws) { if (x === w) break; y += x.offsetHeight + (parseFloat(getComputedStyle(x).marginBottom) || 0) }
  scrollTo({ top: y - bar, behavior: 'instant' })
  const q = t.getBoundingClientRect(), end = y + w.offsetHeight - innerHeight
  scrollTo({ top: Math.max(y - bar, Math.min(end, scrollY + q.top - (innerHeight + bar - q.height) / 2)), behavior: 'instant' })
})(${el})`
/** Centers button i on screen and returns its box and the points the checks use. */
const btnAt = (i, list = BTNS) => b.evaluate(`(async () => {
  const el = ${list}[${i}]
  ;${SHOW('el')}
  await ${SETTLE}
  const q = el.getBoundingClientRect()
  return { x: q.left + q.width / 2, y: q.top + q.height / 2, edgeX: q.left + 1, rightX: q.right - 1, name: el.textContent.trim().slice(0, 40), plated: /primary|light/.test(el.className) }
})()`)
const btnState = (i, x = 0, y = 0, list = BTNS) => `(() => {
  const el = ${list}[${i}], s = getComputedStyle(el, '::before'), q = el.getBoundingClientRect()
  const plate = el.querySelector(':scope > [data-cp-layer="plate"]'), base = el.querySelector(':scope > [data-cp-layer="base"]')
  const hit = document.elementFromPoint(${x}, ${y})
  const last = (v) => (v.match(/rgba?\\([^)]*\\)/g) ?? []).pop() ?? v
  return {
    opacity: s.opacity, color: s.borderTopColor, style: s.borderTopStyle, mask: s.maskImage,
    rect: [q.left, q.top, q.width, q.height].join(), hit: !!hit && el.contains(hit),
    focused: el.matches(':focus-visible'), outline: getComputedStyle(el).outlineStyle + ' ' + getComputedStyle(el).outlineWidth, outlineColor: getComputedStyle(el).outlineColor,
    plate: plate ? getComputedStyle(plate).transform : null, magX: el.style.getPropertyValue('--cp-mag-x'),
    icon: el.dataset.icon && plate ? getComputedStyle([...plate.querySelectorAll(':scope > svg')].pop()).transform : 'none',
    indicator: !plate ? null : el.matches('[class*=primary], [class*=light]') ? last(getComputedStyle(plate).backgroundImage) : getComputedStyle(base).borderTopColor,
    frame: getComputedStyle(el, '::after').borderTopColor, frameInset: getComputedStyle(el, '::after').top,
  }
})()`
const focusBtn = async (i, list = BTNS) => {
  await b.key('Shift', 16) // a keyboard interaction, so programmatic focus counts as :focus-visible
  return b.evaluate(`(async () => { ${list}[${i}].focus(); await ${SETTLE}; return ${btnState(i, 0, 0, list)} })()`)
}

// Every load here starts with a cleared sessionStorage (open() clears it; gate: true leaves it unseen).
const GATE = `document.querySelector('dialog[aria-labelledby="gate-name"]')`
const untilArrived = `new Promise((r) => { const t = performance.now(); (function poll() { const d = ${GATE}; if ((d && !d.hasAttribute('data-booting')) || performance.now() - t > 4000) r(); else setTimeout(poll, 10) })() })`
const gateButton = (text) => `[...${GATE}.querySelectorAll('button')].find((x) => x.textContent.trim() === '${text}')`
const gateState = `({ open: !!${GATE}?.open, dialog: !!${GATE}, flag: sessionStorage.getItem('portfolio:gate-seen'), data: document.documentElement.dataset.gate ?? null, canvas: !!document.querySelector('canvas'), focus: document.activeElement === document.body ? 'body' : document.activeElement.id || document.activeElement.textContent.trim().slice(0, 40), y: Math.round(scrollY), design: document.documentElement.dataset.design })`

// ---------- Gate refinement: neural insertion and handoff (spec §8.2) ----------
const STAGES = ['eject', 'align', 'insert', 'locked', 'read', 'pulse', 'dissolve', 'handoff', 'landing']
// Records each beat the dialog announces, with geometry at the two beats the spec pins down.
const recordStages = `(() => {
  const d = ${GATE}; window.__stages = []
  new MutationObserver(() => {
    const stage = d.dataset.stage, last = window.__stages.at(-1)
    if (!stage || stage === last?.stage) return
    const e = { stage }
    const port = d.querySelector('[data-gate-socket]'), flight = d.querySelector('[data-gate-shard-flight]'), st = d.querySelector('[data-gate-stage]')
    const scale = st ? new DOMMatrix(getComputedStyle(st).transform === 'none' ? undefined : getComputedStyle(st).transform).a : 1
    if (stage === 'eject' && flight) {
      const f = flight.getBoundingClientRect(), s = d.querySelector('[data-gate-shard]').getBoundingClientRect()
      Object.assign(e, { startOff: +Math.hypot(f.left + f.width / 2 - (s.left + s.width / 2), f.top + f.height / 2 - (s.top + s.height / 2)).toFixed(1) })
    }
    // Is the shard drawn above everything at its center (above the Dive button it leaves)? A hit test follows paint order.
    if ((stage === 'eject' || stage === 'align') && flight) {
      const r = flight.getBoundingClientRect()
      flight.style.pointerEvents = 'auto'
      e.onTop = flight.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
      flight.style.pointerEvents = 'none'
    }
    if (stage === 'align' && flight) {
      Object.assign(e, { kinds: flight.getAnimations().flatMap((a) => a.effect.getKeyframes().map((k) => (k.transform.startsWith('translate3d') && k.transform.includes('matrix3d(') ? '3d' : k.transform.includes('matrix(') ? '2d' : 'none'))) })
    }
    if (stage === 'insert' && flight && port) {
      const f = flight.getBoundingClientRect(), p = port.getBoundingClientRect()
      const sk = [...d.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Skip intro'), r = sk.getBoundingClientRect()
      e.skipOnTop = sk.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
      Object.assign(e, { wide: f.width > f.height, dy: Math.abs(f.top + f.height / 2 - p.top), scale: +scale.toFixed(2), scrolls: getComputedStyle(d).overflowX !== 'hidden' || getComputedStyle(d).overflowY !== 'hidden', shardOn: f.left >= 0 && f.right <= innerWidth && f.top >= 0 && f.bottom <= innerHeight })
    }
    if (stage === 'locked' && flight && port) {
      const f = flight.getBoundingClientRect(), rimX = port.getBoundingClientRect().left
      const flatteners = []
      for (let el = flight.parentElement; el && !el.matches('[data-identity-portrait]'); el = el.parentElement) {
        const cs = getComputedStyle(el)
        if (cs.transformStyle !== 'preserve-3d' || +cs.opacity < 1 || cs.filter !== 'none' || cs.clipPath !== 'none' || cs.overflow !== 'visible') flatteners.push(el.className || el.tagName)
      }
      Object.assign(e, { inPort: port.contains(flight), flatteners, reach: +((f.right - rimX) / f.width).toFixed(2) })
    }
    if (stage === 'pulse') {
      const r = d.querySelector('[data-gate-readout]'), rb = r?.getBoundingClientRect()
      Object.assign(e, { readout: r?.textContent, readoutHidden: r?.getAttribute('aria-hidden'), readoutOn: !!rb && rb.left >= 0 && rb.right <= innerWidth && rb.top >= 0 })
    }
    if (stage === 'dissolve') Object.assign(e, { scale: +scale.toFixed(2) })
    if (stage === 'landing') {
      const a = document.getElementById('gate-name').getBoundingClientRect(), range = document.createRange()
      const nameEl = document.querySelector('${DOCK} [data-identity-part="name"]')
      // Identity's name is an h1 with a screen-reader copy: measure the visible letters, as the dive does.
      range.selectNodeContents(nameEl.querySelector(':scope > [aria-hidden="true"]') ?? nameEl)
      const h = range.getBoundingClientRect()
      Object.assign(e, { nameDx: Math.abs(a.left + a.width / 2 - (h.left + h.width / 2)), nameDy: Math.abs(a.top + a.height / 2 - (h.top + h.height / 2)) })
    }
    window.__stages.push(e)
  }).observe(d, { attributes: true, attributeFilter: ['data-stage'] })
})()`
// Everything the dive may add, listed if any of it is still there.
const leftovers = `(() => {
  const out = []
  if (${GATE}) out.push('dialog')
  if (document.querySelector('canvas')) out.push('canvas')
  if (document.querySelector('[data-reconstruct]')) out.push('copies')
  if (document.querySelector('[data-gate-trace]')) out.push('trace')
  for (const a of ['gate', 'dive', 'stage']) if (a in document.documentElement.dataset) out.push('html data-' + a)
  const parts = [...document.querySelectorAll('main [data-identity-portrait], main h1, ${DOCK} [data-identity-portrait], ${DOCK} [data-identity-part]')]
  for (const el of parts) {
    for (const prop of ['opacity', 'transform', 'clip-path', 'view-transition-name', 'visibility']) if (el.style.getPropertyValue(prop)) out.push(prop + ' on ' + (el.id || el.tagName))
    if (getComputedStyle(el).opacity !== '1') out.push('hidden ' + (el.id || el.tagName))
  }
  return out
})()`
// Identity after a dive: how many docked lines it has (name, role, status), and any inline style the dive left on them or the portrait.
const railCard = `(() => {
  const card = document.querySelector('${DOCK}'), lines = card ? [...card.querySelectorAll('[data-identity-part]')] : []
  if (!lines.length) return null
  const inline = []
  for (const el of [card.querySelector('[data-identity-portrait]'), ...lines]) for (const prop of ['opacity', 'transform', 'clip-path', 'visibility']) if (el.style.getPropertyValue(prop)) inline.push(prop + ' on ' + el.tagName)
  return { lines: lines.length, inline }
})()`

// The gate is gone, the page quiet, and the dive's leftovers cleared (or a 10 s cap, so a stuck page fails its check instead of hanging).
const untilGateGone = `new Promise((r) => { const t = performance.now(); (function poll() { if (!${GATE} || performance.now() - t > 10000) r(); else setTimeout(poll, 30) })() }).then(async () => { await ${SETTLE}; const t = performance.now(); while (${leftovers}.length && performance.now() - t < 1500) await new Promise((r) => setTimeout(r, 30)) })`
const waitGateGone = untilGateGone

// ---------- Groups ----------
// Each group opens its own page (fresh load, viewport, design); `smoke` always runs first.

groups.set('smoke', async () => {
  await open()
  const landmarks = await b.evaluate(`({ headers: [...document.querySelectorAll('header')].filter((h) => !h.closest('article, aside, main, nav, section, dialog')).length, navs: document.querySelectorAll('nav[aria-label="Sections"]').length, h1: document.querySelectorAll('h1').length })`)
  check('reader: one banner, one Sections nav, one h1', landmarks.headers === 1 && landmarks.navs === 1 && landmarks.h1 === 1, JSON.stringify(landmarks))
  let navs = await b.evaluate(exposedNavs)
  const dupes = await b.evaluate(`(() => { const seen = new Map(); for (const el of document.querySelectorAll('[id]')) seen.set(el.id, (seen.get(el.id) ?? 0) + 1); return { dupes: [...seen].filter(([, n]) => n > 1).map(([id]) => id), sections: ['about', 'projects', 'skills', 'resume', 'certifications', 'contact'].map((id) => seen.get(id) ?? 0) } })()`)
  check('page: no duplicate ids; the six section ids each appear once', dupes.dupes.length === 0 && dupes.sections.every((n) => n === 1), JSON.stringify(dupes))
  check('nodes: one nav exposed (desktop)', navs.length === 1 && navs[0] === 'Sections', navs.join(', '))
})

groups.set('nodes', async () => {
  await open()
  // The frame (v2 spec 5.1): one h1, one Sections nav, and no element that scrolls inside the frame
  // (the Skills panel included: since 2026-12-05 it shows whole, spec V19).
  const frame = await b.evaluate(`({
    h1: document.querySelectorAll('h1').length,
    navs: document.querySelectorAll('nav[aria-label="Sections"]').length,
    scrollers: [...document.querySelectorAll('body *')].filter((el) => el.checkVisibility() && ['auto', 'scroll'].includes(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1).map((el) => el.tagName + (el.id ? '#' + el.id : '')),
    docX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  })`)
  check('nodes: one h1, one Sections nav, no element with a scrollbar', frame.h1 === 1 && frame.navs === 1 && frame.scrollers.length === 0 && frame.docX <= 0, JSON.stringify(frame))
  // The accessible name: the text without the decorative (aria-hidden) node code.
  const names = await b.evaluate(`[...${rail}.querySelectorAll('a')].map((a) => { const c = a.cloneNode(true); c.querySelectorAll('[aria-hidden]').forEach((x) => x.remove()); return c.textContent.replace(/\\s+/g, ' ').trim() })`)
  check(
    'nodes: six links with accessible names',
    JSON.stringify(names) ===
      JSON.stringify(['Identity shard (About)', 'Gig archive (Projects)', 'Cyberware loadout (Skills)', 'Personnel shard (Résumé)', 'Verified credentials (Certifications)', 'Secure comms (Contact)']),
    names.join(' | '),
  )
  // On the right edge, centered, fixed: it stays put while the page scrolls, and it is not the old sidebar.
  const place = () => b.evaluate(`(() => { const q = ${rail}.getBoundingClientRect(); q.line = ${rail}.closest('[data-node-line]').getBoundingClientRect(); return { right: Math.round(document.documentElement.getBoundingClientRect().right - q.right), mid: Math.round((l => l.top + l.height / 2)(q.line)), vh: innerHeight, pos: getComputedStyle(${rail}.closest('[data-node-line]')).position, toggle: getComputedStyle(${toggle}).display } })()`)
  const here = await place()
  check('nodes: a fixed line at the right edge, no menu button', here.pos === 'fixed' && here.right >= 0 && here.right <= 24 && Math.abs(here.mid - here.vh / 2) <= 40 && here.toggle === 'none', JSON.stringify(here))
  let s = await b.evaluate(state)
  check('nodes: no current node at the top of the page', s.current === null, JSON.stringify(s))
  await scrollToId('skills')
  s = await b.evaluate(state)
  check('nodes: scroll marks passed/current/upcoming', s.states === 'passed,passed,current,upcoming,upcoming,upcoming', s.states)
  // The accessible name comes from the browser's accessibility tree, not from textContent, so a display:none label shows up here.
  const axName = async (selector) => {
    const r = await b.send('Runtime.evaluate', { expression: 'document.querySelector(' + JSON.stringify(selector) + ')' })
    const ax = await b.send('Accessibility.getPartialAXTree', { objectId: r.result.objectId, fetchRelatives: false })
    return ax.nodes.find((n) => !n.ignored && n.role?.value === 'link')?.name?.value ?? ''
  }
  const currentName = await axName('header nav a[aria-current]')
  check('nodes: the current node has an accessible name that holds its visible label', /cyberware loadout/i.test(currentName) && currentName.includes('Skills'), JSON.stringify(currentName))
  const hoverPoint = await b.evaluate(`(() => { const q = ${rail}.querySelector('[aria-current]').getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 } })()`)
  await mouse('mouseMoved', hoverPoint.x, hoverPoint.y)
  await settle()
  const currentHover = await b.evaluate(`(() => { const l = ${rail}.querySelector('[aria-current] [data-label]'), c = l.querySelector('span:nth-child(2)'); return { w: Math.round(l.getBoundingClientRect().width), cyber: getComputedStyle(c).display, cw: Math.round(c.getBoundingClientRect().width) } })()`)
  await mouse('mouseMoved', ...AWAY)
  check('nodes: the current node shows its label on hover too', currentHover.w > 80 && currentHover.cyber !== 'none' && currentHover.cw > 40, JSON.stringify(currentHover))
  const sync = await b.evaluate(`(() => { const r = document.querySelector('header [data-sync]'), box = r.parentElement.getBoundingClientRect(), q = r.getBoundingClientRect(); return { text: r.textContent, scroll: r.scrollWidth, client: r.clientWidth, boxW: Math.round(box.width), readoutW: Math.round(q.width), inBox: q.left >= box.left - 0.5 && q.right <= box.right + 0.5 } })()`)
  check('nodes: the sync readout fits its box', sync.scroll <= sync.client && sync.inBox, JSON.stringify(sync))
  const fill = await b.evaluate(`(() => { const r = ${rail}.closest('[data-node-line]'), f = r.querySelector('[data-fill]'); return { progress: parseFloat(r.closest('header').style.getPropertyValue('--cp-progress')), fill: Math.round(f.getBoundingClientRect().height), sync: r.querySelector('[data-sync]')?.textContent } })()`)
  check('nodes: the progress fill grows with --cp-progress and the sync readout moves', fill.progress > 0 && fill.progress < 1 && fill.fill > 0 && /^SYNC (?!000)\d{3}%$/.test(fill.sync ?? ''), JSON.stringify(fill))
  await b.evaluate(`window.scrollTo({ top: 2000, behavior: 'instant' }); ${SETTLE}`)
  const moved = await place()
  check('nodes: the line stays in place after scrolling 2000 px', moved.right === here.right && moved.mid === here.mid, JSON.stringify(moved))
  await b.evaluate(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); ${SETTLE}`)
  await b.evaluate(`document.querySelector('footer a[href="#top"]').click(); new Promise((r) => { const t = Date.now(); (function wait() { if (scrollY < 2 || Date.now() - t > 4000) r(); else requestAnimationFrame(wait) })() }).then(() => ${SETTLE})`)
  s = await b.evaluate(state)
  check('nodes: Back to top clears the current node', s.current === null, JSON.stringify(s))
  // Keyboard: from the skip link, Tab walks the six nodes; a focused node shows its label and a cyan ring.
  const focusedNode = `${SETTLE}.then(() => { const a = document.activeElement, l = a.querySelector?.('[data-label]'); return { node: a.dataset?.node, ring: getComputedStyle(a).outlineStyle + ' ' + getComputedStyle(a).outlineColor, focusVisible: a.matches(':focus-visible'), labelOpacity: l ? getComputedStyle(l).opacity : null, labelWidth: l ? Math.round(l.getBoundingClientRect().width) : null } })`
  await b.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' }); document.querySelector('header a[class*=skipLink]').focus()`)
  await b.key('Tab', 9)
  const first = await b.evaluate(focusedNode)
  for (let i = 0; i < 5; i++) await b.key('Tab', 9)
  const last = await b.evaluate(focusedNode)
  check(
    'nodes: Tab walks the six nodes, a cyan ring, the label shows on :focus-visible',
    first.node === 'about' && last.node === 'contact' && [first, last].every((x) => x.focusVisible && x.ring === 'solid rgb(0, 240, 255)' && x.labelOpacity === '1' && x.labelWidth > 80),
    JSON.stringify({ first, last }),
  )
  await b.evaluate(`document.activeElement.blur()`)
  const idle = await b.evaluate(`(() => { const l = ${rail}.querySelector('[data-node="projects"] [data-label]'); return { opacity: getComputedStyle(l).opacity, width: Math.round(l.getBoundingClientRect().width) } })()`)
  check('nodes: an idle node hides its label', idle.opacity === '0' && idle.width < 8, JSON.stringify(idle))
  // Résumé and Email sit under the line, each at least 44 px, named by their visible words.
  const quick = await b.evaluate(`(() => {
    const n = ${rail}.getBoundingClientRect(), box = (a) => { const q = a.getBoundingClientRect(); return { top: Math.round(q.top), w: Math.round(q.width), h: Math.round(q.height) } }
    const r = document.querySelector('header a[data-quick="resume"]'), e = document.querySelector('header a[data-quick="email"]')
    const name = (a) => { const c = a.cloneNode(true); c.querySelectorAll('[aria-hidden]').forEach((x) => x.remove()); return c.textContent.replace(/\\s+/g, ' ').trim() }
    return { navBottom: Math.round(n.bottom), resume: { ...box(r), name: name(r), href: r.getAttribute('href') }, email: { ...box(e), name: name(e), href: e.getAttribute('href') } }
  })()`)
  check(
    'nodes: Résumé and Email sit under the line, each at least 44 px',
    quick.resume.name === 'Résumé' && quick.email.name === 'Email' && quick.email.href.startsWith('mailto:') && [quick.resume, quick.email].every((x) => x.top >= quick.navBottom && x.w >= 44 && x.h >= 44),
    JSON.stringify(quick),
  )
  const hint = await b.evaluate(`(async () => { const a = document.querySelector('header a[data-quick="email"]'); a.focus(); await ${SETTLE}; const t = a.querySelector('[data-label]'); return { focusVisible: a.matches(':focus-visible'), opacity: getComputedStyle(t).opacity } })()`)
  check('nodes: a focused quick action shows its word', hint.opacity === '1', JSON.stringify(hint))
  // Content keeps clear of the line at every width where it shows.
  for (const [width, height] of [[1280, 800], [1024, 768], [900, 700]]) {
    await open({ width, height })
    const g = await b.evaluate(`(() => {
      const left = ${rail}.closest('[data-node-line]').getBoundingClientRect().left
      // Clipped by a scroller or an overflow-hidden ancestor that ends before the line: not on screen there.
      const clipped = (el, edge) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if ((s.overflowX !== 'visible') && p.getBoundingClientRect().right <= edge) return true } return false }
      const over = [...document.querySelectorAll('#main :is(h1, h2, h3, p, li, a, button)')].filter((el) => el.checkVisibility() && !el.closest('[aria-hidden="true"]')).filter((el) => el.getBoundingClientRect().right > left - 4 && !clipped(el, left - 4)).map((el) => el.tagName + ':' + (el.textContent || '').trim().slice(0, 20))
      return { left: Math.round(left), over: over.slice(0, 5), toggle: getComputedStyle(${toggle}).display, docX: document.documentElement.scrollWidth - document.documentElement.clientWidth }
    })()`)
    check(`nodes: content clears the line at ${width}px`, g.over.length === 0 && g.toggle === 'none' && g.docX <= 0, JSON.stringify(g))
  }
  // Section by section the node line, with its "NODE 0x" label, keeps clear of every text, control and image of the section (one shared right gutter).
  for (const [width, height] of [[900, 900], [1280, 800]]) {
    await open({ width, height })
    const over = {}
    for (const id of ['about', 'projects', 'skills', 'resume', 'certifications', 'contact']) {
      await scrollToId(id)
      over[id] = await b.evaluate(`(() => {
        const line = ${rail}.closest('[data-node-line]').getBoundingClientRect(), lab = ${rail}.querySelector('[aria-current] [data-label]')?.getBoundingClientRect()
        const r = { left: Math.min(line.left, lab?.left ?? line.left), top: Math.min(line.top, lab?.top ?? line.top), right: line.right, bottom: Math.max(line.bottom, lab?.bottom ?? line.bottom) }
        const hit = (q) => q.width > 2 && q.height > 2 && q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top
        // The text itself (a line's own box, not a block that stretches wider than its words), or the whole box of a control or image.
        return [...document.querySelectorAll('#${id} *')].filter((el) => el.checkVisibility({ opacityProperty: true }) && el.getBoundingClientRect().width > 2 && el.getBoundingClientRect().height > 2 && !el.closest('[aria-hidden="true"], [data-preview]')).filter((el) => {
          if (el.matches('img, button, a')) return hit(el.getBoundingClientRect())
          const range = document.createRange()
          return [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() && (range.selectNodeContents(n), [...range.getClientRects()].some(hit)))
        }).map((el) => el.tagName + ':' + (el.textContent || '').trim().slice(0, 20) + '@' + Math.round(el.getBoundingClientRect().right) + '/' + Math.round(r.left) + '/' + Math.round(r.top) + '-' + Math.round(r.bottom) + 'y' + Math.round(el.getBoundingClientRect().top) + ' ' + el.className + ' ' + (el.closest('dialog, [data-window], [role=dialog]')?.tagName) + ' ' + getComputedStyle(el).position).slice(0, 4)
      })()`)
    }
    const bad = Object.entries(over).filter(([, v]) => v.length)
    check(`nodes: no section content under the node line and its label at ${width}x${height}`, bad.length === 0, JSON.stringify(Object.fromEntries(bad)))
  }
  // Short but wide screens: the fixed line (about 465 px tall) must not clip or hit the display controls; below the safe height the top bar takes over.
  for (const height of [520, 600, 609, 640]) {
    await open({ width: 1280, height })
    const short = await b.evaluate(`(async () => {
      const bar = getComputedStyle(${toggle}).display !== 'none'
      if (bar) { ${toggle}.click(); await new Promise((r) => setTimeout(r, 100)) }
      const ctl = document.querySelector('header [class*=controls]').getBoundingClientRect()
      const bad = []
      for (const a of document.querySelectorAll('header [data-node-line] a')) {
        if (bar) a.scrollIntoView({ block: 'nearest' })
        const q = a.getBoundingClientRect(), hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)
        const clipped = q.top < -1 || q.bottom > innerHeight + 1
        const overlaps = !bar && q.left < ctl.right && q.right > ctl.left && q.top < ctl.bottom && q.bottom > ctl.top
        if (clipped || overlaps || !hit || !a.contains(hit)) bad.push({ a: a.dataset.node ?? a.dataset.quick, clipped, overlaps, hit: !!hit && a.contains(hit) })
      }
      return { bar, bad, count: document.querySelectorAll('header [data-node-line] a').length }
    })()`)
    check(`nodes: at 1280x${height} every node, Résumé and Email is whole, clear of the controls and clickable`, short.count === 8 && short.bad.length === 0, JSON.stringify(short))
    check(`nodes: 1280x${height} uses ${height <= 608 ? 'the top bar' : 'the line'} (38rem threshold)`, short.bar === (height <= 608), JSON.stringify({ height, bar: short.bar }))
  }
  // Wide touch screens (tablets in landscape, touch laptops) use the same line; no menu is needed.
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await open({ width: 1024, height: 768 })
  const touch = await b.evaluate(`(() => {
    const a = ${rail}.querySelector('a[href="#projects"]'), q = a.getBoundingClientRect()
    return { navs: ${exposedNavs}, toggle: getComputedStyle(${toggle}).display, coarse: matchMedia('(pointer: coarse)').matches, clickable: a.contains(document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2)) }
  })()`)
  check('touch 1024px: the nodes are shown and clickable, no menu button', touch.coarse && touch.toggle === 'none' && touch.navs.length === 1 && touch.navs[0] === 'Sections' && touch.clickable, JSON.stringify(touch))
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  // The footer is a dark panel too: its focus ring stays cyan, and its link is not yellow.
  await open()
  const foot = await b.evaluate(`(() => { const a = document.querySelector('footer a[href="#top"]'); a.focus(); return ${SETTLE}.then(() => ({ visible: a.matches(':focus-visible'), outline: getComputedStyle(a).outlineColor, color: getComputedStyle(a).color })) })()`)
  check('footer: cyan focus ring, link not yellow', foot.visible && foot.outline === 'rgb(0, 240, 255)' && foot.color !== 'rgb(245, 233, 0)', JSON.stringify(foot))
  // ---------- Deep link and design switching ----------
  await open({ hash: '#projects' })
  s = await b.evaluate(state)
  check('deep link marks its node current', s.current === 'projects', JSON.stringify(s))
  await open({ design: 'pixel' })
  await scrollToId('skills')
  await b.evaluate(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to Cyberpunk').click(); ${until(rail + "?.querySelector('[aria-current]')")}.then(() => ${SETTLE})`)
  s = await b.evaluate(state)
  navs = await b.evaluate(exposedNavs)
  const toPixel = await b.evaluate(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to Pixel').click(); ${until("document.documentElement.dataset.design === 'pixel'")}.then(() => ${SETTLE}).then(() => ({ rail: !!${rail}, navs: ${exposedNavs} }))`)
  check(
    'design switch keeps one exposed nav',
    s?.current === 'skills' && navs.length === 1 && navs[0] === 'Sections' && !toPixel.rail && toPixel.navs.length === 1,
    JSON.stringify({ afterCyberpunk: { ...s, navs }, afterPixel: toPixel }),
  )
  // Each design is its own page, so a switch mounts a new one: its reveals must still run,
  // the visitor must stay at the same section, and focus must stay on the design button.
  for (const [from, to] of [['classic', 'Pixel'], ['pixel', 'Cyberpunk']]) {
    await open({ design: from })
    await scrollToId('skills')
    const after = await b.evaluate(`(async () => {
      const button = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to ${to}')
      button.focus(); button.click()
      await ${until("document.documentElement.dataset.design === '" + (to === 'Pixel' ? 'pixel' : 'classic') + "'")}
      await ${SETTLE}
      // useReveal reveals once any part is 40 px into view (its rootMargin), so a sliver at the bottom edge may still wait.
      const inView = (el, edge = 0) => { const q = el.getBoundingClientRect(); return q.width + q.height > 0 && q.bottom > 0 && q.top < innerHeight - edge && q.right > 0 && q.left < innerWidth }
      return {
        design: document.documentElement.dataset.design,
        hidden: [...document.querySelectorAll('[data-reveal]:not([data-revealed])')].filter((el) => inView(el, 40)).map((el) => el.className.split(' ')[0] || el.tagName),
        skillsInView: inView(document.getElementById('skills')),
        cpAttrs: [...document.querySelectorAll('*')].flatMap((el) => [...el.attributes].map((a) => a.name)).filter((n) => n.startsWith('data-cp-')).length,
        focus: document.activeElement === document.body ? 'body' : document.activeElement.textContent.trim().slice(0, 40),
      }
    })()`)
    const back = to === 'Pixel' ? 'Switch to Cyberpunk' : 'Switch to Pixel'
    check(
      `switch to ${to} mid-page: reveals run, section kept, focus kept${to === 'Pixel' ? ', no data-cp-*' : ''}`,
      after.hidden.length === 0 && after.skillsInView && after.focus === back && (to !== 'Pixel' || (after.design === 'pixel' && after.cpAttrs === 0)),
      JSON.stringify(after),
    )
  }
  // ---------- Reduced motion and forced colors ----------
  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open()
  const scrollBehavior = await b.evaluate(`getComputedStyle(document.documentElement).scrollBehavior`)
  check('reduced motion: smooth scrolling is off', scrollBehavior === 'auto', scrollBehavior)
  await b.media([{ name: 'forced-colors', value: 'active' }])
  await open()
  await b.evaluate(`document.querySelector('header a[class*=skipLink]').focus()`)
  await b.key('Tab', 9)
  const forced = await b.evaluate(`${SETTLE}.then(() => { const a = document.activeElement; return { node: a.dataset?.node, outline: getComputedStyle(a).outlineStyle } })`)
  check('forced colors: node focus visible', forced.node === 'about' && forced.outline === 'solid', JSON.stringify(forced))
  await b.media([])
})

groups.set('identity', async () => {
  await open()
  const headings = await b.evaluate(`({ projects: document.getElementById('projects-heading').textContent.replace(/\\s+/g, ' ').trim(), contact: document.getElementById('contact-heading').textContent.replace(/\\s+/g, ' ').trim() })`)
  check('headings: themed with short anchors', headings.projects === 'Gig archive Projects' && headings.contact === 'Secure comms Contact', JSON.stringify(headings))
  const chip = await b.evaluate(`document.querySelector('#projects li [data-cyber-status]').parentElement.textContent.replace(/\\s+/g, ' ').trim()`)
  check('chips: themed + plain', chip === 'Contract closed · Completed', chip)
  await open()
  const identity = await b.evaluate(`(() => {
    const s = document.getElementById('about'), paragraphs = [...s.querySelectorAll('p')].map((p) => p.textContent)
    const chips = [...s.querySelectorAll('ul li')].map((li) => li.textContent)
    return { paragraphs, chips, dd: [...document.querySelectorAll('#main dd')].filter((d) => !d.closest('#certifications')).map((d) => d.textContent) }
  })()`)
  check('identity: the About paragraphs and the focus chips show', profile.about.every((t) => identity.paragraphs.includes(t)) && profile.focus.every((c) => identity.chips.includes(c)), JSON.stringify({ n: identity.paragraphs.length, chips: identity.chips }))
  // V18: no hero. Clive's name in Identity is the page's only h1.
  const h1s = await b.evaluate(`[...document.querySelectorAll('h1')].map((h) => ({ text: h.textContent.replace(/\\s+/g, ' ').trim(), inDossier: !!h.closest('[data-dossier]'), inAbout: !!h.closest('#about'), part: h.dataset.identityPart }))`)
  check('identity: exactly one h1 on the page, and it is the Identity name', h1s.length === 1 && h1s[0].inDossier && h1s[0].inAbout && h1s[0].part === 'name' && h1s[0].text.startsWith(profile.name), JSON.stringify(h1s))
  check('identity: no stat value in main outside Certifications (stats live on the rail card only)', !identity.dd.some((d) => stats.some((x) => d === String(x.value))), JSON.stringify({ dd: identity.dd }))
  await open({ width: 320, height: 700, mobile: true })
  const fit = await b.evaluate(`(() => { const d = document.querySelector('[data-dossier]'); return { dossier: d.scrollWidth - d.clientWidth, page: document.documentElement.scrollWidth - document.documentElement.clientWidth } })()`)
  check('identity: the dossier fits at 320px with no sideways scroll', fit.dossier <= 0 && fit.page <= 0, JSON.stringify(fit))

  // The seven readouts: each is reached by Tab and shows its context line on focus.
  await open()
  await b.evaluate(`(() => { const f = document.querySelector('[data-dossier] figure'); f.scrollIntoView({ block: 'center', behavior: 'instant' }); f.tabIndex = -1; f.focus(); return ${SETTLE} })()`)
  await b.evaluate(`${until("document.querySelector('[data-dossier]').dataset.phase === 'go'")}`)
  const order = []
  for (let i = 0; i < 8; i++) {
    await b.key('Tab', 9)
    await b.evaluate(`new Promise((r) => setTimeout(r, 120)).then(() => ${until("document.getAnimations().every((a) => a.transitionProperty !== 'opacity' || a.playState !== 'running')", 1500)})`)
    order.push(await b.evaluate(`(() => { const a = document.activeElement, items = [...document.querySelectorAll('[data-dossier] [role="listitem"]')], i = items.indexOf(a); return { i, label: a.firstElementChild?.textContent ?? null, shown: i >= 0 ? getComputedStyle(a.lastElementChild).opacity : null, others: items.filter((x) => x !== a).map((x) => getComputedStyle(x.lastElementChild).opacity), name: a.textContent.slice(0, 40) } })()`))
  }
  const seven = order.slice(0, 7)
  check('identity: seven readouts, each reached by Tab in order', seven.every((x, k) => x.i === k), JSON.stringify(seven.map((x) => x.label)))
  check('identity: a focused readout shows its context line and the other six stay hidden', seven.every((x) => x.shown === '1' && x.others.every((o) => o === '0')), JSON.stringify(seven.map((x) => [x.shown, x.others.join('')])))
  // V17: the clock ticks with seconds (no reload) and hides its ticking text from screen readers; focus grows the detail.
  const clockOf = `(() => { const ro = document.querySelectorAll('[data-dossier] [role="listitem"]')[1]; const v = ro.querySelector('[data-clock]'); return { text: v?.textContent ?? '', hidden: v?.getAttribute('aria-hidden'), tabular: v ? getComputedStyle(v).fontVariantNumeric : '', hasSr: !!ro.querySelector('.visually-hidden') } })()`
  const clock1 = await b.evaluate(clockOf)
  await b.evaluate(`new Promise((r) => setTimeout(r, 1100))`)
  const clock2 = await b.evaluate(clockOf)
  check('identity: the local time shows hh:mm:ss, ticks within 1.1 s, is aria-hidden per second and tabular', /^\d\d:\d\d:\d\d [AP]M$/.test(clock1.text) && clock1.text !== clock2.text && clock1.hidden === 'true' && clock1.hasSr && /tabular/.test(clock1.tabular), JSON.stringify({ clock1, clock2 }))
  // Details are a ticker: long text scrolls (translateX only) while hovered or focused, short text holds still, leaving resets.
  const probe = `(async (how) => {
    const items = [...document.querySelectorAll('[data-dossier] [role="listitem"]')]
    const flows = items.map((x) => x.lastElementChild.hasAttribute('data-flow'))
    const it = items[how === 'short' ? 1 : flows.indexOf(true)], c = it.lastElementChild, tr = c.firstElementChild
    const snap = () => items.map((x) => { const q = x.getBoundingClientRect(); return q.top + ',' + q.height }).join()
    const before = snap(), q = it.getBoundingClientRect()
    return { it: items.indexOf(it), flow: c.hasAttribute('data-flow'), x: q.left + q.width / 2, y: q.top + q.height / 2, before }
  })`
  const sample = `(async (idx, before) => {
    const it = document.querySelectorAll('[data-dossier] [role="listitem"]')[idx], c = it.lastElementChild, tr = c.firstElementChild
    const tx = () => { const m = getComputedStyle(tr).transform; return m === 'none' ? 0 : parseFloat(m.slice(m.indexOf('(') + 1).split(',')[4]) }
    await ${until("getComputedStyle(c).opacity === '1'", 2000)}
    await new Promise((r) => setTimeout(r, 1200)); const a = tx()
    await new Promise((r) => setTimeout(r, 500)); const bx = tx()
    const items = [...document.querySelectorAll('[data-dossier] [role="listitem"]')]
    const cs = getComputedStyle(c), rgb = (v) => (v.match(/[\\d.]+/g) || []).slice(0, 3).map(Number)
    const lin = (n) => { n /= 255; return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4) }
    const lum = (v) => { const [r, g, b] = rgb(v); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) }
    let bgEl = c, bg = 'rgba(0, 0, 0, 0)'; while (bgEl && !(bg !== 'rgba(0, 0, 0, 0)' && parseFloat((bg.match(/[\\d.]+/g) || [])[3] ?? 1) >= 0.5)) { bg = getComputedStyle(bgEl).backgroundColor; bgEl = bgEl.parentElement }
    const l1 = lum(cs.color), l2 = lum(bg), ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
    return { a, b: bx, size: parseFloat(cs.fontSize), ratio: Math.round(ratio * 10) / 10, running: tr.getAnimations().length, props: [...new Set(tr.getAnimations().flatMap((n) => n.effect.getKeyframes().flatMap((k) => Object.keys(k).filter((p) => !['offset', 'easing', 'composite', 'computedOffset'].includes(p)))))].join(), shift: before !== items.map((x) => { const q = x.getBoundingClientRect(); return q.top + ',' + q.height }).join() }
  })`
  const longP = await b.evaluate(`${probe}('long')`)
  // At this width every detail overflows, so a short one is made by giving the line room (the observer re-measures).
  await b.evaluate(`(() => { const c = document.querySelectorAll('[data-dossier] [role="listitem"]')[1].lastElementChild; c.style.width = '400px' })()`)
  await b.evaluate(`new Promise((r) => setTimeout(r, 200))`)
  const shortP = await b.evaluate(`${probe}('short')`)
  await b.evaluate(`document.activeElement.blur()`)
  await mouse('mouseMoved', longP.x, longP.y)
  const hovLong = await b.evaluate(`${sample}(${longP.it}, ${JSON.stringify(longP.before)})`)
  await mouse('mouseMoved', ...AWAY)
  await b.evaluate(`new Promise((r) => setTimeout(r, 350))`)
  const leftLong = await b.evaluate(`(() => { const tr = document.querySelectorAll('[data-dossier] [role="listitem"]')[${longP.it}].lastElementChild.firstElementChild; return { tf: getComputedStyle(tr).transform, running: tr.getAnimations().length } })()`)
  await b.evaluate(`document.querySelectorAll('[data-dossier] [role="listitem"]')[${longP.it}].focus({ preventScroll: true })`)
  const focLong = await b.evaluate(`${sample}(${longP.it}, ${JSON.stringify(longP.before)})`)
  await b.evaluate(`document.activeElement.blur()`)
  await b.evaluate(`new Promise((r) => setTimeout(r, 350))`)
  const blurLong = await b.evaluate(`(() => { const tr = document.querySelectorAll('[data-dossier] [role="listitem"]')[${longP.it}].lastElementChild.firstElementChild; return { tf: getComputedStyle(tr).transform, running: tr.getAnimations().length } })()`)
  const rate = (r) => Math.abs(r.b - r.a) / 0.5
  check('identity: hover on a long detail scrolls it (translateX only, about 40 to 60 px/s), 14 px or more, 4.5:1, no layout shift', longP.flow && hovLong.a !== hovLong.b && hovLong.b < hovLong.a && rate(hovLong) >= 30 && rate(hovLong) <= 70 && hovLong.props === 'transform' && hovLong.size >= 14 && hovLong.ratio >= 4.5 && !hovLong.shift, JSON.stringify({ longP: longP.it, hovLong }))
  check('identity: focus scrolls a long detail too', focLong.a !== focLong.b && focLong.size >= 14 && !focLong.shift, JSON.stringify(focLong))
  check('identity: leaving or blurring resets the ticker and stops its animation', leftLong.tf === 'none' && leftLong.running === 0 && blurLong.tf === 'none' && blurLong.running === 0, JSON.stringify({ leftLong, blurLong }))
  await mouse('mouseMoved', shortP.x, shortP.y)
  const hovShort = await b.evaluate(`${sample}(${shortP.it}, ${JSON.stringify(shortP.before)})`)
  await mouse('mouseMoved', ...AWAY)
  await b.evaluate(`document.querySelectorAll('[data-dossier] [role="listitem"]')[1].lastElementChild.style.width = ''`)
  check('identity: a short detail does not move', !shortP.flow && hovShort.a === 0 && hovShort.b === 0 && hovShort.running === 0 && hovShort.size >= 14, JSON.stringify({ shortP: shortP.it, hovShort }))
  const dupHidden = await b.evaluate(`[...document.querySelectorAll('[data-dossier] [role="listitem"]')].every((x) => { const t = x.lastElementChild.firstElementChild; return t.children.length === 2 && t.children[1].getAttribute('aria-hidden') === 'true' && t.children[0].getAttribute('aria-hidden') === null })`)
  check('identity: the loop copy is aria-hidden and the real text appears once', dupHidden === true)
  check('identity: after the seven readouts Tab reaches "Read full profile"', order[7].i === -1 && order[7].name === 'Read full profile', JSON.stringify(order[7]))

  // Read full profile: aria-expanded toggles and the panel is inert while closed.
  const full = () => b.evaluate(`(() => { const btn = document.querySelector('[data-dossier] button[aria-expanded]'), panel = document.getElementById(btn.getAttribute('aria-controls')); return { expanded: btn.getAttribute('aria-expanded'), name: btn.textContent, inert: panel.inert } })()`)
  const toggleFull = () => b.evaluate(`document.querySelector('[data-dossier] button[aria-expanded]').click()`)
  const closed = await full()
  await toggleFull()
  const opened = await full()
  await toggleFull()
  const closedAgain = await full()
  check('identity: Read full profile starts closed with its panel inert', closed.expanded === 'false' && closed.inert === true && closed.name === 'Read full profile', JSON.stringify(closed))
  check('identity: Read full profile opens the panel (aria-expanded true, not inert) and closes it again', opened.expanded === 'true' && opened.inert === false && opened.name === 'Hide full profile' && closedAgain.expanded === 'false' && closedAgain.inert === true, JSON.stringify({ opened, closedAgain }))

  // Arrival: waits until 30% in view, plays once, finishes within 3.4 s; the real text is in the DOM throughout.
  // Identity is window 1 now (V18), in view at load. To test the 30% rule the page is pushed down one viewport for this part (a style added
  // before the app mounts, as a constructed sheet since the CSP blocks inline styles), the way the old hero window kept Identity below the fold.
  const pushDown = await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const s = new CSSStyleSheet(); s.replaceSync('main { padding-top: 100vh; }'); document.adoptedStyleSheets = [s] })()` })
  await open()
  const pre = await b.evaluate(`(() => { const d = document.querySelector('[data-dossier]'), q = d.getBoundingClientRect(); return { phase: d.dataset.phase, textThere: d.textContent.includes(${JSON.stringify(profile.name)}) && ${JSON.stringify(stats.map((x) => String(x.value)))}.every((v) => d.textContent.includes(v)), name: getComputedStyle(d.querySelector('[data-vis="name"]').parentElement).opacity, top: q.top, height: q.height } })()`)
  check('identity: before it is in view the dossier waits (phase pre, pieces hidden) with its real text in the DOM', pre.phase === 'pre' && pre.name === '0' && pre.textThere, JSON.stringify(pre))
  const seeded = await b.evaluate(`(() => { const d = document.querySelector('[data-dossier]'); return { counts: [...d.querySelectorAll('[data-count]')].map((c) => c.textContent).join(), inert: [...d.querySelectorAll('[role="listitem"], button[aria-expanded]')].every((x) => x.inert) } })()`)
  check('identity: while it waits the counts read 0 (no flash of the final number) and the readouts and button are inert', seeded.counts === '0,0,0' && seeded.inert, JSON.stringify(seeded))
  // 15% in view: no start. About half in view: starts.
  await b.evaluate(`window.scrollTo(0, scrollY + ${pre.top} - innerHeight + ${pre.height} * 0.15)`)
  await b.evaluate(`new Promise((r) => setTimeout(r, 400))`)
  const early = await b.evaluate(`document.querySelector('[data-dossier]').dataset.phase`)
  check('identity: at 15% in view the arrival has not started', early === 'pre', early)
  const run = await b.evaluate(`(async () => {
    const d = document.querySelector('[data-dossier]'); let t0 = 0
    new MutationObserver(() => { if (d.dataset.phase === 'go' && !t0) t0 = performance.now() }).observe(d, { attributes: true, attributeFilter: ['data-phase'] })
    const q = d.getBoundingClientRect(); window.scrollBy(0, q.top + q.height * 0.5 - innerHeight)
    await ${until("d.dataset.phase === 'go'")}
    const anims = () => d.getAnimations({ subtree: true }).filter((a) => a.playState === 'running')
    await ${until('anims().length > 0', 500)}
    const started = anims().length
    await ${until('t0 && anims().length === 0 && performance.now() - t0 > 1500', 5000)}
    const finished = performance.now() - t0
    return { phase: d.dataset.phase, started, finished: Math.round(finished), counts: [...d.querySelectorAll('[data-count]')].map((c) => c.textContent), name: d.querySelector('[data-vis="name"]').textContent, bio: [...d.querySelectorAll('[data-vis="bio"]')].map((x) => x.textContent) }
  })()`)
  check('identity: at 30% in view it plays (about 1.6x slower) and finishes within 3.4 s', run.phase === 'go' && run.started > 0 && run.finished >= 2300 && run.finished <= 3400, JSON.stringify(run))
  check('identity: the arrival settles on the real name, bio lines and counts', run.name === profile.name && run.counts.join() === stats.map((x) => x.value).join() && run.bio.length === 3 && run.bio.every((x) => !/[#%&/<>_=+]/.test(x)), JSON.stringify(run))
  const again = await b.evaluate(`(async () => {
    const d = document.querySelector('[data-dossier]')
    window.scrollTo(0, 0); await new Promise((r) => setTimeout(r, 300)); d.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise((r) => setTimeout(r, 400))
    return { phase: d.dataset.phase, running: d.getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length }
  })()`)
  check('identity: it runs once (scrolling away and back plays nothing)', again.phase === 'go' && again.running === 0, JSON.stringify(again))

  // A short screen can never show 30% of the dossier: it starts once the section fills about 90% of the viewport.
  await open({ width: 568, height: 320, mobile: true })
  const shortPre = await b.evaluate(`document.querySelector('[data-dossier]').dataset.phase`)
  const shortGo = await b.evaluate(`(async () => { const d = document.querySelector('[data-dossier]'); d.scrollIntoView({ block: 'start', behavior: 'instant' }); await ${until("d.dataset.phase === 'go'", 2000)}; await ${SETTLE}; const n = d.querySelector('[data-vis="name"]').parentElement; return { phase: d.dataset.phase, name: getComputedStyle(n).opacity, ratio: Math.round(innerHeight * 100 / d.getBoundingClientRect().height) } })()`)
  check('identity: at 568x320 the dossier is blank until scrolled to, then plays and shows', shortPre === 'pre' && shortGo.phase === 'go' && shortGo.name === '1', JSON.stringify({ shortPre, shortGo }))

  await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: pushDown.identifier })
  // Identity in view at load (no push): the arrival has started by the time the page is quiet.
  await open()
  const atLoad = await b.evaluate(`document.querySelector('[data-dossier]').dataset.phase`)
  check('identity: at the top of the page (in view at load) the arrival starts at once', atLoad === 'go', atLoad)

  // Reduced motion: the final state at once.
  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open()
  const still = await b.evaluate(`(() => { const d = document.querySelector('[data-dossier]'); return { phase: d.dataset.phase ?? null, hidden: [...d.querySelectorAll('[data-seq]')].filter((x) => getComputedStyle(x).opacity !== '1').length, anims: d.getAnimations({ subtree: true }).length, counts: [...d.querySelectorAll('[data-count]')].map((c) => c.textContent).join(), clip: getComputedStyle(d.querySelector('img')).clipPath } })()`)
  check('identity: reduced motion shows the final state at once (no phase, nothing hidden, no animation)', still.phase === null && still.hidden === 0 && still.anims === 0 && still.counts === stats.map((x) => x.value).join() && still.clip === 'none', JSON.stringify(still))
  const detRm = await b.evaluate(`(() => [...document.querySelectorAll('[data-dossier] [role="listitem"]')].map((it) => { const c = it.lastElementChild, tr = c.firstElementChild, cs = getComputedStyle(c), t = getComputedStyle(tr), d = getComputedStyle(tr.lastElementChild); return { size: parseFloat(cs.fontSize), op: cs.opacity, ws: t.whiteSpace, anims: tr.getAnimations({ subtree: true }).length, tf: t.transform, dup: d.display, fits: c.scrollWidth <= c.clientWidth + 1, mask: cs.maskImage || cs.webkitMaskImage || 'none' } }))()`)
  check('identity: reduced motion: every detail wraps at 14 px or more, fully readable, with no animation and no mask', detRm.every((x) => x.size >= 14 && x.op === '1' && x.ws === 'normal' && x.anims === 0 && x.tf === 'none' && x.dup === 'none' && x.fits && x.mask === 'none'), JSON.stringify(detRm[0]))
  await b.media([])

  // The portrait keeps natural color: no filter or overlay tints it red, and its pixels are not red-dominant.
  await open()
  const hue = await b.evaluate(`(async () => {
    const img = document.querySelector('[data-dossier] img'), fig = img.parentElement
    await img.decode()
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight
    const x = c.getContext('2d'); x.drawImage(img, 0, 0)
    const px = x.getImageData(0, 0, c.width, c.height).data
    let r = 0, g = 0, bl = 0, n = 0
    for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { r += px[i]; g += px[i + 1]; bl += px[i + 2]; n++ }
    r /= n; g /= n; bl /= n
    const layers = ['::before', '::after'].map((p) => getComputedStyle(fig, p).backgroundImage + getComputedStyle(fig, p).boxShadow).join(' ')
    return { mean: [r, g, bl].map(Math.round), filter: getComputedStyle(img).filter, redLayer: /255,\\s*48,\\s*79/.test(layers), n }
  })()`)
  const [mr, mg, mb] = hue.mean
  check('identity: the portrait has no red duotone (no tinting filter or red overlay; mean color not red-dominant)', hue.n > 1000 && !/url|sepia|hue-rotate/.test(hue.filter) && !hue.redLayer && mr < 1.35 * Math.max(mg, mb), JSON.stringify(hue))
})

groups.set('topbar', async () => {
  await open({ width: 390, height: 844, mobile: true })
  navs = await b.evaluate(exposedNavs)
  check('topbar: one nav exposed (phone)', navs.length === 1 && navs[0] === 'Sections', navs.join(', '))
  await scrollToId('skills')
  const phone = await b.evaluate(`(async () => {
    const btn = document.querySelector('header button[aria-expanded]')
    btn.click(); await ${until("btn.getAttribute('aria-expanded') === 'true'")}; await ${SETTLE}
    const opened = btn.getAttribute('aria-expanded')
    const row = [...document.querySelectorAll('header nav a')].find((a) => a.getAttribute('href') === '#certifications')
    row.click(); await ${until("Math.abs(document.getElementById('certifications').getBoundingClientRect().top - document.querySelector('header').getBoundingClientRect().height) < 80")}; await ${STILL}
    const top = document.getElementById('certifications').getBoundingClientRect().top
    const strip = document.querySelector('header').getBoundingClientRect()
    return { opened, closed: btn.getAttribute('aria-expanded'), top: Math.round(top), stripTop: Math.round(strip.top), stripHeight: Math.round(strip.height) }
  })()`)
  check(
    'phone menu row closes and lands below the strip',
    phone.opened === 'true' && phone.closed === 'false' && phone.stripTop === 0 && phone.top >= phone.stripHeight - 1 && phone.top <= phone.stripHeight + 40,
    JSON.stringify(phone),
  )
  // Sticky, not fixed: the bar stays in view, so nothing above it may clip or scroll.
  const guard = await b.evaluate(`(() => { const h = document.querySelector('header'), bad = []; if (getComputedStyle(h).position !== 'sticky') bad.push('header is ' + getComputedStyle(h).position); for (let el = h.parentElement; el; el = el.parentElement) { const s = getComputedStyle(el); for (const o of [s.overflowX, s.overflowY]) if (o !== 'visible' && o !== 'clip') bad.push(el.tagName + (el.id ? '#' + el.id : '') + ' ' + o) } return bad })()`)
  check('topbar: the bar is sticky and every ancestor has overflow visible or clip', guard.length === 0, guard.join(', ') || 'sticky, all visible or clip')
  // The current row's "NODE 03" code must stay readable (WCAG AA 4.5:1) over its tinted row.
  const codeContrast = await b.evaluate(`(() => {
    document.querySelector('header button[aria-expanded]').click()
    const row = document.querySelector('header nav a[aria-current]')
    if (!row) return { error: 'no current row' }
    const rgba = (c) => c.match(/[\\d.]+/g).map(Number)
    const over = (top, under) => { const a = top[3] ?? 1; return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)) }
    const panel = rgba(getComputedStyle(row.closest('[id]')).backgroundColor)
    const bg = over(rgba(getComputedStyle(row).backgroundColor), panel)
    const fg = rgba(getComputedStyle(row.querySelector('span')).color)
    const lum = (c) => { const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
    const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x)
    return { ratio: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100 }
  })()`)
  check('phone menu: current row node code meets 4.5:1', codeContrast.ratio >= 4.5, JSON.stringify(codeContrast))
  for (const open320 of [false, true]) {
    await open({ width: 320, height: 640, mobile: true })
    if (open320) await b.evaluate(`document.querySelector('header button[aria-expanded]').click(); ${until("document.querySelector('header button[aria-expanded]').getAttribute('aria-expanded') === 'true'")}.then(() => ${SETTLE})`)
    const over = await b.evaluate(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)
    check(`cyber 320px: no horizontal overflow (menu ${open320 ? 'open' : 'closed'})`, over <= 0, `${over}px`)
  }

  // The top bar (v2 spec 5.1): the Nodes menu by keyboard, deep links clear the strip, no sideways scroll at 400% zoom.
  await open({ width: 390, height: 844, mobile: true })
  const menuState = `(() => { const btn = ${toggle}; return { name: btn.textContent.trim(), expanded: btn.getAttribute('aria-expanded'), shown: document.getElementById(btn.getAttribute('aria-controls')).checkVisibility(), focus: document.activeElement === btn, inMenu: document.getElementById(btn.getAttribute('aria-controls')).contains(document.activeElement), sticky: getComputedStyle(document.querySelector('header')).position } })()`
  await b.evaluate(`${toggle}.focus()`)
  const menuBefore = await b.evaluate(menuState)
  await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' })
  await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await b.waitFor(`(${menuState}).expanded === 'true' && (${menuState}).shown`)
  const menuOpened = await b.evaluate(menuState)
  await b.key('Tab', 9)
  const menuTab = await b.evaluate(menuState)
  await b.key('Escape', 27)
  await b.waitFor(`(${menuState}).expanded === 'false' && !(${menuState}).shown`)
  const menuClosed = await b.evaluate(menuState)
  check(
    'topbar: the Nodes menu opens by keyboard, Esc closes it and returns focus',
    menuBefore.name === 'Nodes' && menuBefore.sticky === 'sticky' && menuBefore.expanded === 'false' && !menuBefore.shown &&
      menuOpened.expanded === 'true' && menuOpened.shown && menuTab.inMenu &&
      menuClosed.expanded === 'false' && !menuClosed.shown && menuClosed.focus,
    JSON.stringify({ menuBefore, menuOpened, menuTab: menuTab.inMenu, menuClosed }),
  )

  // The open menu: a scrim behind it, a clear open state, and it closes when focus or a pointer leaves it.
  // The sync readout stays readable in the rail and in the menu (at least 11 px text, a 3 px bar).
  const syncSize = `(() => { const r = document.querySelector('header [data-sync]'); return { font: parseFloat(getComputedStyle(r).fontSize), bar: Math.round(r.nextElementSibling.getBoundingClientRect().height * 10) / 10 } })()`
  await open()
  const railSync = await b.evaluate(syncSize)
  check('nodes: the sync readout is readable (11 px text, 3 px bar)', railSync.font >= 11 && railSync.bar >= 3, JSON.stringify(railSync))
  await open({ width: 390, height: 844, mobile: true })
  const scrimState = `(() => { const s = document.querySelector('header [data-scrim]'); return { scrim: !!s && s.checkVisibility(), expanded: ${toggle}.getAttribute('aria-expanded') } })()`
  await b.evaluate(`${toggle}.click(); ${until(toggle + ".getAttribute('aria-expanded') === 'true'")}.then(() => ${SETTLE})`)
  const openMenu = { ...(await b.evaluate(scrimState)), name: await b.evaluate(`${toggle}.textContent.trim()`), sync: await b.evaluate(syncSize) }
  check(
    'topbar: the open menu has a scrim, an open-state label, and a readable sync readout',
    openMenu.scrim && openMenu.expanded === 'true' && openMenu.name === 'Close' && openMenu.sync.font >= 11 && openMenu.sync.bar >= 3,
    JSON.stringify(openMenu),
  )
  await b.evaluate(`[...document.querySelectorAll('header button')].find((x) => x.textContent.trim() === 'Switch to Pixel').focus()`)
  await b.key('Tab', 9)
  await b.waitFor(`(${scrimState}).expanded === 'false' && !(${scrimState}).scrim`)
  const tabbedOut = await b.evaluate(scrimState)
  await b.evaluate(`${toggle}.click(); ${until(toggle + ".getAttribute('aria-expanded') === 'true'")}.then(() => ${SETTLE})`)
  const menuReopened = await b.evaluate(scrimState)
  await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: 195, y: 835, button: 'left', clickCount: 1 })
  await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 195, y: 835, button: 'left', clickCount: 1 })
  await b.waitFor(`(${scrimState}).expanded === 'false' && !(${scrimState}).scrim`)
  const clickedOut = await b.evaluate(scrimState)
  check(
    'topbar: Tab past the last control and an outside click both close the menu',
    tabbedOut.expanded === 'false' && !tabbedOut.scrim && menuReopened.expanded === 'true' && clickedOut.expanded === 'false' && !clickedOut.scrim,
    JSON.stringify({ tabbedOut, menuReopened, clickedOut }),
  )
  // A short phone in landscape: the panel scrolls inside itself, and the last node is reachable by keyboard.
  await open({ width: 390, height: 360, mobile: true })
  await b.evaluate(`${toggle}.click(); ${until(toggle + ".getAttribute('aria-expanded') === 'true'")}.then(() => ${SETTLE})`)
  await b.evaluate(`${rail}.querySelector('a[href="#certifications"]').focus()`)
  await b.key('Tab', 9)
  await b.waitFor(`(() => { const a = document.activeElement, p = document.getElementById(${toggle}.getAttribute('aria-controls')); if (a.dataset?.node !== 'contact') return false; const q = a.getBoundingClientRect(), r = p.getBoundingClientRect(); return q.top >= r.top && q.bottom <= r.bottom })()`)
  const shortMenu = await b.evaluate(`(() => {
    const a = document.activeElement, p = document.getElementById(${toggle}.getAttribute('aria-controls')), q = a.getBoundingClientRect(), r = p.getBoundingClientRect()
    return { node: a.dataset?.node, scrolls: p.scrollHeight > p.clientHeight && getComputedStyle(p).overflowY === 'auto', inside: q.top >= r.top && q.bottom <= r.bottom && q.top >= 0 && q.bottom <= innerHeight }
  })()`)
  check('topbar: at 390x360 the panel scrolls and the last node is reachable by keyboard', shortMenu.node === 'contact' && shortMenu.scrolls && shortMenu.inside, JSON.stringify(shortMenu))
  await open({ width: 390, height: 844, mobile: true, hash: '#projects' })
  await settle() // a section still revealing sits a few px low; measure once its animations end
  const deepStrip = await b.evaluate(`(() => { const h = document.getElementById('projects-heading').getBoundingClientRect(), q = document.querySelector('header').getBoundingClientRect(); return { sectionTop: Math.round(document.getElementById('projects').getBoundingClientRect().top), headingTop: Math.round(h.top), stripTop: Math.round(q.top), stripBottom: Math.round(q.bottom) } })()`)
  // The section lands one small margin below the strip (72 px, or about 102 px on some loads), so its heading is never under it.
  check('topbar: the #projects deep link puts its heading below the strip', deepStrip.stripTop === 0 && deepStrip.headingTop >= deepStrip.stripBottom && deepStrip.sectionTop >= deepStrip.stripBottom - 1 && deepStrip.sectionTop <= deepStrip.stripBottom + 80, JSON.stringify(deepStrip))
  await open({ width: 390, height: 460, mobile: true })
  const shortStrip = await b.evaluate(`getComputedStyle(document.querySelector('header')).position`)
  check('topbar: static below 30rem tall (WCAG 1.4.10)', shortStrip === 'static', shortStrip)
  for (const [width, height] of [[390, 844], [320, 200]]) {
    await open({ width, height })
    const over = await b.evaluate(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)
    check(`no horizontal overflow at ${width}x${height}${height === 200 ? ' (1280x800 at 400% zoom)' : ''}`, over <= 0, `${over}px`)
  }
  // Under (max-height: 30rem) and at 400% zoom the node line gives way to the top bar (WCAG 1.4.10).
  for (const [width, height, label] of [[1280, 400, '1280x400 (short)'], [320, 200, '320x200 (1280x800 at 400% zoom)']]) {
    await open({ width, height })
    const bar = await b.evaluate(`(() => ({ toggle: getComputedStyle(${toggle}).display, line: getComputedStyle(document.querySelector('[data-node-line]')).position, pos: getComputedStyle(document.querySelector('header')).position, name: ${toggle}.textContent.trim(), navs: ${exposedNavs} }))()`)
    check(`topbar: ${label} uses the top bar, not the line`, bar.toggle !== 'none' && bar.line !== 'fixed' && bar.name === 'Nodes' && bar.pos === 'static' && bar.navs.length <= 1, JSON.stringify(bar))
  }
})

groups.set('pixel-guards', async () => {
  await open({ design: 'pixel' })
  const pixelMarkup = await b.evaluate(`['[data-sync-rail]', '[data-kicker]', '[data-cyber-status]'].filter((q) => document.querySelector(q))`)
  check('pixel: no Cyberpunk markup', pixelMarkup.length === 0, pixelMarkup.join(', ') || 'none')
  const pixelHooks = await b.evaluate(`document.querySelectorAll('[data-cp-acquire], [data-cp-layer], [data-cp-pulse]').length`)
  check('pixel: no interaction hooks or layer spans', pixelHooks === 0, `${pixelHooks} found`)
  await b.evaluate(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); ${SETTLE}`)
  const before = await b.evaluate(`document.querySelector('header nav [aria-current]')?.getAttribute('href') ?? null`)
  await b.evaluate(`document.querySelector('footer a[href="#top"]').click(); new Promise((r) => { const t = Date.now(); (function wait() { if (scrollY < 2 || Date.now() - t > 4000) r(); else requestAnimationFrame(wait) })() }).then(() => ${SETTLE})`)
  const after = await b.evaluate(`document.querySelector('header nav [aria-current]')?.getAttribute('href') ?? null`)
  check('pixel: aria-current unchanged after Back to top (existing behavior, D11)', before !== null && after !== null, JSON.stringify({ before, after }))
  // A first load at /#projects lands on that section in Pixel too (the page renders after the browser's own fragment scroll).
  await open({ design: 'pixel', hash: '#projects' })
  const pixelDeep = await b.evaluate(`({ design: document.documentElement.dataset.design, top: Math.round(document.getElementById('projects-heading').getBoundingClientRect().top), vh: innerHeight })`)
  check('pixel: a fresh load at /#projects puts the Projects heading near the top', pixelDeep.design === 'pixel' && pixelDeep.top >= 0 && pixelDeep.top < pixelDeep.vh / 2, JSON.stringify(pixelDeep))
})

groups.set('buttons', async () => {
  await open()
  const btnCount = await b.evaluate(`${BTNS}.length`)
  // light and ghost were only used by the old comms console; the terminal has its own buttons (checked in the comms group).
  const variants = await b.evaluate(`[...new Set(${BTNS}.map((el) => el.className.match(/(primary|secondary|light|ghost)/)?.[1]))]`)
  // The hero's two actions are gone (V18): the page keeps the résumé and Credly links, one of each variant.
  check('buttons: every ButtonLink variant in use carries the acquire hook', btnCount >= 2 && ['primary', 'secondary'].every((v) => variants.includes(v)), JSON.stringify({ btnCount, variants }))
  const parity = []
  const moved = []
  for (let i = 0; i < btnCount; i++) {
    const p = await btnAt(i)
    // Focus parity (I3): pointing and keyboard focus show the same yellow brackets; focus adds the ring.
    await mouse('mouseMoved', p.x, p.y)
    await settle()
    const hover = await b.evaluate(btnState(i))
    await mouse('mouseMoved', ...AWAY)
    await settle()
    const focus = await focusBtn(i)
    await b.evaluate(`document.activeElement.blur()`)
    // The trailing icon holds still on hover; it only nudges on press.
    if (!(hover.icon === 'none' && hover.opacity === '1' && focus.opacity === hover.opacity && focus.color === hover.color && hover.color === 'rgb(245, 233, 0)' && focus.focused && focus.outline.startsWith('solid') && focus.outline !== 'solid 0px'))
      parity.push({ name: p.name, hover, focus })
    // No hit-target movement (I4, I6): the box stays put at rest, pointed 1 px inside its edge, and pressed.
    const rest = await b.evaluate(btnState(i, p.edgeX, p.y))
    await mouse('mouseMoved', p.edgeX, p.y)
    await settle()
    const pointed = await b.evaluate(btnState(i, p.edgeX, p.y))
    await swallowClick()
    await mouse('mousePressed', p.edgeX, p.y)
    // Timed on purpose: the pressed state is sampled 120 ms into a held press.
    await sleep(120)
    const pressed = await b.evaluate(btnState(i, p.edgeX, p.y))
    await mouse('mouseReleased', p.edgeX, p.y)
    await mouse('mouseMoved', ...AWAY)
    await settle()
    if (!(rest.rect === pointed.rect && pointed.rect === pressed.rect && pointed.hit && pressed.hit)) moved.push({ name: p.name, rest, pointed, pressed })
  }
  check('buttons: brackets on hover equal brackets on focus, focus adds a solid ring, the icon holds still', btnCount > 0 && parity.length === 0, JSON.stringify(parity).slice(0, 600) || 'all match')
  check('buttons: the hit target never moves (rest, pointed at the edge, pressed)', btnCount > 0 && moved.length === 0, JSON.stringify(moved.map((m) => ({ name: m.name, rest: m.rest.rect, pointed: m.pointed.rect, pressed: m.pressed.rect, hit: [m.pointed.hit, m.pressed.hit] }))) || 'all still')

  // Magnetic pull (I4): a fine pointer leans the plate (at most 3 px); the anchor box stays.
  const primary = await b.evaluate(`${BTNS}.findIndex((el) => /primary/.test(el.className))`)
  let p = await btnAt(primary)
  const magRest = await b.evaluate(btnState(primary))
  for (let k = 0; k <= 4; k++) await mouse('mouseMoved', p.x + ((p.rightX - p.x) * k) / 4, p.y)
  // Timed on purpose: the plate eases toward the pull in script frames, which are not animations a wait can see.
  await sleep(300)
  let mag = await b.evaluate(btnState(primary))
  // The x translation of a computed `matrix(a, b, c, d, tx, ty)`.
  const lean = (t) => (t && t.startsWith('matrix(') ? Number(t.slice(7, -1).split(',')[4]) : 0)
  check('magnet: a fine pointer leans the plate up to 3 px; the box stays', mag.magX !== '' && lean(mag.plate) > 0 && lean(mag.plate) <= 3 && mag.rect === magRest.rect, JSON.stringify({ magX: mag.magX, plate: mag.plate, rest: magRest.rect, now: mag.rect }))
  await mouse('mouseMoved', ...AWAY)
  // Timed on purpose: as above, the plate eases back in script frames.
  await sleep(300)
  mag = await b.evaluate(btnState(primary))
  check('magnet: leaving resets the plate', mag.magX === '', JSON.stringify({ magX: mag.magX, plate: mag.plate }))

  // Focus vs. active (I3): pressing changes the indicator color, and it never matches the focus ring.
  const activeVsFocus = []
  for (const kind of ['primary', 'secondary']) {
    const i = await b.evaluate(`${BTNS}.findIndex((el) => el.className.includes('${kind}'))`)
    p = await btnAt(i)
    const focus = await focusBtn(i)
    await swallowClick()
    await mouse('mousePressed', p.x, p.y)
    // Timed on purpose: the pressed state is sampled 120 ms into a held press.
    await sleep(120)
    const pressed = await b.evaluate(btnState(i))
    await mouse('mouseReleased', p.x, p.y)
    await mouse('mouseMoved', ...AWAY)
    await b.evaluate(`document.activeElement.blur()`)
    await settle()
    activeVsFocus.push({ kind, focusRing: focus.outlineColor, focusIndicator: focus.indicator, pressedIndicator: pressed.indicator })
  }
  check('buttons: active and focus colors differ', activeVsFocus.every((x) => x.pressedIndicator !== x.focusIndicator && x.pressedIndicator !== x.focusRing), JSON.stringify(activeVsFocus))

  // One pulse per press: data-cp-pulse appears on press and is gone within 400 ms.
  p = await btnAt(primary)
  await b.evaluate(`(() => { const el = ${BTNS}[${primary}]; window.__pulse = []; new MutationObserver(() => window.__pulse.push({ on: el.hasAttribute('data-cp-pulse'), t: performance.now() })).observe(el, { attributes: true, attributeFilter: ['data-cp-pulse'] }); window.__press = 0 })()`)
  await swallowClick()
  await b.evaluate(`window.__press = performance.now()`)
  await mouse('mousePressed', p.x, p.y)
  // Timed on purpose: the pulse must be on 60 ms into the press...
  await sleep(60)
  const pulseDuring = await b.evaluate(`${BTNS}[${primary}].hasAttribute('data-cp-pulse')`)
  await mouse('mouseReleased', p.x, p.y)
  // ...and gone 400 ms after the press is released.
  await sleep(400)
  const pulse = await b.evaluate(`({ log: window.__pulse.map((x) => ({ on: x.on, ms: Math.round(x.t - window.__press) })), now: ${BTNS}[${primary}].hasAttribute('data-cp-pulse') })`)
  check('buttons: one pulse on press, gone after 400 ms', pulseDuring && !pulse.now && pulse.log.filter((x) => x.on).length === 1 && pulse.log.some((x) => !x.on && x.ms <= 400), JSON.stringify({ pulseDuring, ...pulse }))
  await mouse('mouseMoved', ...AWAY)

  // Hybrid devices (fine primary pointer plus a touchscreen): with fine-pointer media still
  // matching, only the pointerType guard keeps a finger from pulling the plate. Synthetic
  // pointermoves near the right edge: a mouse one must set --cp-mag-x (positive control),
  // a touch one must leave it unset.
  p = await btnAt(primary)
  const pullBy = (pointerType) => b.evaluate(`(async () => {
    const el = ${BTNS}[${primary}]
    el.style.removeProperty('--cp-mag-x')
    el.dispatchEvent(new PointerEvent('pointermove', { pointerType: '${pointerType}', clientX: ${p.rightX}, clientY: ${p.y}, bubbles: true }))
    // Timed on purpose: a negative check for the touch pointer, so it waits long enough for a pull to show.
    await new Promise((r) => setTimeout(r, 120))
    const magX = el.style.getPropertyValue('--cp-mag-x')
    el.dispatchEvent(new PointerEvent('pointerleave', { pointerType: '${pointerType}' }))
    return { magX, fine: matchMedia('(pointer: fine)').matches }
  })()`)
  const mousePull = await pullBy('mouse')
  const touchPull = await pullBy('touch')
  check('magnet: a mouse pointermove pulls the plate (control)', mousePull.fine && mousePull.magX !== '', JSON.stringify(mousePull))
  check('magnet: a touch pointermove on a fine-pointer device never pulls', touchPull.fine && touchPull.magX === '', JSON.stringify(touchPull))

  // Touch screens (coarse pointer): no magnet, whatever the finger does.
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  await b.send('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' })
  await open()
  p = await btnAt(primary)
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] })
  for (let k = 1; k <= 4; k++) await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: p.x + ((p.rightX - p.x) * k) / 4, y: p.y }] })
  // Timed on purpose: a negative check, so it waits long enough for a pull to show if one were wrongly applied.
  await sleep(300)
  const touchMag = await b.evaluate(btnState(primary))
  await b.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  await b.send('Emulation.setEmitTouchEventsForMouse', { enabled: false })
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  check('touch: the plate never leans', touchMag.plate === 'none' && touchMag.magX === '', JSON.stringify({ plate: touchMag.plate, magX: touchMag.magX }))

  // Reduced motion: no magnet for a real mouse either.
  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open()
  p = await btnAt(primary)
  for (let k = 0; k <= 4; k++) await mouse('mouseMoved', p.x + ((p.rightX - p.x) * k) / 4, p.y)
  // Timed on purpose: a negative check, as above.
  await sleep(300)
  const reducedMag = await b.evaluate(btnState(primary))
  await mouse('mouseMoved', ...AWAY)
  check('reduced motion: the plate never leans', reducedMag.plate === 'none' && reducedMag.magX === '', JSON.stringify({ plate: reducedMag.plate, magX: reducedMag.magX }))

  // Forced colors: brackets become solid, unmasked system-color borders; the pulse layer is dropped.
  await b.media([{ name: 'forced-colors', value: 'active' }])
  await open()
  await btnAt(primary)
  const forcedBtn = await focusBtn(primary)
  const forcedCircuit = await b.evaluate(`getComputedStyle(${BTNS}[${primary}].querySelector('[data-cp-layer="circuit"]')).display`)
  await b.evaluate(`document.activeElement.blur()`)
  check('forced colors: button brackets are solid borders, no pulse layer', forcedBtn.style === 'solid' && forcedBtn.mask === 'none' && forcedBtn.opacity === '1' && forcedBtn.outline.startsWith('solid') && forcedCircuit === 'none', JSON.stringify({ ...forcedBtn, forcedCircuit }))
  await b.media([])
})

groups.set('controls', async () => {
  const CTRLS = `[...document.querySelectorAll('[data-cp-acquire="control"]')].filter((el) => !el.closest('dialog') && el.checkVisibility({ visibilityProperty: true }))`
  await open()
  const ctrlCount = await b.evaluate(`${CTRLS}.length`)
  const ctrlLayers = await b.evaluate(`${CTRLS}.reduce((n, el) => n + el.querySelectorAll('[data-cp-layer]').length, 0)`)
  check('controls: the design switch carries the control hook, with no layers', ctrlCount >= 1 && ctrlLayers === 0, JSON.stringify({ ctrlCount, ctrlLayers }))
  const ctrlParity = []
  const ctrlMoved = []
  for (let i = 0; i < ctrlCount; i++) {
    const p = await btnAt(i, CTRLS)
    await mouse('mouseMoved', p.x, p.y)
    await settle()
    const hover = await b.evaluate(btnState(i, 0, 0, CTRLS))
    await mouse('mouseMoved', ...AWAY)
    await settle()
    const rest = await b.evaluate(btnState(i, 0, 0, CTRLS))
    const focus = await focusBtn(i, CTRLS)
    await b.evaluate(`document.activeElement.blur()`)
    // Focus parity (I3): the same yellow brackets and yellow frame either way; focus adds the ring.
    if (!(hover.opacity === '1' && focus.opacity === hover.opacity && focus.color === hover.color && hover.color === 'rgb(245, 233, 0)' && hover.frame === 'rgb(245, 233, 0)' && focus.frame === hover.frame && rest.frame !== hover.frame && focus.focused && focus.outline.startsWith('solid') && focus.outline !== 'solid 0px'))
      ctrlParity.push({ name: p.name, rest, hover, focus })
    // No movement: the box stays put at rest, pointed 1 px inside its edge, and pressed; the frame insets on press.
    // Raw viewport boxes (spec 6): the Verify pills' cards must not lift either (I6).
    const at = await b.evaluate(btnState(i, p.edgeX, p.y, CTRLS))
    await mouse('mouseMoved', p.edgeX, p.y)
    await settle()
    const pointed = await b.evaluate(btnState(i, p.edgeX, p.y, CTRLS))
    await swallowClick()
    await mouse('mousePressed', p.edgeX, p.y)
    // Timed on purpose: the pressed state is sampled 120 ms into a held press.
    await sleep(120)
    const pressed = await b.evaluate(btnState(i, p.edgeX, p.y, CTRLS))
    await mouse('mouseReleased', p.edgeX, p.y)
    await mouse('mouseMoved', ...AWAY)
    await settle()
    if (!(at.rect === pointed.rect && pointed.rect === pressed.rect && pointed.hit && pressed.hit && pressed.magX === '' && pointed.frameInset === '0px' && pressed.frameInset === '2px' && pressed.frame !== focus.outlineColor))
      ctrlMoved.push({ name: p.name, rest: at.rect, pointed: [pointed.rect, pointed.frameInset, pointed.magX], pressed: [pressed.rect, pressed.frameInset, pressed.frame], hit: [pointed.hit, pressed.hit] })
  }
  check('controls: brackets and yellow frame on hover equal those on focus, focus adds a solid ring', ctrlCount > 0 && ctrlParity.length === 0, JSON.stringify(ctrlParity).slice(0, 800) || 'all match')
  check('controls: the hit target never moves; press insets the frame 2 px; no magnet', ctrlCount > 0 && ctrlMoved.length === 0, JSON.stringify(ctrlMoved).slice(0, 800) || 'all still')

  // Text links: the underline thickens into a trace on hover and on focus alike, with no brackets.
  // A plain body link (a:not([class])) is added for the check, since today's copy has none on screen;
  // the footer's Back to top is the hooked link.
  await b.evaluate(`(() => { const a = document.createElement('a'); a.href = '#contact'; a.textContent = 'qa text link'; a.dataset.qaLink = ''; document.querySelector('[data-dossier] p[class*=role]').append(' ', a) })()`)
  const LINKS = `[...document.querySelectorAll('[data-qa-link], [data-cp-acquire="link"]')].filter((el) => el.checkVisibility())`
  const linkCount = await b.evaluate(`${LINKS}.length`)
  const linkState = (i) => `(() => { const el = ${LINKS}[${i}], s = getComputedStyle(el), p = getComputedStyle(el, '::before'); return { line: s.textDecorationLine, thick: parseFloat(s.textDecorationThickness) || 0, color: s.textDecorationColor, before: p.content === 'none' || p.content === 'normal' || p.opacity === '0', focused: el.matches(':focus-visible'), name: el.textContent.trim().slice(0, 30) } })()`
  const linkBad = []
  for (let i = 0; i < linkCount; i++) {
    const p = await btnAt(i, LINKS)
    const rest = await b.evaluate(linkState(i))
    await mouse('mouseMoved', p.x, p.y)
    await settle()
    const hover = await b.evaluate(linkState(i))
    await mouse('mouseMoved', ...AWAY)
    await settle()
    await b.key('Shift', 16)
    const focus = await b.evaluate(`(async () => { ${LINKS}[${i}].focus(); await ${SETTLE}; return ${linkState(i)} })()`)
    await b.evaluate(`document.activeElement.blur()`)
    if (!(rest.line === 'underline' && rest.thick > 0 && hover.thick > rest.thick && focus.thick === hover.thick && focus.color === hover.color && focus.focused && hover.before && focus.before))
      linkBad.push({ rest, hover, focus })
  }
  check('links: the underline thickens on hover and focus alike, no brackets (body and footer links)', linkCount >= 2 && linkBad.length === 0, JSON.stringify({ linkCount, linkBad }).slice(0, 800))

  // Link confirm (spec 5.1): one segment runs along the trace on press, gone within ~400 ms.
  const TOP = `document.querySelector('footer a[data-cp-acquire="link"]')`
  const linkPulse = `(() => { const el = ${TOP}, s = getComputedStyle(el); return { pulse: el.hasAttribute('data-cp-pulse'), anim: s.animationName, size: s.backgroundSize, image: s.backgroundImage.slice(0, 15) } })()`
  const topAt = await b.evaluate(`(async () => { const el = ${TOP}; el.scrollIntoView({ block: 'center', behavior: 'instant' }); await ${SETTLE}; const q = el.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 } })()`)
  const linkRest = await b.evaluate(linkPulse)
  await swallowClick()
  await mouse('mousePressed', topAt.x, topAt.y)
  // Timed on purpose: the segment must run 60 ms into the press...
  await sleep(60)
  const linkDuring = await b.evaluate(linkPulse)
  await mouse('mouseReleased', topAt.x, topAt.y)
  await mouse('mouseMoved', ...AWAY)
  // ...and be gone 400 ms after release.
  await sleep(400)
  const linkAfter = await b.evaluate(linkPulse)
  check('links: one segment runs along the trace on press, gone after 400 ms', !linkRest.pulse && linkRest.size === '0px 0px' && linkDuring.pulse && linkDuring.anim === 'cp-link-pulse' && linkDuring.size === '35% 3px' && !linkAfter.pulse && linkAfter.size === '0px 0px', JSON.stringify({ linkRest, linkDuring, linkAfter }))
  const linkNoPulse = []
  for (const media of [[{ name: 'prefers-reduced-motion', value: 'reduce' }], [{ name: 'forced-colors', value: 'active' }]]) {
    await b.media(media)
    linkNoPulse.push({ media: media[0].name, ...(await b.evaluate(linkPulse)) })
  }
  await b.media([])
  check('links: no segment under reduced motion or forced colors', linkNoPulse.every((x) => x.image === 'none' && x.anim === 'none'), JSON.stringify(linkNoPulse))
})

// The top of the page (v2 spec V18): there is no hero; Identity is window 1 and its name is the only h1.
groups.set('top', async () => {
  await open()
  const top = await b.evaluate(`(() => {
    const first = document.querySelector('main > [data-window]')
    return {
      h1: document.querySelectorAll('h1').length, h1In: document.querySelector('h1')?.closest('#about')?.id ?? null,
      noHero: document.querySelectorAll('section#top, #hero-heading, [data-hero-label]').length,
      first: first?.dataset.scene ?? null, firstWindow: first?.dataset.window ?? null,
      cards: document.querySelectorAll('main [data-identity-portrait]').length,
      marquee: document.querySelectorAll('main [data-companion-anchor="start"]').length,
    }
  })()`)
  check('top: one h1, in Identity; no hero element; Identity is window 1 with the one portrait; no marquee', top.h1 === 1 && top.h1In === 'about' && top.noHero === 0 && top.first === 'about' && top.firstWindow === '1' && top.cards === 1 && top.marquee === 0, JSON.stringify(top))

  // The skip link is unchanged by Phase 4 (focused look recorded before Task 5).
  await b.key('Shift', 16)
  const skipLink = await b.evaluate(`(async () => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    const a = document.querySelector('a[class*=skipLink]'); a.focus(); await ${SETTLE}
    const s = getComputedStyle(a), q = a.getBoundingClientRect()
    return JSON.stringify({ fv: a.matches(':focus-visible'), outline: s.outline, color: s.color, bg: s.backgroundColor, transform: s.transform, deco: s.textDecorationLine + ' ' + s.textDecorationThickness, before: getComputedStyle(a, '::before').content, rect: [q.left, q.top, q.width, q.height].join(), hook: a.dataset.cpAcquire ?? null })
  })()`)
  await b.evaluate(`document.activeElement.blur()`)
  check('skip link: focused look unchanged', skipLink === '{"fv":true,"outline":"rgb(0, 240, 255) solid 3px","color":"rgb(5, 6, 8)","bg":"rgb(245, 233, 0)","transform":"none","deco":"none auto","before":"none","rect":"8,8,149.9375,42.390625","hook":null}', skipLink)
})

groups.set('scan', async () => {
  const scanRuns = `[...document.getAnimations()].filter((a) => a.animationName === 'cp-section-scan' && a.playState === 'running' && a.effect.target.closest('section')).map((a) => ({ id: a.effect.target.closest('section').id, state: a.playState }))`
  // Timed on purpose (200 ms, 300 ms): the scan is only running in the moments after a section is revealed.
  const scanAt = (id) => b.evaluate(`(async () => { document.getElementById('${id}').scrollIntoView({ behavior: 'instant' }); await new Promise((r) => setTimeout(r, 200)); return ${scanRuns} })()`)
  await b.media([])
  await open()
  let scan = await scanAt('projects')
  check('scan: the first reveal of a section runs one scan on it', scan.filter((x) => x.id === 'projects').length === 1, JSON.stringify(scan))
  await b.waitFor(`${scanRuns}.length === 0`, 4000)
  scan = await b.evaluate(scanRuns)
  check('scan: it ends, never perpetual', scan.length === 0, JSON.stringify(scan))
  scan = await b.evaluate(`(async () => { window.scrollTo(0, 0); await new Promise((r) => setTimeout(r, 300)); document.getElementById('projects').scrollIntoView({ behavior: 'instant' }); await new Promise((r) => setTimeout(r, 200)); return ${scanRuns} })()`)
  check('scan: scrolling away and back does not run it again', scan.filter((x) => x.id === 'projects').length === 0, JSON.stringify(scan))
  const scanStyle = await b.evaluate(`(() => { const cs = getComputedStyle(document.querySelector('#projects > div > header'), '::after'); return { red: cs.backgroundImage.includes('255, 48, 79'), events: cs.pointerEvents } })()`)
  check('scan: red structure line, no pointer events', scanStyle.red && scanStyle.events === 'none', JSON.stringify(scanStyle))
  for (const [label, features] of [['reduced motion', [{ name: 'prefers-reduced-motion', value: 'reduce' }]], ['forced colors', [{ name: 'forced-colors', value: 'active' }]]]) {
    await b.media(features)
    await open()
    scan = await scanAt('skills')
    const shown = await b.evaluate(`getComputedStyle(document.querySelector('#skills > div > header'), '::after').display`)
    check(`scan: none under ${label}`, scan.length === 0 && shown === 'none', JSON.stringify({ scan, shown }))
  }
  await b.media([])
  await open({ design: 'pixel' })
  scan = await scanAt('projects')
  check('scan: Pixel has none', scan.length === 0, JSON.stringify(scan))
})

// Identity is the gate's dock target (v2 spec V18): its portrait and its name, role and status lines. Group id kept as `railcard` for the --only list.
groups.set('railcard', async () => {
  for (const width of [1280, 900, 600]) {
    await open({ width })
    const rc = await b.evaluate(`(() => {
      const cards = document.querySelectorAll('${DOCK}'), card = cards[0]
      const portrait = card?.querySelector('[data-identity-portrait]'), photo = portrait?.querySelector('img'), nameEl = card?.querySelector('[data-identity-part="name"]'), statusEl = card?.querySelector('[data-identity-part="status"]')
      const word = (node, from, to) => { const r = document.createRange(); r.setStart(node, from); r.setEnd(node, to); return Math.round(r.getBoundingClientRect().top) }
      const text = nameEl?.querySelector('[data-vis="name"]')?.firstChild
      // The name's words grouped into lines by the top of their boxes (the visible copy, not the screen-reader one).
      const lines = new Map()
      if (text) for (const m of text.data.matchAll(/\\S+/g)) { const t = word(text, m.index, m.index + m[0].length); lines.set(t, [...(lines.get(t) ?? []), m[0]]) }
      const stText = statusEl?.lastChild, sr = document.createRange()
      if (stText) sr.selectNodeContents(stText)
      return {
        count: cards.length, inIdentity: !!card?.closest('#about'), shown: !!card?.checkVisibility(),
        parts: card ? [...card.querySelectorAll('[data-identity-part]')].map((el) => el.dataset.identityPart).join() : null,
        h1: nameEl?.tagName === 'H1', h1Count: document.querySelectorAll('h1').length, portraitCount: card?.querySelectorAll('[data-identity-portrait]').length,
        extras: card ? card.querySelectorAll('[data-gate-shard], [data-shard-core], [data-gate-socket]').length : null,
        gateHooks: card ? [card, ...card.querySelectorAll('*')].flatMap((el) => [...el.attributes].map((a) => a.name)).filter((n) => n.startsWith('data-gate')) : null,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        nameLines: [...lines.values()].map((x) => x.join(' ')),
        statusLines: stText ? new Set([...sr.getClientRects()].map((q) => Math.round(q.top))).size : null,
        beside: (() => { const p = portrait?.getBoundingClientRect(), n = nameEl?.getBoundingClientRect(); return p && n ? (p.right <= n.left + 1 ? 'right' : p.bottom <= n.top + 1 ? 'above' : 'overlap') : null })(),
      }
    })()`)
    const rest = await b.evaluate(railCard)
    check(`dock target at rest (${width}px): one, in Identity, name (h1), role, status, no inline styles from the dive`, rc.count === 1 && rc.inIdentity && rc.shown && rc.parts === 'name,role,status' && rc.h1 && rc.h1Count === 1 && rc.portraitCount === 1 && rest?.lines === 3 && rest.inline.length === 0, JSON.stringify({ rc, rest }))
    check(`dock target (${width}px): no port or shard, no gate hooks`, rc.extras === 0 && rc.gateHooks?.length === 0, JSON.stringify(rc))
    check(`dock target text wraps cleanly (${width}px): no lone name word, status on one line`, rc.nameLines?.length > 0 && (rc.nameLines.length === 1 || rc.nameLines.every((l) => l.includes(' '))) && rc.statusLines === 1, JSON.stringify({ name: rc.nameLines, status: rc.statusLines }))
    // The target keeps its size when the fonts finish: its box and its portrait's are the same before and after document.fonts.ready.
    const reserve = await b.evaluate(`(async () => { const c = document.querySelector('${DOCK}'), p = c.querySelector('[data-identity-portrait]'), box = (el) => { const q = el.getBoundingClientRect(); return [q.left, q.top, q.width, q.height].map((v) => Math.round(v * 10) / 10).join() }; const before = [box(c), box(p)].join('|'); await document.fonts.ready; await ${SETTLE}; return { before, after: [box(c), box(p)].join('|') } })()`)
    check(`dock target reserves its size (${width}px): same boxes after the fonts are ready`, reserve.before === reserve.after, JSON.stringify(reserve))
    check(`dock target layout (${width}px): portrait ${width > 720 ? 'beside' : 'above'} the name, no sideways scroll`, rc.beside === (width > 720 ? 'right' : 'above') && rc.overflow <= 0, JSON.stringify({ beside: rc.beside, overflow: rc.overflow }))
  }
})

groups.set('gate', async () => {
  await open({ gate: true })
  let g = await b.evaluate(gateState)
  const firstFocus = g.focus
  await b.evaluate(`${gateButton('Skip intro')}.click()`)
  await b.waitFor(`!${GATE}`)
  await reload()
  const afterReload = await b.evaluate(gateState)
  check('gate shows once per session', g.open && firstFocus === 'Dive into the net' && !afterReload.dialog, JSON.stringify({ first: g, afterReload }))

  await open({ gate: true, hash: '#projects' })
  const deep = await b.evaluate(gateState)
  await open({ gate: true, design: 'pixel' })
  const pix = await b.evaluate(gateState)
  check('gate skipped for section links and in pixel', !deep.dialog && !pix.dialog, JSON.stringify({ deep, pix }))
  check('pixel never shows gate or cover', pix.data === null && !pix.dialog && pix.design === 'pixel', JSON.stringify(pix))

  await open({ gate: true })
  await b.key('Escape', 27)
  await b.waitFor(`!${GATE}`)
  await settle()
  g = await b.evaluate(gateState)
  await reload()
  const reloadAfterSkip = await b.evaluate(gateState)
  check('esc and skip close and mark seen', !g.dialog && g.flag === '1' && g.focus === 'main' && g.y === 0 && g.data === null && !reloadAfterSkip.dialog, JSON.stringify({ g, reloadAfterSkip }))

  await open({ gate: true })
  await b.evaluate(`${gateButton('Switch to Pixel')}.click()`)
  await b.waitFor(`document.documentElement.dataset.design === 'pixel' && !${GATE}`)
  await settle()
  g = await b.evaluate(gateState)
  check('switch to pixel from the gate', g.design === 'pixel' && g.flag === '1' && !g.dialog && g.data === null && (g.focus === 'Switch to Cyberpunk' || g.focus === 'main'), JSON.stringify(g))

  // Mid-page: the gate opened by a design switch, then "Switch to Pixel" in the gate keeps the section and focus.
  await open({ gate: true, design: 'pixel' })
  await scrollToId('skills')
  await b.evaluate(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to Cyberpunk').focus(); document.activeElement.click(); ${untilArrived}`)
  await b.evaluate(`${gateButton('Switch to Pixel')}.click()`)
  await b.waitFor(`document.documentElement.dataset.design === 'pixel' && !${GATE}`)
  await settle()
  g = await b.evaluate(`({ ...${gateState}, skillsInView: (() => { const q = document.getElementById('skills').getBoundingClientRect(); return q.bottom > 0 && q.top < innerHeight })() })`)
  check('switch to pixel from the gate mid-page keeps section and focus', g.design === 'pixel' && !g.dialog && g.skillsInView && (g.focus === 'Switch to Cyberpunk' || g.focus === 'main'), JSON.stringify(g))

  await open({ gate: true })
  await b.waitFor(ENTRANCE_OVER, 8000)
  await b.evaluate(`window.__shift = 0; new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__shift += e.value }).observe({ type: 'layout-shift' })`)
  await b.evaluate(`${gateButton('Dive into the net')}.click()`)
  await b.evaluate(waitGateGone)
  await settle()
  g = await b.evaluate(`({ ...${gateState}, portrait: getComputedStyle(document.querySelector('${DOCK} [data-identity-portrait]')).opacity, name: getComputedStyle(document.querySelector('${DOCK} [data-identity-part="name"]')).opacity, shift: window.__shift })`)
  check('dive reforms in Identity',!g.dialog && !g.canvas && g.portrait === '1' && g.name === '1' && g.focus === 'main' && g.data === null, JSON.stringify(g))
  check('gate: no layout shift', g.shift < 0.01, `CLS ${g.shift.toFixed(4)}`)

  await open({ gate: true })
  const yBefore = await b.evaluate(`Math.round(document.getElementById('skills').getBoundingClientRect().top + scrollY)`)
  await scrollBehindGate(yBefore)
  const reopened = await b.evaluate(gateState)
  await b.evaluate(`${gateButton('Dive into the net')}.click()`)
  await b.evaluate(untilGateGone)
  g = await b.evaluate(gateState)
  check('gate over a mid-page scroll: dive keeps scroll', reopened.open && yBefore > 0 && !g.dialog && !g.canvas && Math.abs(g.y - yBefore) <= 2 && Math.abs(reopened.y - yBefore) <= 2, JSON.stringify({ yBefore, reopened: reopened.y, after: g.y }))

  await open({ gate: true, design: 'pixel' })
  await scrollToId('skills')
  await b.evaluate(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to Cyberpunk').focus(); document.activeElement.click(); ${untilArrived}`)
  const switched = await b.evaluate(gateState)
  await b.evaluate(`${gateButton('Skip intro')}.click()`)
  await b.waitFor(`!${GATE}`)
  await settle()
  g = await b.evaluate(gateState)
  check('switching mid-page opens the gate and keeps scroll', switched.open && !g.dialog && g.y === switched.y && g.focus === 'Switch to Pixel', JSON.stringify({ switched, after: g }))

  await open({ gate: true })
  await b.evaluate(`(() => { const d = ${gateButton('Dive into the net')}; d.click(); d.click() })()`)
  await b.waitFor("!!document.querySelector('canvas')", 2000)
  const midDive = await b.evaluate(gateState)
  await b.key('Escape', 27)
  await b.waitFor(`!${GATE} && !document.querySelector('canvas')`)
  await settle()
  g = await b.evaluate(gateState)
  check('double dive and skip mid-dive leave no overlay', midDive.canvas && !g.canvas && !g.dialog && g.data === null, JSON.stringify({ midDive, after: g }))

  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open({ gate: true })
  const reducedDive = await b.evaluate(`(async () => { let canvas = false; new MutationObserver(() => { if (document.querySelector('canvas')) canvas = true }).observe(document.body, { childList: true, subtree: true }); ${gateButton('Dive into the net')}.click(); await ${waitGateGone}; return { canvas, ...${gateState} } })()`)
  check('reduced motion: gate fades, no canvas', !reducedDive.canvas && !reducedDive.dialog && reducedDive.focus === 'main', JSON.stringify(reducedDive))
  await b.media([])

  await open({ gate: true })
  g = await b.evaluate(`(async () => { delete Document.prototype.startViewTransition; ${gateButton('Dive into the net')}.click(); await ${waitGateGone}; await ${SETTLE}; return { vt: typeof document.startViewTransition, portrait: getComputedStyle(document.querySelector('${DOCK} [data-identity-portrait]')).opacity, name: getComputedStyle(document.querySelector('${DOCK} [data-identity-part="name"]')).opacity, ...${gateState} } })()`)
  check('reform completes in every browser (no View Transitions)', g.vt === 'undefined' && !g.dialog && !g.canvas && g.portrait === '1' && g.name === '1', JSON.stringify(g))
  for (const [width, height, mobile] of [[1280, 800, false], [390, 844, true]]) {
    await open({ gate: true, width, height, mobile })
    // Focus starts on Dive; Tab reaches Skip; Shift+Tab from Dive reaches Switch to Pixel. Past Skip the
    // browser moves focus out to its own controls (the dialog does not trap it), so that step is not asserted.
    const focused = `document.activeElement.textContent.trim().slice(0, 40)`
    const order = [await b.evaluate(focused)]
    await b.key('Tab', 9)
    order.push(await b.evaluate(focused))
    await b.key('Tab', 9, 8)
    await b.key('Tab', 9, 8)
    order.push(await b.evaluate(focused))
    const cta = await b.evaluate(`(() => {
      const dive = ${gateButton('Dive into the net')}, skip = ${gateButton('Skip intro')}
      const d = dive.getBoundingClientRect(), k = skip.getBoundingClientRect()
      return {
        domOrder: !!(dive.compareDocumentPosition(skip) & Node.DOCUMENT_POSITION_FOLLOWING),
        below: k.top >= d.bottom - 0.5,
        centered: Math.abs((d.left + d.right) / 2 - (k.left + k.right) / 2) <= 2,
        diveH: Math.round(d.height), skipW: Math.round(k.width), skipH: Math.round(k.height),
        diveFont: parseFloat(getComputedStyle(dive).fontSize), skipFont: parseFloat(getComputedStyle(skip).fontSize),
      }
    })()`)
    check(
      `gate CTA hierarchy (${width}px)`,
      cta.domOrder && cta.below && cta.centered && cta.diveH >= 56 && cta.skipW >= 44 && cta.skipH >= 44 && cta.skipFont < cta.diveFont &&
        order.join(' > ') === 'Dive into the net > Skip intro > Switch to Pixel',
      JSON.stringify({ ...cta, order }),
    )
  }
  await open({ gate: true })
  g = await b.evaluate(`(() => {
    const gateName = getComputedStyle(document.getElementById('gate-name')), hero = getComputedStyle(document.querySelector('${DOCK} [data-identity-part="name"]'))
    return { gateFamily: gateName.fontFamily, heroFamily: hero.fontFamily, gateCase: gateName.textTransform, heroCase: hero.textTransform, gateWeight: gateName.fontWeight, heroWeight: hero.fontWeight }
  })()`)
  check("gate name uses Identity's name style", g.gateFamily === g.heroFamily && g.gateCase === g.heroCase && g.gateWeight === g.heroWeight, JSON.stringify(g))
  await open({ gate: true, design: 'pixel' })
  g = await b.evaluate(`(async () => {
    const log = { copies: 0, visibleCopies: 0, textMutations: 0 }
    const realLine = (node) => { const el = node.nodeType === 1 ? node : node.parentElement; return !!el?.closest('dialog [data-identity-name]') && !el.closest('[data-reconstruct]') }
    new MutationObserver((list) => {
      for (const m of list) {
        if ((m.type === 'characterData' || m.type === 'childList') && realLine(m.target)) log.textMutations++
        for (const n of m.addedNodes) if (n.nodeType === 1 && n.matches('[data-reconstruct]')) { log.copies++; if (n.getAttribute('aria-hidden') !== 'true') log.visibleCopies++ }
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true })
    ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to Cyberpunk').click()
    await ${untilArrived}
    // Timed on purpose: no line may be acquired 250 ms after the gate arrives.
    await new Promise((r) => setTimeout(r, 250))
    const early = [...${GATE}.querySelector('[data-identity-name]').children].slice(0, 3).map((l) => getComputedStyle(l).opacity)
    await ${until("!document.querySelector('[data-reconstruct]')", 6000)}
    await ${SETTLE}
    const lines = [...${GATE}.querySelector('[data-identity-name]').children]
    return { ...log, early, left: document.querySelectorAll('[data-reconstruct]').length, opacities: lines.map((l) => getComputedStyle(l).opacity), inline: lines.map((l) => l.style.opacity) }
  })()`)
  check('reconstruction holds lines until acquired', g.early.every((o) => o === '0'), JSON.stringify(g.early))
  check('reconstruction never rewrites real text', g.copies >= 3 && g.visibleCopies === 0 && g.textMutations === 0, JSON.stringify(g))
  check('reconstruction settles', g.left === 0 && g.opacities.every((o) => o === '1') && g.inline.every((o) => o === ''), JSON.stringify(g))
})

groups.set('dive', async () => {
  for (const [width, height, mobile] of [[1280, 800, false], [390, 844, true]]) {
    await open({ gate: true, width, height, mobile })
    if (width === 1280) {
      await b.waitFor(ENTRANCE_OVER, 8000)
      // A real pointer sweep across Identity's portrait (under the gate): it must stay put and flat, so the dive measures it true.
      const box = await b.evaluate(`(() => { const r = document.querySelector('${DOCK} [data-identity-portrait]').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })()`)
      for (let i = 0; i <= 6; i++) await mouse('mouseMoved', box.x + (box.w * i) / 6, box.y + (box.h * i) / 6)
      // Timed on purpose: a negative check, so it waits long enough for a tilt to show if one were wrongly applied.
      await sleep(400)
      const flat = await b.evaluate(`(() => { const p = document.querySelector('${DOCK} [data-identity-portrait]'), r = p.getBoundingClientRect(); return { moved: Math.abs(r.left - ${box.x}) + Math.abs(r.top - ${box.y}) + Math.abs(r.width - ${box.w}) + Math.abs(r.height - ${box.h}), transforms: [p, p.querySelector('img')].map((t) => getComputedStyle(t).transform).filter((t) => t !== 'none' && !/^matrix\\(1, 0, 0, 1, 0, 0\\)$/.test(t)) } })()`)
      check("Identity's portrait stays put and flat while the gate is up (pointer sweep)", flat.moved <= 0.5 && flat.transforms.length === 0, JSON.stringify(flat))
    }
    await b.evaluate(recordStages)
    // Continuity: every animation frame shows identity text somewhere (gate line, reconstruction copy, or Identity's name line).
    g = await b.evaluate(`(async () => {
      const seen = (el) => !!el && el.isConnected && el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      let frames = 0, blank = 0, running = true
      ;(function sample() {
        if (!running) return
        frames++
        const any = seen(document.getElementById('gate-name')) || [...document.querySelectorAll('[data-reconstruct]')].some(seen) || seen(document.querySelector('${DOCK} [data-identity-part="name"]'))
        if (!any) blank++
        requestAnimationFrame(sample)
      })();
      ${gateButton('Dive into the net')}.click()
      await ${untilGateGone}
      running = false
      return { frames, blank, stages: window.__stages, leftovers: ${leftovers}, card: ${railCard}, focus: document.activeElement.id }
    })()`)
    const at = (name) => g.stages.find((x) => x.stage === name) ?? {}
    if (width === 1280) {
      check('insertion completes before the dissolve', g.stages.map((x) => x.stage).join(',') === STAGES.join(','), g.stages.map((x) => x.stage).join(','))
      check('flight starts over the Dive button', at('eject').startOff <= 4, JSON.stringify(at('eject')))
      check('shard is drawn above the Dive button as it leaves', at('eject').onTop === true && at('align').onTop === true, JSON.stringify({ eject: at('eject').onTop, align: at('align').onTop }))
      check('approach keyframes share one matrix type', at('align').kinds?.length > 0 && at('align').kinds.every((k) => k === '3d'), JSON.stringify(at('align')))
      check('zoom pushes in for the insertion and returns before the dissolve', at('insert').scale >= 1.6 && at('insert').scale <= 1.8 && at('dissolve').scale === 1, JSON.stringify({ insert: at('insert').scale, dissolve: at('dissolve').scale }))
      check('no blank frame between gate and Identity', g.frames > 30 && g.blank === 0, JSON.stringify({ frames: g.frames, blank: g.blank }))
      check('dive leaves nothing behind', g.leftovers.length === 0 && g.focus === 'main', JSON.stringify({ leftovers: g.leftovers, focus: g.focus }))
      check('dive ends on Identity: three docked lines (name, role, status), no inline opacity or transform, focus on #main', g.card?.lines === 3 && g.card.inline.length === 0 && g.focus === 'main', JSON.stringify({ card: g.card, focus: g.focus }))
      check("handoff lands on Identity's name", at('landing').nameDx <= 2 && at('landing').nameDy <= 2, JSON.stringify(at('landing')))
    } else {
      // Below 64rem the gate dissolves where it is (SR9).
      check(`narrow screens release in place (${width}px)`, g.stages.at(-1)?.stage === 'release' && g.leftovers.length === 0 && g.focus === 'main', JSON.stringify({ stages: g.stages.map((x) => x.stage), leftovers: g.leftovers, focus: g.focus }))
    }
    check(`shard lies level with the side port before inserting (${width}px)`, at('insert').wide && at('insert').dy <= 3, JSON.stringify(at('insert')))
    check(`zoom never makes the gate scroll (${width}px)`, at('insert').scrolls === false && at('insert').scale >= 1.3, JSON.stringify(at('insert')))
    check(`camera keeps the shard and readout on screen (${width}px)`, at('insert').shardOn === true && at('pulse').readoutOn === true, JSON.stringify({ insert: at('insert'), pulse: at('pulse') }))
    check(`shard goes into the card port (${width}px)`, at('locked').inPort === true && at('locked').flatteners?.length === 0 && at('locked').reach >= 0.5, JSON.stringify(at('locked')))
    check(`Skip stays on top during the zoom (${width}px)`, at('insert').skipOnTop === true, JSON.stringify(at('insert')))
    check(`read beat types the readout (${width}px)`, at('pulse').readout === 'SHARD ACCEPTED // IDENTITY' && at('pulse').readoutHidden === 'true', JSON.stringify(at('pulse')))
  }

  // The dock decision at the 64rem line (Review Focus 1): 1024 px docks; just under it, and below it, the gate releases.
  for (const width of [1024, 1023, 900]) {
    await open({ gate: true, width })
    await b.evaluate(recordStages)
    g = await b.evaluate(`(async () => { ${gateButton('Dive into the net')}.click(); await ${untilGateGone}; return { stages: window.__stages.map((x) => x.stage), leftovers: ${leftovers}, card: ${railCard}, focus: document.activeElement.id } })()`)
    const docks = width >= 1024
    const ends = g.stages.slice(docks ? -2 : -1).join(',')
    check(`dive at ${width}px ${docks ? 'docks onto Identity' : 'releases in place'}, leaving nothing behind`, ends === (docks ? 'handoff,landing' : 'release') && g.leftovers.length === 0 && g.card?.lines === 3 && g.card.inline.length === 0 && g.focus === 'main', JSON.stringify(g))
  }

  // Skip (Esc) at every beat: the gate closes at once and leaves nothing behind.
  const skipped = []
  for (const stage of STAGES) {
    await open({ gate: true })
    const r = await b.evaluate(`(async () => {
      const d = ${GATE}
      const reached = new Promise((res) => { const t = performance.now(); (function poll() { if (d.dataset.stage === '${stage}' || performance.now() - t > 9000) res(d.dataset.stage); else setTimeout(poll, 5) })() });
      ${gateButton('Dive into the net')}.click()
      const got = await reached
      d.dispatchEvent(new Event('cancel', { cancelable: true }))
      await ${untilGateGone}
      return { stage: '${stage}', got, leftovers: ${leftovers}, focus: document.activeElement.id }
    })()`)
    if (r.got !== stage || r.leftovers.length || r.focus !== 'main') skipped.push(r)
  }
  check('skip at every stage leaves nothing behind', skipped.length === 0, JSON.stringify(skipped))

  // Hidden tab: no animation frames at all; the timer backups still finish the dive.
  await open({ gate: true })
  g = await b.evaluate(`(async () => {
    window.requestAnimationFrame = () => 0
    const t = performance.now();
    ${gateButton('Dive into the net')}.click()
    await ${untilGateGone}
    return { ms: Math.round(performance.now() - t), leftovers: ${leftovers} }
  })()`)
  check('hidden-tab dive still completes', g.ms < 9000 && g.leftovers.length === 0, JSON.stringify(g))
})

groups.set('arrival', async () => {
  {
    const probe = await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.__arrive = { bootWhileBooting: false, bootAfterSwing: null }
      const t = window.__arrive, mark = (k) => (t[k] ??= Math.round(performance.now()))
      const watch = () => {
        const d = document.querySelector('dialog[aria-labelledby="gate-name"]')
        const img = d?.querySelector('[data-identity-portrait] img')
        if (img && !img.__w) { img.__w = 1; if (img.complete && img.naturalWidth) mark('photoReady'); else img.addEventListener('load', () => mark('photoReady')) }
        const swing = img?.parentElement
        if (swing && !swing.__w) { swing.__w = 1; swing.addEventListener('animationstart', () => { mark('swingStart'); t.swingMs = parseFloat(getComputedStyle(swing).animationDuration) * 1000 }) }
        if (document.querySelector('[data-reconstruct]')) mark('textStart')
        const boot = d?.querySelector('[data-gate-boot]')
        const bootShown = !!boot && boot.checkVisibility({ opacityProperty: true, visibilityProperty: true })
        if (bootShown && d.hasAttribute('data-booting')) t.bootWhileBooting = true
        if (t.swingStart && performance.now() > t.swingStart + 400 && t.bootAfterSwing === null) t.bootAfterSwing = bootShown
        requestAnimationFrame(watch)
      }
      requestAnimationFrame(watch)
    ` })
    await b.size(1280, 800, false)
    await b.evaluate('window.__qaOld = true').catch(() => {})
    await b.send('Page.navigate', { url: URL })
    await b.waitFor(`!window.__qaOld && location.origin === '${ORIGIN}' && document.readyState !== 'loading'`)
    await b.evaluate(`localStorage.clear(); localStorage.setItem('portfolio:sound-prompt-dismissed','true'); localStorage.setItem('portfolio:design','classic'); sessionStorage.clear()`)
    // Hold only the photo for 1.5 s (under the 2.5 s cap), so it deterministically arrives after the gate has mounted.
    await b.send('Network.enable')
    await b.send('Network.setCacheDisabled', { cacheDisabled: true })
    await b.send('Fetch.enable', { patterns: [{ urlPattern: '*clive-hologram.png*' }] })
    b.onEvent((m) => {
      if (m.method === 'Fetch.requestPaused') setTimeout(() => b.send('Fetch.continueRequest', { requestId: m.params.requestId }).catch(() => {}), 1500)
    })
    await b.send('Page.navigate', { url: URL })
    const arrive = await b.evaluate(`new Promise((r) => { const t0 = performance.now(); (function poll() { const a = window.__arrive; if ((a?.textStart && a.bootAfterSwing !== null) || performance.now() - t0 > 20000) r(a); else setTimeout(poll, 100) })() })`)
    await b.send('Fetch.disable')
    await b.send('Network.setCacheDisabled', { cacheDisabled: false })
    await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: probe.identifier })
    check('arrival waits for the photo', arrive.swingStart >= arrive.photoReady, JSON.stringify(arrive))
    check('boot line shows until ready', arrive.bootWhileBooting && arrive.bootAfterSwing === false, JSON.stringify(arrive))
    check('arrival is slow enough to see', arrive.swingMs >= 1500 && arrive.textStart - arrive.swingStart >= 1200, JSON.stringify(arrive))
  }
})

groups.set('shard', async () => {
  await open({ gate: true })
  await b.evaluate(untilArrived)
  g = await b.evaluate(`(() => {
    const d = ${GATE}, port = d.querySelector('[data-identity-portrait] [data-gate-socket]'), housing = port?.querySelector('[data-gate-housing]')
    const photo = d.querySelector('[data-holo="photo"]').getBoundingClientRect(), anchor = port?.getBoundingClientRect()
    const shard = d.querySelector('[data-gate-shard]'), m = shard ? new DOMMatrix(getComputedStyle(shard).transform) : null
    return {
      outside: !!anchor && anchor.left < photo.left - 12, state: port?.dataset.state ?? null,
      folded: housing ? new DOMMatrix(getComputedStyle(housing).transform === 'none' ? undefined : getComputedStyle(housing).transform).a < 0.9 : null,
      readoutHidden: port?.querySelector('[data-gate-readout]')?.getAttribute('aria-hidden') ?? null,
      faces: shard?.children.length ?? 0, core: !!shard?.querySelector('[data-shard-core]'), contacts: !!shard?.querySelector('[data-shard-contacts]'),
      lying: m ? Math.round((Math.atan2(m.b, m.a) * 180) / Math.PI) : null,
      size: shard ? [shard.offsetWidth, shard.offsetHeight] : null, slit: port?.querySelector('[data-gate-slot]')?.offsetHeight ?? null,
      depth: shard ? parseFloat(getComputedStyle(shard).getPropertyValue('--shard-d')) : null, slitDepth: port?.querySelector('[data-gate-slot]')?.offsetWidth ?? null,
    }
  })()`)
  check('side port juts out of the card, folded at rest', g.outside && g.state === 'idle' && g.folded === true && g.readoutHidden === 'true', JSON.stringify(g))
  check('shard is a 3D object lying in the Dive port', g.faces === 6 && g.core && g.contacts && Math.abs(g.lying) === 90 && g.size?.join() === '24,60', JSON.stringify(g))
  check('slit is cut to the shard', g.size && g.slit === g.size[0] + 2 && g.slitDepth === g.depth + 2, JSON.stringify({ size: g.size, slit: g.slit, depth: g.depth, slitDepth: g.slitDepth }))

  // ---------- Gate: Dive clicked with a real mouse, so the card is tilted (spec §9.6) ----------
  await open({ gate: true })
  await b.evaluate(untilArrived)
  await b.evaluate(recordStages)
  const dive = await b.evaluate(`(() => { const r = ${gateButton('Dive into the net')}.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
  for (let i = 0; i <= 8; i++) await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: dive.x - 160 + i * 20, y: dive.y - 80 + i * 10 })
  // Timed on purpose: the card eases to its full tilt in script frames, which a wait cannot see.
  await sleep(700)
  const tilt = await b.evaluate(`getComputedStyle(${GATE}.querySelector('[data-identity-portrait]').firstElementChild).transform`)
  await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: dive.x, y: dive.y, button: 'left', clickCount: 1 })
  await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: dive.x, y: dive.y, button: 'left', clickCount: 1 })
  g = await b.evaluate(`(async () => { await ${untilGateGone}; return window.__stages.find((x) => x.stage === 'eject') ?? {} })()`)
  check('mouse dive: flight starts over the Dive button with the card tilted', tilt !== 'none' && g.startOff <= 4, JSON.stringify({ tilt, eject: g }))
  await open({ gate: true })
  await b.evaluate(untilArrived)
  await settle()
  const diveSkip = `(() => {
    const d = ${gateButton('Dive into the net')}, k = ${gateButton('Skip intro')}
    const br = (el) => { const s = getComputedStyle(el, '::before'); return { opacity: s.opacity, color: s.borderTopColor } }
    const gh = ${gateButton('Switch to Pixel')}
    return { dive: br(d), skip: br(k), ghost: br(gh), skipFrame: getComputedStyle(k, '::after').borderTopColor, ghostFrame: getComputedStyle(gh, '::after').borderTopColor, ghostFocus: gh.matches(':focus-visible'), hooks: [d.dataset.cpAcquire, k.dataset.cpAcquire, gh.dataset.cpAcquire], layers: ${GATE}.querySelectorAll('[data-cp-layer]').length, diveFocus: d.matches(':focus-visible'), skipFocus: k.matches(':focus-visible'), outline: [getComputedStyle(d).outlineStyle, getComputedStyle(k).outlineStyle] }
  })()`
  await b.key('Shift', 16)
  await b.evaluate(`${gateButton('Dive into the net')}.focus()`)
  await settle()
  const diveFocused = await b.evaluate(diveSkip)
  await b.evaluate(`${gateButton('Skip intro')}.focus()`)
  await settle()
  const skipFocused = await b.evaluate(diveSkip)
  check('Dive: brackets on focus, no layers in the gate', diveFocused.hooks[0] === 'dive' && diveFocused.diveFocus && diveFocused.dive.opacity === '1' && diveFocused.dive.color === 'rgb(245, 233, 0)' && diveFocused.outline[0] === 'solid' && diveFocused.layers === 0, JSON.stringify(diveFocused))
  check('Skip intro: the control treatment on focus (brackets, yellow frame, ring)', skipFocused.hooks[1] === 'control' && skipFocused.skipFocus && skipFocused.skip.opacity === '1' && skipFocused.skip.color === 'rgb(245, 233, 0)' && skipFocused.skipFrame === 'rgb(245, 233, 0)' && skipFocused.outline[1] === 'solid', JSON.stringify(skipFocused))
  await b.evaluate(`${gateButton('Switch to Pixel')}.focus()`)
  await settle()
  const ghostFocused = await b.evaluate(diveSkip)
  check('gate Switch to Pixel: the control treatment on focus (brackets, yellow frame)', ghostFocused.hooks[2] === 'control' && ghostFocused.ghostFocus && ghostFocused.ghost.opacity === '1' && ghostFocused.ghost.color === 'rgb(245, 233, 0)' && ghostFocused.ghostFrame === 'rgb(245, 233, 0)', JSON.stringify(ghostFocused))
  await b.evaluate(`document.activeElement.blur()`)
  const diveBox = await b.evaluate(`(() => { const q = ${gateButton('Dive into the net')}.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 } })()`)
  await mouse('mouseMoved', diveBox.x, diveBox.y)
  await settle()
  const diveHover = await b.evaluate(diveSkip)
  await mouse('mouseMoved', ...AWAY)
  check('Dive: brackets on hover equal brackets on focus', diveHover.dive.opacity === diveFocused.dive.opacity && diveHover.dive.color === diveFocused.dive.color, JSON.stringify({ hover: diveHover.dive, focus: diveFocused.dive }))
  for (const action of ['Dive into the net', 'Skip intro']) {
    await b.send('Fetch.enable', { patterns: [{ urlPattern: '*clive-hologram.png*' }] })
    const held = []
    const hold = (m) => { if (m.method === 'Fetch.requestPaused') held.push(m.params.requestId) }
    b.onEvent(hold)
    await b.send('Network.setCacheDisabled', { cacheDisabled: true })
    await open({ gate: true, arrive: false })
    g = await b.evaluate(`(async () => {
      const d = ${GATE}
      const booting = !!d?.hasAttribute('data-booting')
      let stage = false, canvas = false
      new MutationObserver(() => { if (d.dataset.stage) stage = true; if (document.querySelector('canvas')) canvas = true }).observe(document.body, { subtree: true, attributes: true, childList: true });
      ${gateButton(action)}.click()
      await ${untilGateGone}
      return { booting, stage, canvas, leftovers: ${leftovers}, focus: document.activeElement.id }
    })()`)
    for (const id of held) await b.send('Fetch.continueRequest', { requestId: id }).catch(() => {})
    await b.send('Fetch.disable')
    await b.send('Network.setCacheDisabled', { cacheDisabled: false })
    check(`${action} while booting closes plainly and leaves nothing`, g.booting && !g.stage && !g.canvas && g.leftovers.length === 0 && g.focus === 'main', JSON.stringify(g))
  }

  await open({ gate: true, design: 'pixel' })
  g = await b.evaluate(`(async () => {
    ;[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to Cyberpunk').click()
    await ${untilArrived}
    // Timed on purpose: the dive is pressed 200 ms into the arrival.
    await new Promise((r) => setTimeout(r, 200))
    const d = ${GATE}
    const reached = new Promise((res) => { const t = performance.now(); (function poll() { if (d.dataset.stage === 'align' || performance.now() - t > 4000) res(); else setTimeout(poll, 5) })() });
    ${gateButton('Dive into the net')}.click()
    await reached
    const name = document.getElementById('gate-name')
    return { stage: d.dataset.stage, copies: document.querySelectorAll('[data-reconstruct]').length, nameInline: name.style.opacity, lines: [...d.querySelector('[data-identity-name]').children].slice(0, 3).map((l) => l.style.opacity) }
  })()`)
  check('Dive mid-arrival settles the text at once', g.stage === 'align' && g.copies === 0 && g.lines.every((o) => o === ''), JSON.stringify(g))
})

groups.set('gate-fixes', async () => {
  await open({ gate: false, width: 900 })
  const identityY = await b.evaluate(`(() => { const c = document.getElementById('about').getBoundingClientRect(); return Math.round(c.top + scrollY + c.height * 0.6) })()`)
  await b.evaluate(`window.scrollTo({ top: ${identityY}, behavior: 'instant' }); sessionStorage.clear(); history.scrollRestoration = 'auto'`)
  await settle()
  await reload({ gated: true })
  g = await b.evaluate(`(async () => {
    const d = ${GATE}
    if (!d) return { gate: false }
    const seen = []
    new MutationObserver(() => { if (d.dataset.stage === 'release') seen.push({ portrait: getComputedStyle(document.querySelector('${DOCK} [data-identity-portrait]')).opacity, name: getComputedStyle(document.querySelector('${DOCK} [data-identity-part="name"]')).opacity }) }).observe(d, { attributes: true, attributeFilter: ['data-stage'] });
    ${gateButton('Dive into the net')}.click()
    await ${untilGateGone}
    const later = { portrait: getComputedStyle(document.querySelector('${DOCK} [data-identity-portrait]')).opacity }
    return { gate: true, seen, later }
  })()`)
  check('mid-page release keeps a partly visible Identity visible', g.gate && g.seen.length > 0 && g.seen.every((x) => x.portrait === '1' && x.name === '1'), JSON.stringify(g))

  // The gate shown over a mid-page position (Review Focus 1; the gate never shows with a section hash): it releases in place, no dock.
  await open({ gate: true })
  await scrollBehindGate(await b.evaluate(`Math.round(document.getElementById('projects').getBoundingClientRect().top + scrollY)`))
  await b.evaluate(recordStages)
  g = await b.evaluate(`(async () => {
    if (!${GATE}) return { gate: false };
    const y0 = Math.round(scrollY);
    ${gateButton('Dive into the net')}.click()
    await ${untilGateGone}
    return { gate: true, y0, y: Math.round(scrollY), stages: window.__stages.map((x) => x.stage).filter((x) => x === 'handoff' || x === 'landing' || x === 'release').join(','), card: ${railCard}, leftovers: ${leftovers}, focus: document.activeElement.id }
  })()`)
  check('gate over a mid-page scroll at Projects: releases in place, no dock, Identity whole', g.gate && g.y0 > 0 && g.y === g.y0 && g.stages === 'release' && g.card?.lines === 3 && g.card.inline.length === 0 && g.leftovers.length === 0 && g.focus === 'main', JSON.stringify(g))

  // The gate over a mid-page scroll: the gate releases in place (it docks only from the top, v2 spec 5.1) and Identity is left whole.
  await open({ gate: true })
  await scrollBehindGate(await b.evaluate(`Math.round(document.getElementById('projects').getBoundingClientRect().top + scrollY)`))
  await b.evaluate(recordStages)
  g = await b.evaluate(`(async () => {
    if (!${GATE}) return { gate: false };
    ${gateButton('Dive into the net')}.click()
    await ${untilGateGone}
    return { gate: true, stages: window.__stages.map((x) => x.stage).slice(-1).join(','), card: ${railCard}, leftovers: ${leftovers}, focus: document.activeElement.id }
  })()`)
  check('mid-scroll dive releases in place and leaves Identity whole', g.gate && g.stages === 'release' && g.card?.lines === 3 && g.card.inline.length === 0 && g.leftovers.length === 0 && g.focus === 'main', JSON.stringify(g))

  // An unexpected error mid-dive still closes the gate and undoes everything.
  await open({ gate: true })
  g = await b.evaluate(`(async () => {
    SVGGeometryElement.prototype.getTotalLength = () => { throw new Error('qa: forced failure') };
    ${gateButton('Dive into the net')}.click()
    await ${untilGateGone}
    return { leftovers: ${leftovers}, focus: document.activeElement.id }
  })()`)
  check('a failure mid-dive still cleans up and closes', g.leftovers.length === 0 && g.focus === 'main', JSON.stringify(g))

  // Focused Skip stays visible for the whole dive, and the reconstruction copies are inert (nothing in them is focusable).
  await open({ gate: true })
  g = await b.evaluate(`(async () => {
    const d = ${GATE}, skip = ${gateButton('Skip intro')}
    const at = (stage) => new Promise((r) => { const t = performance.now(); (function poll() { if (d.dataset.stage === stage || performance.now() - t > 5000) r(); else setTimeout(poll, 5) })() });
    ${gateButton('Dive into the net')}.click()
    await at('handoff')
    // Timed on purpose: Skip is checked 500 ms into the handoff.
    await new Promise((r) => setTimeout(r, 500))
    const handoff = { focused: document.activeElement === skip, visible: skip.checkVisibility({ opacityProperty: true, visibilityProperty: true }), opacity: parseFloat(getComputedStyle(skip.closest('[data-gate-controls]')).opacity) }
    await at('landing')
    // Timed on purpose: the reconstruction copies are checked 120 ms into the landing.
    await new Promise((r) => setTimeout(r, 120))
    const copies = [...document.querySelectorAll('[data-reconstruct]')]
    return { handoff, copies: copies.length, inert: copies.every((c) => c.inert) }
  })()`)
  check('focused Skip stays visible through the handoff', g.handoff.focused && g.handoff.visible && g.handoff.opacity >= 0.5, JSON.stringify(g.handoff))
  check('reconstruction copies are inert', g.copies > 0 && g.inert, JSON.stringify(g))

  // Windows High Contrast (forced colors): the plain fade, no particles over an opaque sheet.
  await b.media([{ name: 'forced-colors', value: 'active' }])
  await open({ gate: true })
  g = await b.evaluate(`(async () => {
    let canvas = false
    const port = ${GATE}?.querySelector('[data-gate-socket]')
    const portShown = !!port && port.checkVisibility() && getComputedStyle(port).display !== 'none'
    new MutationObserver(() => { if (document.querySelector('canvas')) canvas = true }).observe(document.body, { childList: true, subtree: true });
    ${gateButton('Dive into the net')}.click()
    await ${untilGateGone}
    return { canvas, portShown, leftovers: ${leftovers} }
  })()`)
  check('forced colors: gate fades, no particles', !g.canvas && g.leftovers.length === 0, JSON.stringify(g))
  check('forced colors: no side port drawn (the shard is hidden too)', g.portShown === false, JSON.stringify(g))
  await b.media([])

  // ---------- Gate: final-review fixes ----------
  // Diving during the swing-in samples the upright photo: the swing is finished first.
  await open({ gate: true, design: 'pixel' })
  g = await b.evaluate(`(async () => {
    [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to Cyberpunk').click()
    await ${untilArrived}
    // Timed on purpose: the dive is pressed while the photo is still swinging in.
    await new Promise((r) => setTimeout(r, 120))
    const swing = ${GATE}.querySelector('[data-identity-portrait] img').parentElement
    const running = swing.getAnimations().length;
    ${gateButton('Dive into the net')}.click()
    return { running, states: swing.getAnimations().map((a) => a.playState) }
  })()`)
  check('dive during the swing-in samples the settled photo', g.running > 0 && g.states.length > 0 && g.states.every((x) => x === 'finished'), JSON.stringify(g))

  // Hidden gate controls cannot take focus during the dissolve.
  await open({ gate: true })
  g = await b.evaluate(`(async () => {
    const pixel = ${gateButton('Switch to Pixel')};
    ${gateButton('Dive into the net')}.click()
    await ${until("getComputedStyle(pixel).visibility === 'hidden'")}
    return { visibility: getComputedStyle(pixel).visibility }
  })()`)
  check('dissolve: hidden gate controls are not focusable', g.visibility === 'hidden', JSON.stringify(g))

  // Reduced motion: the gate's name block is legible from the first frame (no delayed fade-in).
  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open({ gate: true })
  g = await b.evaluate(`(() => { const n = ${GATE}.querySelector('[data-identity-name]'), cs = getComputedStyle(n); return { animation: cs.animationName, delay: cs.animationDelay } })()`)
  check('reduced motion: gate text shows instantly', g.animation === 'none', JSON.stringify(g))
  await b.media([])
})

groups.set('comms', async () => {
  await open({ design: 'pixel' })
  const pixelHrefs = await b.evaluate(`[...document.getElementById('contact').querySelectorAll('a')].map((a) => a.getAttribute('href'))`)
  await open()
  const TERM = `document.querySelector('#contact [data-term]')`
  // The real address and links are in the DOM from the start (email is open before anything is run).
  const initial = await b.evaluate(`(() => { const t = ${TERM}; return { has: !!t, addr: t?.querySelector('[data-term-addr]')?.textContent.trim(), open: t?.querySelector('[data-term-open]')?.getAttribute('href'), copy: !!t?.querySelector('[data-term-copy]') } })()`)
  check('comms: email address, Open and Copy are in the DOM before any command runs', initial.has && /^[^@\s]+@[^@\s]+$/.test(initial.addr ?? '') && initial.open === 'mailto:' + initial.addr && initial.copy, JSON.stringify(initial))

  const channels = await b.evaluate(`[...${TERM}.querySelectorAll('[data-term-cmd]')].map((c) => c.dataset.termCmd)`)
  check('comms: four channel commands', channels.join() === 'email,github,linkedin,resume', channels.join())

  // Running a channel: handshake, then the real address and link in the DOM at once (the animation is visual only); hrefs match Pixel.
  const runs = []
  for (const c of channels) {
    await b.evaluate(`${TERM}.querySelector('[data-term-cmd="${c}"]').click()`)
    runs.push(await b.evaluate(`(() => { const t = ${TERM}, a = t.querySelector('[data-term-addr]'), o = t.querySelector('[data-term-open]'); return { c: '${c}', addr: a?.textContent.trim(), href: o?.getAttribute('href'), pressed: t.querySelector('[data-term-cmd="${c}"]').getAttribute('aria-current'), log: t.querySelector('[data-term-log]').textContent.replace(/\\s+/g, ' '), copy: !!t.querySelector('[data-term-copy]'), vis: getComputedStyle(a).visibility } })()`))
  }
  const resume = runs.find((r) => r.c === 'resume')
  check('comms: each channel prints a handshake then its real address; Open hrefs match Pixel (the résumé is the PDF)', runs.every((r) => r.addr && r.pressed === 'true' && /SYN/.test(r.log) && /channel open/i.test(r.log) && r.vis === 'visible' && (r.c === 'resume' || pixelHrefs.includes(r.href))) && resume.href.endsWith('.pdf') && !resume.copy, JSON.stringify(runs))

  // Copy confirms on screen and in a polite live region.
  await b.evaluate(`${TERM}.querySelector('[data-term-cmd="github"]').click()`)
  await b.evaluate(`Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true }); ${TERM}.querySelector('[data-term-copy]').click()`)
  await sleep(250)
  const copied = await b.evaluate(`(() => { const s = ${TERM}.querySelector('[data-term-status]'); return { text: s.textContent.trim(), live: s.getAttribute('aria-live'), shown: s.getBoundingClientRect().height > 0 } })()`)
  check('comms: Copy confirms on screen and in a polite live region', /copied/i.test(copied.text) && copied.live === 'polite' && copied.shown, JSON.stringify(copied))

  // Repeat feedback: a second Copy clears the status and sets it again (so it is announced again), and it resets after about 3 s.
  await b.evaluate(`window.__seen = []; const s = ${TERM}.querySelector('[data-term-status]'); new MutationObserver(() => window.__seen.push(s.textContent)).observe(s, { childList: true, characterData: true, subtree: true }); ${TERM}.querySelector('[data-term-copy]').click()`)
  await sleep(300)
  const seen = await b.evaluate('window.__seen')
  check('comms: a repeat Copy clears the status, then confirms again', seen.includes('') && /copied/i.test(seen.at(-1) ?? ''), JSON.stringify(seen))
  await sleep(3300)
  check('comms: the status resets after about 3 s', (await b.evaluate(`${TERM}.querySelector('[data-term-status]').textContent`)) === '', 'still set')
  // Clipboard failure path.
  await b.evaluate(`Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) }, configurable: true }); ${TERM}.querySelector('[data-term-copy]').click()`)
  await sleep(300)
  const blocked = await b.evaluate(`${TERM}.querySelector('[data-term-status]').textContent`)
  check('comms: a blocked clipboard says so and shows the text to select', /blocked/i.test(blocked) && /github.com/.test(blocked), blocked)

  // Typing cadence: mid-reveal the visible fraction of the address line tracks elapsed time (within 15%), and each line is one line tall.
  const cadence = await b.evaluate(`new Promise((resolve) => {
    const t = ${TERM}; t.querySelector('[data-term-cmd="linkedin"]').click()
    const a = t.querySelector('[data-term-addr]'), n = a.textContent.length
    const t0 = performance.now()
    const tick = () => {
      if (performance.now() - t0 > 3000) return resolve({ timeout: true })
      const an = a.getAnimations().find((x) => /type/.test(x.animationName))
      if (!an) return setTimeout(tick, 4)
      const tm = an.effect.getTiming(), p = (an.currentTime - tm.delay) / tm.duration
      if (p < 0.4) return setTimeout(tick, 4)
      const m = getComputedStyle(a).clipPath.replace('inset(', '').replace(')', '').split(' ')[1]
      const open = t.querySelector('[data-term-open]')
      resolve({ p, shown: m ? 1 - parseFloat(m) / 100 : null, n, clip: getComputedStyle(a).clipPath, openVis: getComputedStyle(open).visibility, fit: [...t.querySelectorAll('[data-term-log] > span:not(:last-child)')].map((l) => { const r = document.createRange(); r.selectNodeContents(l); return Math.round(l.getBoundingClientRect().width - r.getBoundingClientRect().width) }), lines: [...t.querySelectorAll('[data-term-log] > span:not(:last-child)')].map((l) => Math.round(l.getBoundingClientRect().height / parseFloat(getComputedStyle(l).lineHeight))) })
    }
    tick()
  })`)
  check('comms: typing reveals about one character per step (visible fraction tracks time within 15%)', cadence.shown !== null && Math.abs(cadence.shown - Math.min(1, cadence.p)) <= 0.15 && cadence.fit.length === 4 && cadence.fit.every((d) => d <= 2) && cadence.lines.every((n) => n === 1), JSON.stringify(cadence))
  // Open and Copy are not focus targets before their reveal starts.
  const early = await b.evaluate(`new Promise((resolve) => {
    const t = ${TERM}; t.querySelector('[data-term-cmd="github"]').click()
    const o = t.querySelector('[data-term-open]'); o.focus()
    resolve({ vis: getComputedStyle(o).visibility, focused: document.activeElement === o })
  })`)
  check('comms: Open and Copy are hidden and unfocusable until their reveal starts', early.vis === 'hidden' && !early.focused, JSON.stringify(early))
  await sleep(1500)
  const late = await b.evaluate(`(() => { const o = ${TERM}.querySelector('[data-term-open]'); o.focus(); return { vis: getComputedStyle(o).visibility, focused: document.activeElement === o } })()`)
  check('comms: Open is visible and focusable after the reveal', late.vis === 'visible' && late.focused, JSON.stringify(late))

  // Brackets: the bracket-corner hover really draws on the channel buttons and on Open and Copy.
  const brackets = []
  for (const sel of ['[data-term-cmd="email"]', '[data-term-open]', '[data-term-copy]']) {
    await b.evaluate(`${TERM}.querySelector('${sel}').scrollIntoView({ block: 'center', behavior: 'instant' })`)
    await b.evaluate(STILL)
    const r = await b.evaluate(`(() => { const r = ${TERM}.querySelector('${sel}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
    await mouse('mouseMoved', r.x, r.y)
    await sleep(350)
    brackets.push({ sel, ...(await b.evaluate(`(() => { const el = ${TERM}.querySelector('${sel}'), c = getComputedStyle(el, '::before'); return { pos: c.position, w: parseFloat(c.width), h: parseFloat(c.height), op: c.opacity, mask: c.maskImage !== 'none' || c.webkitMaskImage !== 'none' } })()`)) })
  }
  await mouse('mouseMoved', ...AWAY)
  check('comms: the bracket hover draws on every channel button, Open and Copy', brackets.every((x) => x.pos === 'absolute' && x.w > 0 && x.h > 0 && x.op === '1' && x.mask), JSON.stringify(brackets))

  // Touch targets and bracket hover hooks.
  const ctl = await b.evaluate(`[...${TERM}.querySelectorAll('button, a')].map((e) => ({ h: Math.round(e.getBoundingClientRect().height), acquire: e.getAttribute('data-cp-acquire') }))`)
  check('comms: controls are at least 44px tall and use the bracket hover', ctl.length >= 6 && ctl.every((x) => x.h >= 44 && x.acquire), JSON.stringify(ctl))

  // Reduced motion: nothing animates, the sequence prints at once.
  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open()
  await b.evaluate(`${TERM}.querySelector('[data-term-cmd="linkedin"]').click()`)
  const rm = await b.evaluate(`[...${TERM}.querySelectorAll('[data-term-log] > *')].map((l) => { const cs = getComputedStyle(l); return cs.animationName + '|' + cs.opacity })`)
  check('comms: reduced motion prints at once', rm.length >= 5 && rm.every((x) => x === 'none|1'), JSON.stringify(rm))
  await b.media([])
  // On a phone every typed line (the longest address too) still fits on one line, so one step is one character.
  await open({ width: 360, height: 780, mobile: true })
  const phone = []
  for (const c of ['email', 'github', 'linkedin', 'resume']) {
    await b.evaluate(`${TERM}.querySelector('[data-term-cmd="${c}"]').click()`)
    phone.push(...(await b.evaluate(`[...${TERM}.querySelectorAll('[data-term-log] > span:not(:last-child)')].map((l) => Math.round(l.getBoundingClientRect().height / parseFloat(getComputedStyle(l).lineHeight)))`)))
  }
  check('comms: on a 360px phone every typed line fits on one line', phone.length === 16 && phone.every((n) => n === 1), JSON.stringify(phone))
})

// ---------- Gig archive: the shard rack, page emitter and conduits (v2 spec V6a, V6f): Task 5 ----------
const RACK = `[...document.querySelectorAll('#projects [data-shard]')]`
const TRACE_PATHS = `[...document.querySelectorAll('#projects [data-traces] path:not([data-packet])')]`
/** Per shard: where its port sits (bay coordinates) beside where its trace starts, and where the last trace ends beside the emitter. */
const traceGeometry = `(() => {
  const bay = document.querySelector('#projects [data-rack]').getBoundingClientRect()
  const core = document.querySelector('#projects [data-emitter-core]').getBoundingClientRect()
  const ends = ${TRACE_PATHS}.map((p) => { const t = p.getAttribute('d').trim().split(/\\s+/); return { sx: +t[1], sy: +t[2], ex: +t.at(-2), ey: +t.at(-1) } })
  const ports = ${RACK}.map((s) => { const r = s.querySelector('[aria-hidden="true"]:last-child').getBoundingClientRect(); return { x: r.left + r.width / 2 - bay.left, y: r.top + r.height / 2 - bay.top } })
  const emitter = { x: core.left + core.width / 2 - bay.left, y: core.top + core.height / 2 - bay.top }
  return { count: ends.length, ports: ports.length, startOff: Math.max(0, ...ends.map((e, i) => Math.hypot(e.sx - ports[i].x, e.sy - ports[i].y))), endOff: Math.max(0, ...ends.map((e) => Math.hypot(e.ex - emitter.x, e.ey - emitter.y))), paths: ${TRACE_PATHS}.map((p) => p.getAttribute('d')).join('|') }
})()`
const FIT = `(() => ({ page: document.documentElement.scrollWidth - innerWidth, bay: (() => { const e = document.querySelector('#projects [data-rack]'); return e.scrollWidth - e.clientWidth })(), overflowing: [...document.querySelectorAll('#projects *')].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1) && !el.closest('svg') && getComputedStyle(el).position !== 'absolute' }).length }))()`
const hoverAt = async (selector) => {
  // The page may still be gliding from an earlier focus scroll: let it land before aiming.
  await b.evaluate(SHOW(`document.querySelector('${selector}')`))
  await b.evaluate(STILL)
  const r = await b.evaluate(`(() => { const r = document.querySelector('${selector}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y, pointerType: 'mouse' })
}

groups.set('archive', async () => {
  await open()
  // V6a: the closed rack is shown at load, and nothing opens or previews by itself.
  const start = await b.evaluate(`(() => ({
    shards: ${RACK}.length, tags: [...new Set(${RACK}.map((s) => s.tagName))].join(), dialogs: [...document.querySelectorAll('dialog')].filter((d) => d.open).length,
    lit: document.querySelectorAll('#projects [data-lit]').length, previewImgs: document.querySelectorAll('#projects [data-preview] img').length,
    names: ${RACK}.map((s) => s.innerText.replace(/\\s+/g, ' ').trim()),
  }))()`)
  check('archive: the closed rack shows every project as a button, with nothing open, lit or previewed', start.shards === projects.length && start.tags === 'BUTTON' && start.dialogs === 0 && start.lit === 0 && start.previewImgs === 0, JSON.stringify(start))
  check('archive: each shard shows GIG nn, its title, and the themed + plain status (visible label in its name)', start.names.every((n, i) => n.startsWith(`GIG ${String(i + 1).padStart(2, '0')} `) && n.toLowerCase().includes(projects[i].title.toLowerCase()) && / · (completed|in progress|planned)$/i.test(n)), JSON.stringify(start.names))
  const geometry = await b.evaluate(traceGeometry)
  check('archive: one trace per shard, each starting at its port and ending at the emitter', geometry.count === projects.length && geometry.ports === projects.length && geometry.startOff < 1.5 && geometry.endOff < 1.5, JSON.stringify(geometry))

  // The emitter's four readouts (shards and sites, emitter state, ports, the caption) never overlap one another at any width the line shows,
  // and the caption stays left of the node line.
  const readouts = {}
  for (const width of [900, 960, 1024, 1280]) {
    await open({ width, height: 900, hash: '#projects' })
    readouts[width] = await b.evaluate(`(() => {
      const boxes = [...document.querySelectorAll('#projects [data-emitter] > span')].map((el) => { const q = el.getBoundingClientRect(); return { t: el.textContent.trim().slice(0, 12), l: q.left, r: q.right, tp: q.top, b: q.bottom } })
      const hit = []
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], c = boxes[j]; if (a.l < c.r && c.l < a.r && a.tp < c.b && c.tp < a.b) hit.push(a.t + ' x ' + c.t) }
      const line = ${rail}.closest('[data-node-line]').getBoundingClientRect(), cap = boxes.find((x) => x.t.startsWith('Pick'))
      return { n: boxes.length, hit, capRight: Math.round(cap.r), lineLeft: Math.round(line.left) }
    })()`)
  }
  check('archive: the emitter readouts do not overlap and the caption stays left of the node line, 900 to 1280 wide', Object.values(readouts).every((x) => x.n === 4 && x.hit.length === 0 && x.capRight < x.lineLeft), JSON.stringify(readouts))
  await open()

  // ↑ and ↓ move between shards (wrapping); Home and End jump.
  await b.evaluate(`(() => { document.activeElement?.blur(); ${RACK}[0].focus() })()`)
  await b.key('Shift', 16)
  const at = () => b.evaluate(`${RACK}.indexOf(document.activeElement)`)
  await b.key('ArrowDown', 40)
  const down = await at()
  await b.key('ArrowUp', 38)
  const up = await at()
  await b.key('ArrowUp', 38)
  const wrapUp = await at()
  await b.key('ArrowDown', 40)
  const wrapDown = await at()
  await b.key('End', 35)
  const end = await at()
  await b.key('Home', 36)
  const home = await at()
  check('archive: ↓ and ↑ move between shards and wrap; End and Home jump', down === 1 && up === 0 && wrapUp === projects.length - 1 && wrapDown === 0 && end === projects.length - 1 && home === 0, JSON.stringify({ down, up, wrapUp, wrapDown, end, home }))

  // Focus lights that shard's trace and shows a ghost preview, hidden from assistive technology.
  await b.evaluate(`${RACK}[2].focus()`)
  const focus = await b.evaluate(`(async () => {
    await new Promise((r) => setTimeout(r, 120))
    const lit = ${TRACE_PATHS}.map((p, i) => p.hasAttribute('data-lit') ? i : -1).filter((i) => i >= 0)
    const img = document.querySelector('#projects [data-preview] img'), box = document.querySelector('#projects [data-preview]')
    return { lit, shardLit: ${RACK}.map((s, i) => s.hasAttribute('data-lit') ? i : -1).filter((i) => i >= 0), hidden: !!img?.closest('[aria-hidden="true"]') && box.getAttribute('aria-hidden') === 'true', alt: img?.getAttribute('alt'), src: img?.getAttribute('src'), label: box.textContent.trim() }
  })()`)
  check('archive: focusing a shard lights its trace and shows an aria-hidden ghost preview of its screenshot', JSON.stringify(focus.lit) === '[2]' && JSON.stringify(focus.shardLit) === '[2]' && focus.hidden && focus.alt === '' && focus.src === projects[2].screenshots[0].src && focus.label.includes('GIG 03'), JSON.stringify(focus))
  // Hover (a mouse) does the same, and moves with the pointer.
  await b.evaluate(`document.activeElement.blur()`)
  // Start off the shard: a pointer already resting on it would never enter it.
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 })
  await hoverAt(`#projects [data-shard="${projects[1].slug}"]`)
  await b.waitFor(`${TRACE_PATHS}[1]?.hasAttribute('data-lit')`, 2000)
  const hover = await b.evaluate(`(async () => {
    return { lit: ${TRACE_PATHS}.map((p, i) => p.hasAttribute('data-lit') ? i : -1).filter((i) => i >= 0), src: document.querySelector('#projects [data-preview] img')?.getAttribute('src') }
  })()`)
  check('archive: hovering a shard lights its trace and previews it', JSON.stringify(hover.lit) === '[1]' && hover.src === projects[1].screenshots[0].src, JSON.stringify(hover))

  // Review Focus 5: after a resize the traces redraw to the new port positions.
  await open({ width: 1280, height: 800 })
  const before = await b.evaluate(traceGeometry)
  await b.size(1000, 800, false)
  await b.waitFor(`(() => { const e = document.querySelector('#projects [data-rack]'); return !!e && Math.round(e.getBoundingClientRect().width) < 1000 })()`)
  await b.evaluate(SETTLE)
  const after = await b.evaluate(traceGeometry)
  check('archive: after a resize the traces redraw to the new port and emitter positions', before.paths !== after.paths && after.count === projects.length && after.startOff < 1.5 && after.endOff < 1.5, JSON.stringify({ before: before.paths, after }))

  // Fits at both widths, and the emitter sits above the rack on a phone.
  await open({ width: 1280, height: 800 })
  const fit1280 = await b.evaluate(FIT)
  await open({ width: 375, height: 800, mobile: true })
  const phone = await b.evaluate(`(() => {
    const dock = document.querySelector('#projects [data-emitter]').getBoundingClientRect(), first = ${RACK}[0].getBoundingClientRect()
    return { ...${FIT}, dockBottom: Math.round(dock.bottom), firstTop: Math.round(first.top), traces: ${TRACE_PATHS}.length }
  })()`)
  check('archive: fits at 1280 and 375 with no overflow', fit1280.page <= 0 && fit1280.bay <= 0 && fit1280.overflowing === 0 && phone.page <= 0 && phone.bay <= 0 && phone.overflowing === 0, JSON.stringify({ fit1280, phone }))
  check('archive: at 375 the emitter sits above the rack and the side traces are dropped', phone.dockBottom <= phone.firstTop + 1 && phone.traces === 0, JSON.stringify(phone))

  // A font swap or padding change moves the ports without resizing the bay: the traces follow.
  await open()
  const restyled = await b.evaluate(`(async () => {
    const before = ${traceGeometry}.paths
    const style = document.createElement('style')
    style.textContent = '#projects [data-shard] { padding-top: 2.25rem !important; font-size: 1.4rem !important }'
    document.head.append(style)
    await new Promise((r) => setTimeout(r, 400))
    const now = ${traceGeometry}
    return { moved: before !== now.paths, startOff: now.startOff, endOff: now.endOff }
  })()`)
  check('archive: after a style change moves the ports, the traces still start on them (within 1.5px)', restyled.moved && restyled.startOff < 1.5 && restyled.endOff < 1.5, JSON.stringify(restyled))

  // The lit pose never moves the port: hovering or focusing keeps the trace on it.
  await open()
  await b.evaluate(`${RACK}[1].focus()`)
  await b.evaluate(`new Promise((r) => setTimeout(r, 350))`)
  await b.evaluate(until("document.querySelector('[data-rack]').dataset.phase === 'done'", 3000)) // the entrance (V16) slides the rack in as focus scrolls it into view
  const litFocus = await b.evaluate(`({ ...${traceGeometry}, lit: ${TRACE_PATHS}.filter((p) => p.hasAttribute('data-lit')).length })`)
  await b.evaluate(`document.activeElement.blur()`)
  await hoverAt(`#projects [data-shard="${projects[2].slug}"]`)
  await b.evaluate(`new Promise((r) => setTimeout(r, 350))`)
  const litHover = await b.evaluate(`({ ...${traceGeometry}, lit: ${TRACE_PATHS}.filter((p) => p.hasAttribute('data-lit')).length })`)
  check('archive: a lit trace (focus or hover) still starts within 1.5px of its port', litFocus.lit === 1 && litFocus.startOff < 1.5 && litHover.lit === 1 && litHover.startOff < 1.5, JSON.stringify({ litFocus: litFocus.startOff, litHover: litHover.startOff }))

  // Contrast: shard ID and status tag over the shard fill, readouts over the carbon panel (worst case), all at 4.5:1.
  const contrast = await b.evaluate(`(() => {
    const rgba = (c) => { const n = c.match(/[\\d.]+/g).map(Number), k = c.startsWith('color(') ? 255 : 1; return [n[0] * k, n[1] * k, n[2] * k, n[3] ?? 1] }
    const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]))
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
    const ratio = (fg, bg) => { const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x); return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100 }
    // The shard fill is darkest-to-lightest cyan wash over near-black; take the lighter, cyan-washed end.
    const shardBg = over([0, 240, 255, 0.1], [5, 9, 12]), carbon = [16, 20, 24]
    const sh = document.querySelector('#projects [data-shard]')
    const id = sh.querySelector('span:nth-of-type(2)'), tag = sh.querySelector('[data-status]')
    const tagBg = over(rgba(getComputedStyle(tag).backgroundColor), shardBg)
    const out = { id: ratio(rgba(getComputedStyle(id).color), shardBg), tag: ratio(rgba(getComputedStyle(tag).color), tagBg) }
    const active = document.querySelector('#projects [data-status="in-progress"]')
    if (active) out.tagActive = ratio(rgba(getComputedStyle(active).color), over(rgba(getComputedStyle(active).backgroundColor), shardBg))
    const readouts = [...document.querySelectorAll('#projects [data-emitter] > span')]
    out.readouts = readouts.map((r) => ratio(rgba(getComputedStyle(r).color), carbon))
    return out
  })()`)
  check('archive: shard ID, status tags and emitter readouts have at least 4.5:1 contrast', contrast.id >= 4.5 && contrast.tag >= 4.5 && (contrast.tagActive ?? 5) >= 4.5 && contrast.readouts.length > 0 && contrast.readouts.every((x) => x >= 4.5), JSON.stringify(contrast))

  // Plain words beside the themed ones.
  const plain = await b.evaluate(`({ label: document.querySelector('#projects ol[aria-label]').getAttribute('aria-label'), hint: document.querySelector('#projects [data-emitter]').textContent })`)
  check('archive: the rack label and the emitter hint name "projects" beside the themed words', /projects/i.test(plain.label) && /project/i.test(plain.hint), JSON.stringify(plain))

  // Task 6: cartridge shards. Chamfer 14/6, alpha 0.88 or more, a contact-pin strip, and the lit glow as a drop-shadow on the li.
  await open({ width: 1280, height: 800 })
  const cart = async () => b.evaluate(`(() => {
    const s = ${RACK}[1], li = s.closest('li'), cs = getComputedStyle(s), pin = getComputedStyle(li, '::after')
    const probe = (c) => { const p = document.createElement('i'); p.style.color = c; document.body.append(p); const v = getComputedStyle(p).color; p.remove(); return v }
    const alpha = (c) => { const n = c.match(/[\\d.]+/g).map(Number); return n.length > 3 ? n[3] : 1 }
    return { chamfer: s.hasAttribute('data-cp-chamfer'), a: cs.getPropertyValue('--cp-notch-a').trim(), b: cs.getPropertyValue('--cp-notch-b').trim(), clip: cs.clipPath !== 'none', alpha: alpha(cs.backgroundColor), shadow: cs.boxShadow, filter: getComputedStyle(li).filter,
      pin: { img: pin.backgroundImage.replace(/\\s+/g, ' '), content: pin.content }, steel: probe('var(--cp-border-control)'), data: probe('var(--cp-data)') }
  })()`)
  const rest = await cart()
  await b.evaluate(`${RACK}[1].focus()`)
  await b.evaluate('new Promise((r) => setTimeout(r, 300))')
  const lit = await cart()
  check('archive shards: chamfered 14/6 with a background alpha of 0.88 or more', rest.chamfer && rest.a === '14px' && rest.b === '6px' && rest.clip && rest.alpha >= 0.88, JSON.stringify(rest))
  check('archive shards: a right-edge pin strip (3px on, 3px off) in steel at rest and --cp-data when lit', /repeating-linear-gradient/.test(rest.pin.img) && rest.pin.img.includes(rest.steel) && !rest.pin.img.includes(rest.data) && lit.pin.img.includes(lit.data) && /3px/.test(rest.pin.img) && /6px/.test(rest.pin.img), JSON.stringify({ rest: rest.pin, lit: lit.pin, steel: rest.steel, data: rest.data }))
  check('archive shards: the lit glow is a drop-shadow on the li, with no box-shadow glow on the clipped shard', rest.filter === 'none' && /drop-shadow/.test(lit.filter) && !/rgba?\(0, 240, 255, 0\.[3-9]/.test(lit.shadow), JSON.stringify({ restFilter: rest.filter, litFilter: lit.filter, shadow: lit.shadow }))

  // The emitter preview: larger, the project's real screenshot, and nothing around it moves.
  await open({ width: 1280, height: 800 })
  const frame = `(() => ({ rack: ${RACK}.map((s) => { const r = s.closest('li').getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map((v) => Math.round(v * 10) / 10).join() }).join('|'), dock: (() => { const r = document.querySelector('#projects [data-emitter]').getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map((v) => Math.round(v * 10) / 10).join() })(), page: document.documentElement.scrollHeight }))()`
  const calmFrame = await b.evaluate(frame)
  await b.evaluate(`${RACK}[3].focus()`)
  await b.evaluate('new Promise((r) => setTimeout(r, 500))')
  const primedFrame = await b.evaluate(frame)
  const big = await b.evaluate(`(() => { const i = document.querySelector('#projects [data-preview] img'), r = i.getBoundingClientRect(); return { src: i.getAttribute('src'), w: Math.round(r.width), loaded: i.complete && i.naturalWidth > 0 } })()`)
  check('archive preview: focusing a shard shows a larger emitter preview (360px or wider) of that project’s real screenshot, with no layout shift', big.src === projects[3].screenshots[0].src && big.w >= 360 && big.loaded && [...calmFrame.rack.split(/[,|]/), ...calmFrame.dock.split(',')].every((v, i) => Math.abs(v - [...primedFrame.rack.split(/[,|]/), ...primedFrame.dock.split(',')][i]) <= 0.5) && calmFrame.page === primedFrame.page, JSON.stringify({ big, calmFrame, primedFrame }))

  // The link: the lit trace draws itself once per open (stroke-dashoffset).
  const drawn = []
  for (let n = 0; n < 2; n++) {
    drawn.push(await b.evaluate(`(async () => { ${RACK}[2].click(); await ${until(`${VIEWER}.open`)}
      const mine = () => document.getAnimations().filter((a) => a.effect?.target?.matches?.('[data-traces] path:not([data-packet])') && a.effect.getKeyframes().some((k) => k.strokeDashoffset !== undefined))
      const during = mine().map((a) => a.effect.target.hasAttribute('data-lit'))
      await new Promise((r) => setTimeout(r, 1500)); const after = mine().length
      ${VIEWER}.querySelector('[aria-roledescription="carousel"]').click(); await ${SETTLE}; return { during, after } })()`))
  }
  check('archive link: the trace from the rack to the emitter draws once per open with stroke-dashoffset', drawn.every((d) => d.during.length === 1 && d.during[0] === true && d.after === 0), JSON.stringify(drawn))

  // Reduced motion: no packet, no flare, no preview flicker, and the lit shard keeps its pose.
  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open()
  const still = await b.evaluate(`(async () => {
    const shard = ${RACK}[2], pose = () => getComputedStyle(shard).transform
    const rest = pose()
    shard.focus()
    await new Promise((r) => setTimeout(r, 300))
    const lit = pose()
    // Read the preview while the shard is primed: opening the viewer moves focus away and clears it.
    const flicker = document.querySelector('#projects [data-preview] > div')
    const flickerName = flicker ? getComputedStyle(flicker).animationName : null
    shard.click()
    await new Promise((r) => setTimeout(r, 100))
    // The click now opens the viewer and moves focus into it, so the shard and the dialog start reduced motion's
    // instant (0.01ms) transitions; anything longer would be motion.
    const running = document.getAnimations().filter((a) => a.effect?.target?.closest?.('#projects') && a.effect.getTiming().duration > 1).map((a) => a.animationName || a.constructor.name)
    return { rest, lit, running, flicker: flickerName }
  })()`)
  check('reduced motion: no packet, no flare, no flicker, and the lit shard keeps its pose', still.rest === still.lit && still.running.length === 0 && still.flicker === 'none', JSON.stringify(still))

  // Forced colors: plain borders, no decorative layers, readable text.
  await b.media([{ name: 'forced-colors', value: 'active' }])
  await open()
  const forced = await b.evaluate(`(() => {
    const sh = document.querySelector('#projects [data-shard]'), probe = (c) => { const p = document.createElement('i'); p.style.color = c; document.body.append(p); const v = getComputedStyle(p).color; p.remove(); return v }
    const cs = getComputedStyle(sh), tick = sh.querySelector('i'), port = sh.querySelector('[aria-hidden="true"]:last-child')
    return { border: cs.borderTopColor === probe('ButtonText'), fill: cs.backgroundImage === 'none', shadow: cs.boxShadow === 'none', before: getComputedStyle(sh, '::before').display, tick: getComputedStyle(tick.parentElement).display, port: getComputedStyle(port).display,
      emitter: getComputedStyle(document.querySelector('#projects [data-emitter] [data-emitter-core]').parentElement).display, text: cs.color === probe('ButtonText') }
  })()`)
  check('forced colors: shards are plain bordered ButtonText, with no ticks, port, grain or emitter layers', forced.border && forced.fill && forced.shadow && forced.before === 'none' && forced.tick === 'none' && forced.port === 'none' && forced.emitter === 'none' && forced.text, JSON.stringify(forced))
  await b.media([])

  // Review Focus 6: nothing is sized for 4. A 7-project list (the real four plus three copies) serves from the dev server.
  const source = await (await fetch(`${ORIGIN}/src/content/projects.ts`)).text()
  const extended = source + `\n;(() => { const base = projects.slice(0, 3); base.forEach((p, i) => projects.push({ ...p, slug: p.slug + '-copy', title: p.title + ' Copy ' + (i + 1) })) })()\n`
  const stopFixture = b.onEvent((m) => {
    if (m.method !== 'Fetch.requestPaused') return
    const { requestId, request } = m.params
    if (/\/src\/content\/projects\.ts/.test(request.url)) b.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }, { name: 'Cache-Control', value: 'no-store' }], body: Buffer.from(extended).toString('base64') })
    else b.send('Fetch.continueRequest', { requestId })
  })
  await b.send('Network.enable')
  await b.send('Network.setCacheDisabled', { cacheDisabled: true })
  await b.send('Fetch.enable', { patterns: [{ urlPattern: '*/src/content/projects.ts*', requestStage: 'Request' }] })
  const fixtureAt = async (width, mobile) => {
    await open({ width, height: 800, mobile })
    await b.evaluate(SETTLE)
    return b.evaluate(`(() => ({ ...${traceGeometry}, ids: ${RACK}.map((s) => s.querySelector('span:nth-of-type(2)')?.textContent ?? s.innerText.match(/GIG \\d+/)?.[0]), fit: ${FIT} }))()`)
  }
  const wide7 = await fixtureAt(1280, false)
  const ids = Array.from({ length: 7 }, (_, i) => `GIG 0${i + 1}`)
  check('archive (7 projects): shards numbered GIG 01–07, seven traces, rack and emitter fit at 1280', JSON.stringify(wide7.ids) === JSON.stringify(ids) && wide7.count === 7 && wide7.startOff < 1.5 && wide7.endOff < 1.5 && wide7.fit.page <= 0 && wide7.fit.bay <= 0 && wide7.fit.overflowing === 0, JSON.stringify(wide7))
  const phone7 = await fixtureAt(375, true)
  check('archive (7 projects): seven shards fit at 375', JSON.stringify(phone7.ids) === JSON.stringify(ids) && phone7.fit.page <= 0 && phone7.fit.bay <= 0 && phone7.fit.overflowing === 0, JSON.stringify(phone7))
  stopFixture()
  await b.send('Fetch.disable')
  await b.send('Network.setCacheDisabled', { cacheDisabled: false })
  await b.send('Network.disable')
})

// ---------- The hologram viewer (shard reader v2 spec V6c, V6e, V6h; Task 6) ----------
const VIEWER = `document.querySelector('[data-holo-viewer]')`
const vState = `(() => {
  const d = ${VIEWER}, f = d.querySelector('section[data-front]'), a = document.activeElement
  return { open: d.open, modal: d.matches(':modal'), title: d.querySelector('h2').textContent.replace(/\\s+/g, ' ').trim(), focus: a?.id || a?.dataset.shard || a?.getAttribute('aria-label') || a?.tagName,
    front: f?.getAttribute('aria-label') ?? null, count: d.querySelectorAll('section[aria-roledescription="slide"]').length, announce: d.querySelector('[data-holo-announce]').textContent }
})()`
// V24: the viewer has no button bar. These names stand for the keys, the outside click and the tabs that replaced it.
const vKeys = { 'Next panel': 'ArrowRight', 'Previous panel': 'ArrowLeft', 'Next project': 'PageDown', 'Previous project': 'PageUp' }
const vButton = (label) => label === 'Close' ? `({ click: () => ${VIEWER}.querySelector('[aria-roledescription="carousel"]').click() })`
  : vKeys[label] ? `({ click: () => ${VIEWER}.dispatchEvent(new KeyboardEvent('keydown', { key: '${vKeys[label]}', bubbles: true, cancelable: true })) })`
  : `[...${VIEWER}.querySelectorAll('[role="tab"]')].find((x) => x.getAttribute('aria-label') === '${label}')`
const vClick = (label) => b.evaluate(`(async () => { ${vButton(label)}.click(); await ${SETTLE}; return ${vState} })()`)
const openShard = (i) => b.evaluate(`(async () => { ${RACK}[${i}].click(); await ${until(`${VIEWER}.open`)}; await ${SETTLE}; return ${vState} })()`)
const vKey = async (k, code) => { await b.key(k, code); await settle(); return b.evaluate(vState) }
const mouseAt = async (x, y) => {
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  await b.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
  await b.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
  await settle()
}

groups.set('viewer', async () => {
  await open()
  // Every shard opens its own case study, and ✕ returns focus to that shard (restored from the old gig rows).
  const each = []
  for (let i = 0; i < projects.length; i++) {
    const opened = await openShard(i)
    const closed = await b.evaluate(`(async () => { ${vButton('Close')}.click(); await ${SETTLE}; return { open: ${VIEWER}.open, back: document.activeElement === ${RACK}[${i}] } })()`)
    each.push({ title: opened.title, open: opened.open, closed: !closed.open, back: closed.back })
  }
  check('viewer: every shard opens its own case study, and ✕ closes it with focus back on that shard', each.length === projects.length && each.every((x, i) => x.open && x.title === `GIG 0${i + 1} ${projects[i].title}` && x.closed && x.back), JSON.stringify(each))

  // Opening: a modal dialog, focus on the title, the page behind inert.
  let s = await openShard(0)
  const inert = await b.evaluate(`(() => { ${RACK}[1].focus(); return document.activeElement !== ${RACK}[1] })()`)
  check('viewer: a shard opens a modal dialog with focus on the title, and the page behind is inert', s.open && s.modal && s.focus === 'holo-viewer-title' && inert, JSON.stringify({ s, inert }))
  check('viewer: CareerTrack opens on Panel 1 of 5, the preview with its real alt text', s.count === 5 && s.front === 'Panel 1 of 5: Preview' && (await b.evaluate(`${VIEWER}.querySelector('section[data-front] img').alt`)) === projects[0].screenshots[0].alt, JSON.stringify(s))

  // Paging: ▸, → and ←, ◂ wrapping, and the index.
  const next = await vClick('Next panel')
  await vKey('ArrowRight', 39)
  const right = await vKey('ArrowRight', 39)
  const left = await vKey('ArrowLeft', 37)
  check('viewer: ▸ and → bring the next panel to the front, ← the previous one', next.front === 'Panel 2 of 5: What it is' && right.front === 'Panel 4 of 5: What I did' && left.front === 'Panel 3 of 5: How it works', JSON.stringify({ next: next.front, right: right.front, left: left.front }))
  await vKey('ArrowRight', 39)
  check('viewer: the live region says "Panel 4 of 5: What I did"', (await b.evaluate(vState)).announce === 'Panel 4 of 5: What I did', JSON.stringify(await b.evaluate(vState)))
  const proof = await vClick('04 What I did')
  await vClick('01 Preview')
  const wrap = await vClick('Previous panel')
  check('viewer: the index jumps to a panel, and ◂ from the first wraps to the last', proof.front === 'Panel 4 of 5: What I did' && wrap.front === 'Panel 5 of 5: Proof & limits', JSON.stringify({ proof: proof.front, wrap: wrap.front }))
  // V24: no button bar. Previous/Next project, Close, the project list and Previous/Next panel are keys, an outside click and tabs.
  const bar = await b.evaluate(`(() => ({ buttons: [...${VIEWER}.querySelectorAll('button:not([role="tab"])')].map((x) => x.getAttribute('aria-label') || x.textContent.trim()), list: !!document.getElementById('holo-viewer-projects'), named: [...${VIEWER}.querySelectorAll('[aria-label]')].map((x) => x.getAttribute('aria-label')).filter((n) => /^(previous|next|close|projects)\\b/i.test(n)) }))()`)
  check('viewer: no button bar (no Previous/Next project, Close, project list or Previous/Next panel control)', bar.buttons.length === 0 && !bar.list && bar.named.length === 0, JSON.stringify(bar))

  // Clicking a side panel (a real mouse, on a part of it no other panel covers) pulls it to the front.
  await vClick('01 Preview')
  const aim = await b.evaluate(`(() => {
    const p = [...${VIEWER}.querySelectorAll('section[aria-roledescription="slide"]:not([data-front])')].find((x) => x.getAttribute('aria-label').startsWith('Panel 2 '))
    const r = p.getBoundingClientRect()
    for (let y = r.top + 4; y < r.bottom; y += 6) for (let x = r.left + 4; x < r.right; x += 6) if (p.contains(document.elementFromPoint(x, y))) return { x, y }
    return null
  })()`)
  if (aim) await mouseAt(aim.x, aim.y)
  check('viewer: clicking a side panel brings it to the front', !!aim && (await b.evaluate(vState)).front === 'Panel 2 of 5: What it is', JSON.stringify({ aim, s: await b.evaluate(vState) }))

  // The did panel keeps the collaboration line no other panel shows.
  await vClick('04 What I did')
  const did = await b.evaluate(`${VIEWER}.querySelector('section[data-front]').innerText`)
  check('viewer: What I did shows the project collaboration line', did.includes(projects[0].collaboration), JSON.stringify(did.slice(0, 200)))
  await vClick('02 What it is')

  // Only the front panel is reachable.
  const reach = await b.evaluate(`(() => {
    const d = ${VIEWER}, side = [...d.querySelectorAll('section[aria-roledescription="slide"]:not([data-front])')], f = d.querySelector('section[data-front]')
    const link = side.flatMap((x) => [...x.querySelectorAll('a')])[0]
    link?.focus()
    const tried = document.activeElement === link
    const frontLink = f.querySelector('a'); frontLink?.focus()
    return { sideHidden: side.every((x) => x.getAttribute('aria-hidden') === 'true' && x.querySelector('[inert]')), frontOpen: !f.hasAttribute('aria-hidden') && !f.querySelector('[inert]'), sideFocus: tried, frontFocus: document.activeElement === frontLink, scroller: f.querySelector('[role="region"]')?.tabIndex === 0 && f.querySelector('[role="region"]').getAttribute('aria-label') === 'What it is' }
  })()`)
  check('viewer: only the front panel is in the tab order and the accessibility tree', reach.sideHidden && reach.frontOpen && !reach.sideFocus && reach.frontFocus && reach.scroller, JSON.stringify(reach))

  // V6h: 19px Chakra Petch body text at 4.5:1 or more on the front panel.
  await vClick('04 What I did')
  const type = await b.evaluate(`(() => {
    const p = ${VIEWER}.querySelector('section[data-front] p'), cs = getComputedStyle(p), panel = getComputedStyle(p.closest('section'))
    const rgba = (c) => { const n = c.match(/[\\d.]+/g).map(Number); return [n[0], n[1], n[2], n[3] ?? 1] }
    const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]))
    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
    // Worst case behind the panel: the page's lightest likely surface (cold white) under the dim backdrop.
    const bg = over(rgba(panel.backgroundColor), over([3, 5, 7, 0.52], [232, 241, 242]))
    const ratios = [...p.closest('section').querySelectorAll('p')].map((x) => { const [hi, lo] = [lum(rgba(getComputedStyle(x).color).slice(0, 3)), lum(bg)].sort((a, b) => b - a); return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100 })
    return { size: cs.fontSize, family: cs.fontFamily, ratios }
  })()`)
  check('viewer: front-panel body text is 19px Chakra Petch at 4.5:1 or more', type.size === '19px' && /Chakra Petch/.test(type.family) && type.ratios.length > 0 && type.ratios.every((x) => x >= 4.5), JSON.stringify(type))

  // Task 5: at most five panels per project, a 4-node pipeline with an aria-hidden packet that plays once and ends lit.
  const how = await b.evaluate(`(async () => { ${vButton('03 How it works')}.click(); await new Promise((r) => setTimeout(r, 1000))
    const f = ${VIEWER}.querySelector('section[data-front]'), packet = f.querySelector('[data-packet]')
    const mid = packet.getAnimations().length
    await new Promise((r) => setTimeout(r, 2600))
    return { nodes: f.querySelectorAll('ol[data-pipeline] > li').length, hidden: packet.getAttribute('aria-hidden'), mid, after: f.querySelectorAll('[data-pipeline] *').length && [...f.querySelectorAll('[data-pipeline] *')].flatMap((x) => x.getAnimations()).length, labels: [...f.querySelectorAll('[data-label]')].map((x) => x.textContent), scr: [...f.querySelectorAll('[data-scr]')].map((x) => x.textContent).join(''), vis: [...f.querySelectorAll('[data-label]')].map((x) => x.style.visibility).join('') } })()`)
  check('viewer: How it works shows 4 nodes, an aria-hidden packet that plays once and ends with every label shown', how.nodes === 4 && how.hidden === 'true' && how.mid === 1 && how.after === 0 && how.labels.length === 4 && how.scr === '' && how.vis === '', JSON.stringify(how))
  const counts = await b.evaluate(`(async () => { ${vButton('Close')}.click(); await ${SETTLE}; return ${JSON.stringify(projects.map((p) => p.slug))} })()`)
  const panelCounts = []
  for (let i = 0; i < counts.length; i++) {
    const st = await openShard(i)
    panelCounts.push(st.count)
    await b.evaluate(`(async () => { ${vButton('Close')}.click(); await ${SETTLE} })()`)
  }
  check('viewer: each project shows at most five panels', panelCounts.every((n) => n >= 1 && n <= 5), JSON.stringify(panelCounts))
  await openShard(0)

  // Projects: PageDown and PageUp switch (wrapping), each starting again at panel 1. A scroller keeps its own paging keys.
  await vClick('04 What I did')
  const nextP = await vClick('Next project')
  const firstP = await (async () => { for (let i = 0; i < projects.length - 2; i++) await vClick('Next project'); return vClick('Next project') })()
  const prevP = await vClick('Previous project')
  check('viewer: PageDown and PageUp switch project (wrapping), each starting at panel 1, and say so', nextP.title === `GIG 02 ${projects[1].title}` && nextP.front.startsWith('Panel 1 of ') && nextP.announce.startsWith(`${projects[1].title}. Panel 1 of `) && firstP.title === `GIG 01 ${projects[0].title}` && prevP.title.startsWith(`GIG 0${projects.length} `), JSON.stringify({ nextP, firstP: firstP.title, prevP: prevP.title }))
  const realKeys = await (async () => {
    const down = await vKey('PageDown', 34)
    const up = await vKey('PageUp', 33)
    await vClick('02 What it is')
    const inBody = await b.evaluate(`(async () => { const body = ${VIEWER}.querySelector('section[data-front] [role="region"]'); body.focus(); body.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true })); await ${SETTLE}; return ${vState} })()`)
    return { down: down.title, up: up.title, inBody: inBody.title }
  })()
  check('viewer: real PageDown and PageUp keys switch project; inside a scrolling panel they scroll it instead', realKeys.down.startsWith('GIG 01 ') && realKeys.up.startsWith(`GIG 0${projects.length} `) && realKeys.inBody.startsWith(`GIG 0${projects.length} `), JSON.stringify(realKeys))

  // Closing: Esc and the backdrop, focus back on the shown project's shard.
  const esc = await vKey('Escape', 27)
  const escBack = await b.evaluate(`document.activeElement === ${RACK}[${projects.length - 1}]`)
  await openShard(1)
  const empty = await b.evaluate(`(() => { const r = ${VIEWER}.querySelector('[aria-roledescription="carousel"]').getBoundingClientRect(); const x = r.left + 12, y = r.bottom - 12, el = document.elementFromPoint(x, y); return { x, y, empty: el.getAttribute('aria-roledescription') === 'carousel' || el.parentElement?.getAttribute('aria-roledescription') === 'carousel' } })()`)
  await mouseAt(empty.x, empty.y)
  const backdrop = await b.evaluate(`({ open: ${VIEWER}.open, back: document.activeElement === ${RACK}[1] })`)
  check('viewer: Esc and a click on the empty stage close it, with focus back on the shard', !esc.open && escBack && empty.empty && !backdrop.open && backdrop.back, JSON.stringify({ esc: esc.open, escBack, empty, backdrop }))

  // Esc, then Esc again with no click between: the browser may close the dialog without a cancel event.
  // The viewer must still tear down, return focus, and open again.
  await open()
  await openShard(0)
  await vKey('Escape', 27)
  const twice = await vKey('Escape', 27)
  const twiceBack = await b.evaluate(`document.activeElement === ${RACK}[0]`)
  const reopened = await b.evaluate(`(async () => { ${RACK}[0].click(); await ${until(`${VIEWER}.open`, 1500)}; await ${SETTLE}; return ${VIEWER}.open })()`)
  check('viewer: Esc twice in a row closes the viewer, focus returns, and the shard reopens it', !twice.open && twiceBack && reopened, JSON.stringify({ open: twice.open, twiceBack, reopened }))

  // Phone: a shallow card stack inside the screen.
  await open({ width: 375, height: 800, mobile: true })
  await openShard(0)
  await vClick('Next panel')
  const stack = await b.evaluate(`(() => {
    const all = [...${VIEWER}.querySelectorAll('section[aria-roledescription="slide"]')], f = all.find((x) => x.hasAttribute('data-front')), r = f.getBoundingClientRect()
    const byLabel = (n) => all.find((x) => x.getAttribute('aria-label').startsWith('Panel ' + n + ' '))
    return { left: Math.round(r.left), right: Math.round(r.right), next: getComputedStyle(byLabel(3)).opacity, prev: Math.round(byLabel(1).getBoundingClientRect().right), prevOpacity: getComputedStyle(byLabel(1)).opacity, overflow: document.documentElement.scrollWidth - innerWidth }
  })()`)
  check('viewer at 375: the front card fits, the next one peeks behind, the previous one waits off to the left', stack.left >= 0 && stack.right <= 375 && Number(stack.next) > 0 && Number(stack.next) < 1 && stack.prev <= 0 && stack.prevOpacity === '0' && stack.overflow <= 0, JSON.stringify(stack))

  // Reduced motion and forced colors: one flat panel.
  for (const feature of [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'forced-colors', value: 'active' }]) {
    await b.media([feature])
    await open()
    await openShard(0)
    await vClick('Next panel')
    const flat = await b.evaluate(`(() => {
      const all = [...${VIEWER}.querySelectorAll('section[aria-roledescription="slide"]')], f = all.find((x) => x.hasAttribute('data-front')), cs = getComputedStyle(f)
      const probe = document.createElement('i'); probe.style.color = 'CanvasText'; document.body.append(probe); const canvasText = getComputedStyle(probe).color; probe.remove()
      return { shown: all.filter((x) => getComputedStyle(x).display !== 'none').length, transform: cs.transform, filter: cs.filter, border: cs.borderTopColor === canvasText, front: f.getAttribute('aria-label') }
    })()`)
    const calm = await b.evaluate(`({ motes: ${VIEWER}.querySelectorAll('[data-motes]').length, cone: getComputedStyle(${VIEWER}.querySelector('[data-cone]')).display, ambient: document.getAnimations().filter((x) => ${VIEWER}.contains(x.effect?.target) && x.effect.target.closest('[data-ambient]')).length })`)
    check(`viewer (${feature.name}): no motes and no cone drift`, calm.motes === 0 && calm.cone === 'none' && calm.ambient === 0, JSON.stringify(calm))
    check(`viewer (${feature.name}): one flat panel, still paged`, flat.shown === 1 && flat.transform === 'none' && flat.filter === 'none' && flat.front === 'Panel 2 of 5: What it is' && (feature.name !== 'forced-colors' || flat.border), JSON.stringify(flat))
  }
  await b.media([])

  // ---------- V6g: one continuous open, switch and close (Task 7) ----------
  const CORE = `document.querySelector('#projects [data-emitter-core]')`
  const VCORE = `${VIEWER}.querySelector('[data-viewer-core]')`
  const center = (r) => `(() => { const r = ${r}.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`
  const stable = `${VIEWER}.querySelector('[data-link]')?.hasAttribute('data-stable')`
  // The cone's light and the motes loop on purpose (data-ambient); everything else the viewer animates ends.
  const viewerAnims = `document.getAnimations().filter((a) => ${VIEWER}.contains(a.effect?.target) && !a.effect.target.closest('[data-ambient]'))`
  const ambientAnims = `document.getAnimations().filter((a) => ${VIEWER}.contains(a.effect?.target) && a.effect.target.closest('[data-ambient]'))`
  // Samples the viewer emitter every frame until the dialog closes; resolves with the last sample and the time taken.
  const closeWatch = `new Promise((r) => { const t = performance.now(); let last = null; (function f() { if (!${VIEWER}.open) return r({ last, ms: Math.round(performance.now() - t) }); last = ${center(VCORE)}; requestAnimationFrame(f) })() })`
  await open()
  await b.evaluate(`${RACK}[1].scrollIntoView({ block: 'center', behavior: 'instant' })`)
  await b.evaluate(STILL)
  const hand = await b.evaluate(`(async () => {
    const main = document.querySelector('main'), x0 = main.getBoundingClientRect().left, w0 = document.documentElement.clientWidth, page = ${center(CORE)}
    const t = performance.now();
    ${RACK}[1].click()
    // React commits the open in a microtask; the emitter holds on the page emitter for the open's first 260 ms.
    await ${until(`${VIEWER}.open`, 200)}
    const first = ${center(VCORE)}
    // The planned end of every viewer animation the open started: the timeline itself, without the commit.
    const plan = Math.round(Math.max(...${viewerAnims}.map((a) => a.effect.getComputedTiming().endTime)))
    await ${until(stable, 3000)}
    const ms = Math.round(performance.now() - t)
    const loops = () => document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime === Infinity && !a.effect.target?.closest?.('[data-ambient]')).length
    const infinite = loops()
    await ${SETTLE}
    return { plan, off: Math.round(Math.hypot(first.x - page.x, first.y - page.y) * 10) / 10, shift: main.getBoundingClientRect().left - x0, gutter: document.documentElement.clientWidth - w0, ms, infinite,
      infiniteAfter: loops(),
      lit: ${TRACE_PATHS}.map((p) => p.hasAttribute('data-lit')).join(), focus: document.activeElement?.id, link: ${VIEWER}.querySelector('[data-link]').textContent.trim() }
  })()`)
  check('viewer motion: the viewer emitter starts on the page emitter (within 2 px), and the page does not shift sideways', hand.off <= 2 && hand.shift === 0 && hand.gutter === 0, JSON.stringify(hand))
  check('viewer motion: the open lands in about 1.4 s (1.7 s with the commit) and reads "Link stable"; no animation is infinite while open', hand.plan <= 1500 && hand.ms <= 1700 && /Link stable/.test(hand.link) && hand.infinite === 0 && hand.infiniteAfter === 0, JSON.stringify(hand))
  check('viewer motion: the open shard’s trace stays lit while focus is in the viewer', hand.lit === 'false,true,false,false' && hand.focus === 'holo-viewer-title', JSON.stringify(hand))

  // Pointer tilt: about 3.5° at most, and it stops when the pointer stops.
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 })
  const tilt = await b.evaluate(`(async () => {
    const angle = () => { const m = new DOMMatrix(getComputedStyle(${VIEWER}.querySelector('[data-plane="hud"]')).transform); return Math.round(Math.max(Math.abs(Math.asin(Math.max(-1, Math.min(1, m.m13)))), Math.abs(Math.asin(Math.max(-1, Math.min(1, m.m23))))) * 1800 / Math.PI) / 10 }
    await new Promise((r) => setTimeout(r, 700)); const a = angle(); await new Promise((r) => setTimeout(r, 300)); return { a, b: angle(), running: ${viewerAnims}.filter((x) => x.playState === 'running').length }
  })()`)
  check('viewer motion: the pointer tilts the scene by 3.5° or less, and it holds still once the pointer stops', tilt.a > 1 && tilt.a <= 3.6 && tilt.a === tilt.b && tilt.running === 0, JSON.stringify(tilt))

  // A switch starts a new assembly: the readout says so until the new panels lock in.
  const relink = await b.evaluate(`(async () => { ${vButton('Next project')}.click(); await Promise.resolve(); await new Promise((r) => setTimeout(r, 100))
    const during = ${VIEWER}.querySelector('[data-link]').textContent.trim(); await ${until(stable, 3000)}; await ${until(`!${VIEWER}.querySelector('[data-link] span').textContent`, 3000)}
    return { during, after: ${VIEWER}.querySelector('[data-link]').textContent.trim() } })()`)
  check('viewer motion: after a switch the readout says "Link acquiring" while assembling, then "Link stable"', relink.during === 'Link acquiring' && relink.after === 'Link stable', JSON.stringify(relink))
  await vClick('Previous project')

  const closed = await b.evaluate(`(async () => { const w = ${closeWatch}; ${vButton('Close')}.click(); const c = await w; await ${SETTLE}; const page = ${center(CORE)}
    return { ...c, off: Math.round(Math.hypot(c.last.x - page.x, c.last.y - page.y) * 10) / 10, back: document.activeElement === ${RACK}[1], left: ${viewerAnims}.length } })()`)
  check('viewer motion: closing glides the emitter back onto the page emitter (within 2 px), then focus returns to the shard', closed.off <= 2 && closed.back && closed.ms <= 1500 && closed.left === 0, JSON.stringify(closed))

  // Review Focus 2: Next ten times, then Esc, all during the assembly: it ends closed and consistent.
  for (const [label, shard] of [['Next panel', 0], ['Next project', 10 % projects.length]]) {
    await b.evaluate(`(async () => { ${RACK}[0].click(); await new Promise((r) => setTimeout(r, 250)); for (let i = 0; i < 10; i++) { ${vButton(label)}.click(); await new Promise((r) => setTimeout(r, 30)) } })()`)
    await b.key('Escape', 27)
    const spam = await b.evaluate(`(async () => { await ${until(`!${VIEWER}.open`, 3000)}; await ${SETTLE}; return { open: ${VIEWER}.open, panels: ${VIEWER}.querySelectorAll('section').length, anims: ${viewerAnims}.length,
      back: document.activeElement === ${RACK}[${shard}], lit: ${TRACE_PATHS}.filter((p) => p.hasAttribute('data-lit')).length, scroll: getComputedStyle(document.documentElement).overflow } })()`)
    check(`viewer motion: ${label} ten times and Esc during the assembly ends closed, with no panels or animations left and focus on the shard`, !spam.open && spam.panels === 0 && spam.anims === 0 && spam.back && spam.lit === 1 && spam.scroll !== 'hidden', JSON.stringify(spam))
  }
  const again = await openShard(0)
  check('viewer motion: after the spam the shard opens again on panel 1', again.open && again.front === 'Panel 1 of 5: Preview', JSON.stringify(again))

  // Review Focus 5: a resize while open; the close re-measures where the page emitter now is.
  await b.size(1000, 760)
  await settle()
  const resized = await b.evaluate(`(async () => { const w = ${closeWatch}; ${vButton('Close')}.click(); const c = await w; await ${SETTLE}; const page = ${center(CORE)}
    return { off: Math.round(Math.hypot(c.last.x - page.x, c.last.y - page.y) * 10) / 10 } })()`)
  check('viewer motion: after a resize while open, the close lands on the page emitter’s new place (within 2 px)', resized.off <= 2, JSON.stringify(resized))

  // Reduced motion: instant, no animation at all. Forced colors: no effect layers.
  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open()
  // The site's reduced-motion rule leaves 0.01 ms transitions (a focus outline): those are not motion.
  const moving = `${viewerAnims}.filter((a) => a.effect.getComputedTiming().duration > 1).length`
  const instant = await b.evaluate(`(async () => { ${RACK}[0].click(); await Promise.resolve(); const now = { open: ${VIEWER}.open, anims: ${moving}, link: !!${stable} }; ${vButton('Next panel')}.click(); await Promise.resolve(); now.after = ${moving}; return now })()`)
  const instantClose = await b.evaluate(`(async () => { ${vButton('Close')}.click(); await Promise.resolve(); return { open: ${VIEWER}.open, anims: ${moving} } })()`)
  check('viewer motion (reduced motion): open, panel moves and close are instant, with no animations', instant.open && instant.anims === 0 && instant.link && instant.after === 0 && !instantClose.open && instantClose.anims === 0, JSON.stringify({ instant, instantClose }))
  const flatHow = await b.evaluate(`(async () => { ${RACK}[0].click(); await ${until(`${VIEWER}.open`)}; ${vButton('03 How it works')}.click(); await new Promise((r) => setTimeout(r, 1200))
    const f = ${VIEWER}.querySelector('section[data-front]'); return { packetAnims: f.querySelector('[data-packet]').getAnimations().length, anims: [...f.querySelectorAll('[data-pipeline] *')].flatMap((x) => x.getAnimations()).length, packetOpacity: getComputedStyle(f.querySelector('[data-packet]')).opacity, nodes: f.querySelectorAll('[data-pipeline] > li').length } })()`)
  await b.evaluate(`${vButton('Close')}.click()`)
  check('viewer (reduced motion): How it works shows every node at once, with no packet and no animation', flatHow.nodes === 4 && flatHow.packetAnims === 0 && flatHow.anims === 0 && flatHow.packetOpacity === '0', JSON.stringify(flatHow))
  await b.media([{ name: 'forced-colors', value: 'active' }])
  await open()
  await openShard(0)
  const plain = await b.evaluate(`(() => { const d = ${VIEWER}, shown = (s) => [...d.querySelectorAll(s)].filter((x) => getComputedStyle(x).display !== 'none').length
    return { frames: shown('[data-frame]'), emitter: shown('[data-viewer-emitter]'), cone: shown('[data-cone]'), veil: getComputedStyle(d.querySelector('[data-veil]')).backdropFilter } })()`)
  check('viewer motion (forced colors): no frame, emitter or cone layers, and a plain veil', plain.frames === 0 && plain.emitter === 0 && plain.cone === 0 && plain.veil === 'none', JSON.stringify(plain))
  await b.media([])

  // ---------- V24: the tablist that replaced the button bar ----------
  await open()
  await openShard(0)
  const tabs = await b.evaluate(`(() => { const list = ${VIEWER}.querySelector('[role="tablist"]'), t = [...(list?.querySelectorAll('[role="tab"]') ?? [])]
    return { label: list?.getAttribute('aria-label'), names: t.map((x) => x.getAttribute('aria-label')), sel: t.map((x) => x.getAttribute('aria-selected')).join(), idx: t.map((x) => x.tabIndex).join(), small: t.filter((x) => { const r = x.getBoundingClientRect(); return r.width < 44 || r.height < 44 }).length, tag: [...new Set(t.map((x) => x.tagName))].join() } })()`)
  check('viewer tabs: a roving tablist named by every panel (01 Preview … 05 Proof & limits), each tab 44 px or more', !!tabs.label && JSON.stringify(tabs.names) === JSON.stringify(['01 Preview', '02 What it is', '03 How it works', '04 What I did', '05 Proof & limits']) && tabs.sel === 'true,false,false,false,false' && tabs.idx === '0,-1,-1,-1,-1' && tabs.small === 0, JSON.stringify(tabs))
  await b.evaluate(`${VIEWER}.querySelector('[role="tab"][aria-selected="true"]').focus()`)
  const roving = []
  for (const [k, code] of [['ArrowRight', 39], ['ArrowRight', 39], ['End', 35], ['ArrowRight', 39], ['Home', 36], ['ArrowLeft', 37]]) {
    const st = await vKey(k, code)
    roving.push({ k, front: st.front, focus: st.focus })
  }
  check('viewer tabs: arrows move the selection and the focus together, End and Home jump, both ends wrap', roving.map((x) => x.front?.slice(0, 10)).join() === 'Panel 2 of,Panel 3 of,Panel 5 of,Panel 1 of,Panel 1 of,Panel 5 of' && roving.every((x) => x.focus && /^0\d /.test(x.focus)), JSON.stringify(roving))
  const hint = await b.evaluate(`(() => { const d = ${VIEWER}, id = d.getAttribute('aria-describedby'), t = id && document.getElementById(id)?.textContent; return { id, t } })()`)
  check('viewer: the dialog is described by its keys (arrows, Page Up and Down, Esc)', /arrow/i.test(hint.t ?? '') && /page/i.test(hint.t ?? '') && /esc/i.test(hint.t ?? ''), JSON.stringify(hint))

  // Planes: rear trace -90 at 0.3, panel -40 at 0.6, HUD brackets 0 at 1; the Fresnel rim follows the tilt.
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 })
  const planes = await b.evaluate(`(async () => {
    await new Promise((r) => setTimeout(r, 900))
    const get = (n) => { const m = new DOMMatrix(getComputedStyle(${VIEWER}.querySelector('[data-plane="' + n + '"]')).transform); return { z: Math.round(m.m43), a: Math.asin(Math.max(-1, Math.min(1, m.m13))) * 180 / Math.PI } }
    const f = ${VIEWER}.querySelector('[data-fresnel]'), cs = getComputedStyle(f)
    const rear = get('rear'), panel = get('panel'), hud = get('hud')
    return { rear, panel, hud, ratios: [rear.a / hud.a, panel.a / hud.a].map((x) => Math.round(x * 100) / 100), fresnel: { img: cs.backgroundImage.replace(/\\s+/g, ' '), opacity: +cs.opacity, pe: cs.pointerEvents, hidden: f.closest('[aria-hidden="true"]') !== null } }
  })()`)
  check('viewer planes: rear trace at -90 (0.3), panels at -40 (0.6), HUD brackets at 0 (1) of the pointer tilt', planes.rear.z === -90 && planes.panel.z === -40 && planes.hud.z === 0 && Math.abs(planes.hud.a) > 1 && Math.abs(planes.ratios[0] - 0.3) < 0.06 && Math.abs(planes.ratios[1] - 0.6) < 0.06, JSON.stringify(planes))
  check('viewer fresnel: a closest-side rim gradient (transparent to 62%, cyan 0.16), aria-hidden, no clicks, brighter as the tilt grows', /radial-gradient\(closest-side/.test(planes.fresnel.img) && /62%/.test(planes.fresnel.img) && planes.fresnel.hidden && planes.fresnel.pe === 'none' && planes.fresnel.opacity > 0.2 && planes.fresnel.opacity <= 1, JSON.stringify(planes.fresnel))
  const rest = await b.evaluate(`(async () => { ${VIEWER}.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', clientX: innerWidth / 2, clientY: innerHeight / 2, bubbles: true })); await new Promise((r) => setTimeout(r, 700)); return +getComputedStyle(${VIEWER}.querySelector('[data-fresnel]')).opacity })()`)
  check('viewer fresnel: the rim is gone when the pointer sits at the center (no tilt)', rest < 0.05, JSON.stringify({ rest }))

  // Cone: two noise-masked layers counter-drift on translateY over 6s linear, opacity breathing 0.5 to 0.7 over 4s; motes while open only.
  const light = await b.evaluate(`(() => { const layers = [...${VIEWER}.querySelectorAll('[data-cone] [data-ambient]')]
    const fx = (el) => el.getAnimations().map((a) => ({ t: a.effect.getTiming(), kf: a.effect.getKeyframes() }))
    return layers.map((el) => { const all = fx(el), drift = all.find((x) => x.kf.some((k) => k.transform)), breathe = all.find((x) => x.kf.some((k) => k.opacity !== undefined))
      return { mask: /(mask|-webkit-mask)/.test(el.getAttribute('style') ?? '') || getComputedStyle(el).maskImage !== 'none', driftMs: drift?.t.duration, ease: drift?.t.easing, dir: drift ? String(drift.kf.at(-1).transform) : null, breatheMs: breathe?.t.duration, range: breathe ? breathe.kf.map((k) => +k.opacity).filter((x) => !Number.isNaN(x)).sort().join() : null } }) })()`)
  check('viewer cone: two noise-masked layers counter-drift on translateY over 6s linear, breathing opacity 0.5 to 0.7 over 4s', light.length === 2 && light.every((l) => l.mask && l.driftMs === 6000 && l.ease === 'linear' && /translateY/.test(l.dir) && l.breatheMs === 4000 && l.range === '0.5,0.7') && light[0].dir !== light[1].dir, JSON.stringify(light))
  const motes = await b.evaluate(`(() => { const m = ${VIEWER}.querySelector('[data-motes]'); return { n: m?.children.length, hidden: m?.getAttribute('aria-hidden'), ambient: m?.hasAttribute('data-ambient'), durs: [...(m?.children ?? [])].map((x) => x.getAnimations()[0]?.effect.getTiming().duration) } })()`)
  check('viewer motes: 12 on desktop, each rising for 5 to 9 s, aria-hidden', motes.n === 12 && motes.hidden === 'true' && motes.ambient && motes.durs.every((d) => d >= 5000 && d <= 9000), JSON.stringify(motes))
  const paused = await b.evaluate(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); const hid = [...${VIEWER}.querySelector('[data-motes]').children].every((x) => x.getAnimations().every((a) => a.playState === 'paused')); delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); return { hid, back: [...${VIEWER}.querySelector('[data-motes]').children].every((x) => x.getAnimations().every((a) => a.playState === 'running')) } })()`)
  check('viewer motes: they pause when the tab is hidden and run again when it returns', paused.hid && paused.back, JSON.stringify(paused))
  const gone = await b.evaluate(`(async () => { ${vButton('Close')}.click(); await ${SETTLE}; return { motes: ${VIEWER}.querySelectorAll('[data-motes]').length, ambient: ${ambientAnims}.length } })()`)
  check('viewer motes: removed with the viewer (no motes element, no looping animation left)', gone.motes === 0 && gone.ambient === 0, JSON.stringify(gone))

  // Phone: a chamfered scroll-snap strip with short visible labels and full accessible names; swipe moves panels; 6 motes.
  await open({ width: 375, height: 800, mobile: true })
  await openShard(0)
  const strip = await b.evaluate(`(() => { const l = ${VIEWER}.querySelector('[role="tablist"]'), t = [...l.querySelectorAll('[role="tab"]')], cs = getComputedStyle(l)
    return { text: t.map((x) => x.innerText.replace(/\\s+/g, ' ').trim()).join(' · '), names: t.map((x) => x.getAttribute('aria-label')).join(), snap: cs.scrollSnapType, clip: cs.clipPath !== 'none' || t.every((x) => getComputedStyle(x).clipPath !== 'none'), a: l.style.getPropertyValue('--cp-notch-a') || getComputedStyle(l).getPropertyValue('--cp-notch-a'), small: t.filter((x) => { const r = x.getBoundingClientRect(); return r.height < 44 || r.width < 44 }).length, fit: [...t].every((x) => x.getBoundingClientRect().right > 0), motes: ${VIEWER}.querySelector('[data-motes]')?.children.length, overflow: document.documentElement.scrollWidth - innerWidth } })()`)
  check('viewer at 375: tabs are a chamfered scroll-snap strip reading 01 PRV · 02 WHAT · 03 HOW · 04 DID · 05 PROOF, full accessible names, 44 px targets, 6 motes', strip.text === '01 PRV · 02 WHAT · 03 HOW · 04 DID · 05 PROOF' && strip.names.startsWith('01 Preview,02 What it is') && /x/.test(strip.snap) && strip.clip && strip.a.trim() === '8px' && strip.small === 0 && strip.motes === 6 && strip.overflow <= 0, JSON.stringify(strip))
  await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 300 }] })
  await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 304 }] })
  await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 90, y: 306 }] })
  await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await settle()
  const swiped = await b.evaluate(vState)
  check('viewer at 375: a swipe left on the stage brings the next panel to the front', swiped.front === 'Panel 2 of 5: What it is', JSON.stringify(swiped))
  await b.evaluate(`${vButton('Close')}.click()`)
  await settle()
  await open()

  // Review Focus 6: seven projects (the real four plus three copies, each missing one optional field).
  const source = await (await fetch(`${ORIGIN}/src/content/projects.ts`)).text()
  const extended = source + `\n;(() => { const [a, b, c] = projects; projects.push(
    { ...a, slug: a.slug + '-copy', title: a.title + ' Copy 1', links: { repository: a.links.repository } },
    { ...b, slug: b.slug + '-copy', title: b.title + ' Copy 2', limitations: [] },
    { ...c, slug: c.slug + '-copy', title: c.title + ' Copy 3', screenshots: [] }) })()\n`
  const stopFixture = b.onEvent((m) => {
    if (m.method !== 'Fetch.requestPaused') return
    const { requestId, request } = m.params
    if (/\/src\/content\/projects\.ts/.test(request.url)) b.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }, { name: 'Cache-Control', value: 'no-store' }], body: Buffer.from(extended).toString('base64') })
    else b.send('Fetch.continueRequest', { requestId })
  })
  await b.send('Network.enable')
  await b.send('Network.setCacheDisabled', { cacheDisabled: true })
  await b.send('Fetch.enable', { patterns: [{ urlPattern: '*/src/content/projects.ts*', requestStage: 'Request' }] })
  await open()
  await openShard(6)
  const wrapNext = await vClick('Next project')
  const wrapPrev = await vClick('Previous project')
  check('viewer (7 projects): PageDown and PageUp wrap between 07 and 01', wrapNext.title.startsWith('GIG 01 ') && wrapPrev.title.startsWith('GIG 07 '), JSON.stringify({ next: wrapNext.title, prev: wrapPrev.title }))
  const missing = []
  for (const i of [4, 5, 6]) {
    await b.evaluate(`(async () => { ${vButton('Close')}.click(); await ${SETTLE} })()`)
    await openShard(i)
    missing.push(await b.evaluate(`(() => { const d = ${VIEWER}; return {
      pages: [...d.querySelectorAll('section[aria-roledescription="slide"]')].map((x) => x.dataset.page).join(),
      index: [...d.querySelectorAll('[role="tab"] b')].map((x) => x.textContent).join(),
      empty: [...d.querySelectorAll('section[aria-roledescription="slide"]')].filter((x) => !x.querySelector('img') && x.innerText.replace(x.querySelector('header').innerText, '').trim() === '').length,
      live: [...d.querySelectorAll('section[data-page="what"] a')].map((a) => a.textContent.trim()).join('|') } })()`))
  }
  check('viewer (7 projects): no live link drops only the Live button; no screenshot skips that page; never an empty panel',
    missing[0].pages === 'img,what,how,did,proof' && !/live site/i.test(missing[0].live) && /code/i.test(missing[0].live) &&
    missing[1].pages === 'img,what,how,did,proof' && missing[1].index === '01,02,03,04,05' &&
    missing[2].pages === 'what,how,did,proof' && missing.every((x) => x.empty === 0), JSON.stringify(missing))
  stopFixture()
  await b.send('Fetch.disable')
  await b.send('Network.setCacheDisabled', { cacheDisabled: false })
  await b.send('Network.disable')
})

groups.set('cover', async () => {
  await b.send('Network.enable')
  await b.send('Network.setBlockedURLs', { urls: ['*/src/main.tsx*', '*/assets/index-*.js'] })
  await open({ gate: true, mount: false })
  // Timed on purpose: the page must still be uncovered after the pre-paint cover's safety window.
  const cover = await b.evaluate(`new Promise((r) => setTimeout(() => r({ gate: document.documentElement.dataset.gate ?? null, app: !!document.querySelector('#main'), content: getComputedStyle(document.body, '::after').content, visibility: getComputedStyle(document.body, '::after').visibility }), 1800))`)
  check('gate cover clears without React', cover.gate === 'pending' && !cover.app && (cover.content === 'none' || cover.visibility === 'hidden'), JSON.stringify(cover))
  await b.send('Network.setBlockedURLs', { urls: [] })
})

// ---------- Section photo backdrops (shard reader v2 spec 5.2, V3) ----------
const SCENES = `[...document.querySelectorAll('[data-scene]')]`
const sceneImg = (id) => `document.querySelector('[data-scene="${id}"] [data-scene-backdrop] img')`
const sceneLoaded = (id) => `(() => { const i = ${sceneImg(id)}; return !!i && i.complete && i.naturalWidth > 0 })()`

groups.set('scenes', async () => {
  await open()
  const shape = await b.evaluate(`${SCENES}.map((s) => { const d = s.querySelector(':scope > [data-scene-backdrop]'), i = d?.querySelector('img'); return { id: s.dataset.scene, hidden: d?.getAttribute('aria-hidden'), alt: i?.getAttribute('alt'), imgs: d?.querySelectorAll('img').length, behind: !!d && getComputedStyle(d).zIndex === '-1' } })`)
  // Six (V18: no hero): one per section, Identity first.
  check('scenes: six backdrops (Identity first, then the other five sections), each aria-hidden with one empty-alt photo behind the content', shape.length === 6 && shape[0].id === 'about' && shape.length === sections.length && shape.every((x, i) => x.id === sections[i].id) && shape.every((x) => x.hidden === 'true' && x.alt === '' && x.imgs === 1 && x.behind), JSON.stringify(shape))
  check("scenes: Identity's photo (the first window) is eager, the rest lazy", await b.evaluate(`${SCENES}.every((s) => s.querySelector('img').loading === (s.dataset.scene === 'about' ? 'eager' : 'lazy'))`))

  // Under 64rem only the photos in or near the viewport have loaded; scrolling brings the next in.
  // Cache off: a photo already in memory would count as loaded the moment it is asked for.
  await b.send('Network.enable')
  await b.send('Network.setCacheDisabled', { cacheDisabled: true })
  await open({ width: 600, height: 800 })
  await settle()
  const top = await b.evaluate(`({ about: ${sceneLoaded('about')}, certifications: ${sceneLoaded('certifications')}, contact: ${sceneLoaded('contact')} })`)
  check('scenes: at the top of a narrow page the first window photo is loaded and the far ones are not', top.about && !top.certifications && !top.contact, JSON.stringify(top))
  // The windows above stay stuck under the one on top (spec V13), so the far-off photo to check is below.
  await b.evaluate(`document.querySelector('header [data-node-line] a[data-node="resume"]').click(); ${until(sceneLoaded('resume'), 4000)}`)
  const bottom = await b.evaluate(`({ resume: ${sceneLoaded('resume')}, contact: ${sceneLoaded('contact')} })`)
  check('scenes: jumping to Personnel loads its photo, and a far-off one below stays unloaded', bottom.resume && !bottom.contact, JSON.stringify(bottom))
  await b.send('Network.setCacheDisabled', { cacheDisabled: false })

  // Text contrast against the rendered backdrop: collect every text box and its color, hide the content,
  // photograph the scene alone, and take the worst pixel under each box.
  const SAMPLE = (id) => `(async () => {
    const scene = document.querySelector('[data-scene="${id}"]')
    scene.scrollIntoView({ block: 'start', behavior: 'instant' })
    await ${until(sceneLoaded(id), 5000)}
    await ${SETTLE}
    const px = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    const boxes = []
    // The scene's text, and the node line's sync readout (fixed over every photo).
    const texts = []
    for (const root of [scene, document.querySelector('header [data-sync]')]) for (const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); w.nextNode();) texts.push(w.currentNode)
    for (const n of texts) {
      const el = n.parentElement
      // Screen-reader-only copies (clipped to 1 px) are not on screen, so they have no contrast to measure.
      if (!n.textContent.trim() || el.closest('[data-scene-backdrop], dialog, script, style, .visually-hidden') || !el.checkVisibility()) continue
      const range = document.createRange(); range.selectNodeContents(n)
      const q = range.getBoundingClientRect()
      if (q.width < 2 || q.height < 2) continue
      // Text on its own opaque surface (a filled button, a panel) is checked by the token tests, not against the photo.
      let onSurface = false
      for (let up = el.closest('header') ? null : el; up && up !== scene; up = up.parentElement) {
        px.clearRect(0, 0, 1, 1); px.fillStyle = getComputedStyle(up).backgroundColor; px.fillRect(0, 0, 1, 1)
        if (px.getImageData(0, 0, 1, 1).data[3] >= 230 || up.matches('[data-cp-acquire="button"]')) { onSurface = true; break }
      }
      if (onSurface) continue
      // Computed colors can be color(srgb ...) (color-mix), so let a canvas turn any of them into 0-255 rgb.
      px.fillStyle = '#000'; px.fillStyle = getComputedStyle(el).color; px.clearRect(0, 0, 1, 1); px.fillRect(0, 0, 1, 1)
      // Gradient-filled text (transparent color) has no single color to measure.
      if (px.getImageData(0, 0, 1, 1).data[3] === 0) continue
      // Alpha as rendered: the color's own alpha times the opacity of the element and every ancestor up to the scene.
      let alpha = px.getImageData(0, 0, 1, 1).data[3] / 255
      for (let up = el; up && up !== scene; up = up.parentElement) alpha *= +getComputedStyle(up).opacity
      if (alpha === 0) continue
      boxes.push({ fs: parseFloat(getComputedStyle(el).fontSize), x: q.left + scrollX, y: q.top + scrollY, w: q.width, h: q.height, a: alpha, rgb: [...px.getImageData(0, 0, 1, 1).data].slice(0, 3), text: n.textContent.trim().slice(0, 30) + ' <' + el.tagName.toLowerCase() + '.' + String(el.className).slice(0, 24) + '>' })
    }
    const s = scene.getBoundingClientRect()
    return { boxes, rect: { x: s.left + scrollX, y: s.top + scrollY, width: s.width, height: s.height } }
  })()`
  const HIDE = `(() => { const st = document.createElement('style'); st.id = '__qaHide'; st.textContent = '[data-scene] > :not([data-scene-backdrop]), header [data-node-line], header [class*=controls] { visibility: hidden !important }'; document.head.append(st) })()`
  // Photographs scene `id` with its content hidden and returns the worst contrast under its text. `inject` is HTML added to the scene first.
  // The small gray labels that sit on photos (spec 7): the identity caption, the sync readout, the emitter ports, the plain subtitles and the résumé intro line.
  const LABELS = /^(CLV-04|SYNC \d|EMT ·|Scrub the tape)|^[^<]+ <span\.[^>]*plainTitle/i
  const contrastOf = async (id, inject = '') => {
    await open({ height: 800 })
    if (inject) await b.evaluate(`document.querySelector('[data-scene="${id}"]').insertAdjacentHTML('beforeend', ${JSON.stringify(inject)})`)
    const { boxes, rect } = await b.evaluate(SAMPLE(id))
    await b.evaluate(HIDE)
    const shot = await b.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: rect.x, y: rect.y, width: rect.width, height: rect.height, scale: 1 } })
    const worst = await b.evaluate(`(async () => {
      const bmp = await createImageBitmap(await (await fetch('data:image/png;base64,${shot.data}')).blob())
      const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height
      const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(bmp, 0, 0)
      const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
      const L = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
      let min = Infinity
      const low = new Set(), labels = {}
      for (const bx of ${JSON.stringify(boxes)}) {
        const x = Math.max(0, Math.floor(bx.x - ${rect.x})), y = Math.max(0, Math.floor(bx.y - ${rect.y}))
        const w = Math.min(bmp.width - x, Math.ceil(bx.w)), h = Math.min(bmp.height - y, Math.ceil(bx.h))
        if (w < 1 || h < 1) continue
        const d = cx.getImageData(x, y, w, h).data
        for (let i = 0; i < d.length; i += 8) {
          // The text color blended onto this background pixel: a * fg + (1 - a) * bg.
          const lt = L(...bx.rgb.map((v, k) => bx.a * v + (1 - bx.a) * d[i + k]))
          const lb = L(d[i], d[i + 1], d[i + 2]), c = (Math.max(lt, lb) + 0.05) / (Math.min(lt, lb) + 0.05)
          if (c < min) min = c
          if (${LABELS}.test(bx.text)) { const k = bx.text.split(' <')[0] + ' ' + bx.fs + 'px'; labels[k] = Math.min(labels[k] ?? 99, +c.toFixed(2)) }
          if (c < 4.5 && low.size < 6) low.add(bx.text + ' ' + c.toFixed(2))
        }
      }
      return { min: +min.toFixed(2), low: [...low], boxes: ${boxes.length}, labels }
    })()`)
    await b.evaluate(`document.getElementById('__qaHide')?.remove()`)
    return worst
  }
  const labelsSeen = {}
  for (const id of ['about', 'projects', 'skills', 'resume', 'certifications', 'contact']) {
    const worst = await contrastOf(id)
    check(`scenes: ${id} text is at least 4.5:1 against its rendered backdrop`, worst.boxes > 0 && worst.min >= 4.5, JSON.stringify(worst))
    labelsSeen[id] = worst.labels
  }
  const small = Object.entries(labelsSeen).flatMap(([id, l]) => Object.entries(l).map(([k, v]) => ({ id, k, v })))
  check('scenes: the small gray labels (caption, sync, ports, subtitles, intro line) are 12 px or more and at least 4.5:1 on their photos', small.length >= 6 && small.every((x) => x.v >= 4.5 && parseFloat(x.k.split(' ').pop()) >= 12), JSON.stringify(small))
  // The check must see translucent text as it renders: cold white at 30% over the photo is far below 4.5:1.
  const caption = '<p data-qa-caption style="position:absolute;top:240px;left:40px;margin:0;color:rgb(232 241 242 / 0.3)">Translucent caption</p>'
  const faint = await contrastOf('about', caption)
  check('scenes: the contrast check catches a translucent caption', faint.min < 4.5 && faint.low.some((t) => t.startsWith('Translucent caption')), JSON.stringify(faint))

  // Pointer drift: at most 8 px for a fine pointer, none under reduced motion.
  await open()
  await mouse('mouseMoved', 1270, 790)
  await sleep(150)
  const drift = await b.evaluate(`(() => { const i = ${sceneImg('about')}; return { x: parseFloat(i.style.getPropertyValue('--scene-x')), y: parseFloat(i.style.getPropertyValue('--scene-y')) } })()`)
  check('scenes: a fine pointer drifts the photo by 1 to 8 px at most', Math.abs(drift.x) > 1 && Math.abs(drift.x) <= 8 && Math.abs(drift.y) <= 8, JSON.stringify(drift))
  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open()
  await mouse('mouseMoved', 1270, 790)
  await sleep(150)
  const still = await b.evaluate(`(() => { const i = ${sceneImg('about')}; return { x: i.style.getPropertyValue('--scene-x'), tf: getComputedStyle(i).transform } })()`)
  check('scenes: reduced motion leaves the photo still', still.x === '' && (still.tf === 'none' || still.tf === 'matrix(1, 0, 0, 1, 0, 0)'), JSON.stringify(still))

  // Forced colors: no photo, plain Canvas.
  await b.media([{ name: 'forced-colors', value: 'active' }])
  await open()
  const forced = await b.evaluate(`${SCENES}.map((s) => { const d = s.querySelector('[data-scene-backdrop]'); return { display: getComputedStyle(d).display, painted: d.getClientRects().length } })`)
  check('scenes: forced colors shows no photo', forced.length === sections.length && forced.every((x) => x.display === 'none' && x.painted === 0), JSON.stringify(forced))
  await b.media([])
})

// ---------- Loadout orbital cyber-core + skill proof panel (shard reader v2 spec V7; Task 8) ----------
groups.set('loadout', async () => {
  await open()
  await scrollToId('skills')

  const initial = await b.evaluate(`(() => {
    const root = document.querySelector('#skills [data-loadout]')
    if (!root) return null
    const sectors = [...root.querySelectorAll('[data-loadout-die] [data-sector]')].map((b) => ({
      code: b.dataset.sector,
      text: b.textContent.replace(/\\s+/g, ' ').trim(),
      pressed: b.getAttribute('aria-pressed'),
    }))
    const board = {
      skills: root.querySelectorAll('[data-loadout-board] [data-skill]').length,
      projects: [...root.querySelectorAll('[data-loadout-board] [data-project]')].map((el) => el.dataset.project),
      proof: !!root.querySelector('[data-loadout-proof]'),
    }
    return { sectors, board }
  })()`)
  const expectedPlain = ['Frontend', 'Backend', 'Databases', 'Testing & quality', 'UI/UX & responsive', 'Tools & AI']
  check(
    "loadout: six SR10 sectors in order with plain labels; the board renders Frontend's 7 skills and 4 projects from content, with no proof strip below (Clive 2026-12-05)",
    !!initial &&
      initial.sectors.length === 6 &&
      expectedPlain.every((plain, i) => initial.sectors[i].text === plain) &&
      initial.board.skills === 7 &&
      JSON.stringify(initial.board.projects) === JSON.stringify(['careertrack', 'pasa-buy', 'pedalya', 'smartfeather']) &&
      !initial.board.proof,
    JSON.stringify(initial),
  )

  // Selecting a category updates the panel (SR10 label + skills) and announces a concise summary.
  const afterSector = await b.evaluate(`(async () => {
    const root = document.querySelector('#skills [data-loadout]')
    if (!root) return null
    root.querySelector('[data-sector="DB"]').click()
    await ${SETTLE}
    return {
      readout: root.querySelector('[data-loadout-readout]')?.textContent ?? '',
      announce: root.querySelector('[data-loadout-announce]')?.textContent.trim() ?? '',
    }
  })()`)
  check(
    'loadout: selecting a category shows its SR10 label, skills, and announces a concise summary',
    !!afterSector &&
      afterSector.readout.includes('Databases') &&
      afterSector.readout.includes('Memory core') &&
      afterSector.announce.includes('Databases') &&
      afterSector.announce.includes('Memory core') &&
      afterSector.announce.length < 140,
    JSON.stringify({ announce: afterSector?.announce }),
  )

  // Selecting a skill lights its projects and traces, dims the rest, and shows the first project in the proof strip.
  const afterSkill = await b.evaluate(`(async () => {
    const root = document.querySelector('#skills [data-loadout]')
    if (!root) return null
    root.querySelector('[data-sector="FE"]').click()
    await ${SETTLE}
    root.querySelector('[data-skill="JavaScript"]')?.click()
    await ${SETTLE}
    return {
      projects: Object.fromEntries([...root.querySelectorAll('[data-project]')].map((el) => [el.dataset.project, el.dataset.state ?? 'rest'])),
      pressed: root.querySelector('[data-skill="JavaScript"]').getAttribute('aria-pressed'),
      traces: root.querySelectorAll('[data-loadout-board] path').length,
      lit: root.querySelectorAll('[data-loadout-board] path[data-lit]').length,
      announce: root.querySelector('[data-loadout-announce]')?.textContent.trim() ?? '',
    }
  })()`)
  check(
    'loadout: picking a skill lights its 3 projects and 3 traces (of 13 links), dims the other project, and announces',
    !!afterSkill &&
      afterSkill.pressed === 'true' &&
      JSON.stringify(afterSkill.projects) === JSON.stringify({ careertrack: 'dim', 'pasa-buy': 'lit', pedalya: 'lit', smartfeather: 'lit' }) &&
      afterSkill.traces === 13 &&
      afterSkill.lit === 3 &&
      afterSkill.announce.includes('JavaScript') &&
      afterSkill.announce.includes('Pedalya'),
    JSON.stringify(afterSkill),
  )

  // Picking a project lights the skills it used and shows it in the proof strip.
  const afterProject = await b.evaluate(`(async () => {
    const root = document.querySelector('#skills [data-loadout]')
    root.querySelector('[data-project="careertrack"]').click()
    await ${SETTLE}
    const btn = root.querySelector('[data-project="careertrack"]')
    const out = {
      skills: Object.fromEntries([...root.querySelectorAll('[data-skill]')].map((el) => [el.dataset.skill, el.dataset.state ?? 'rest'])),
      pressed: btn.getAttribute('aria-pressed'),
      name: btn.getAttribute('aria-label'),
      lit: root.querySelectorAll('[data-loadout-board] path[data-lit]').length,
      announce: root.querySelector('[data-loadout-announce]')?.textContent.trim() ?? '',
    }
    return out
  })()`)
  const usedByCareerTrack = ['React', 'Next.js', 'TypeScript', 'HTML & CSS', 'Tailwind CSS']
  check(
    'loadout: picking a project lights the 5 skills it used and 5 traces, names it with its skill count, and announces',
    !!afterProject &&
      afterProject.pressed === 'true' &&
      afterProject.name === 'CareerTrack, 5 skills' &&
      Object.entries(afterProject.skills).every(([name, state]) => state === (usedByCareerTrack.includes(name) ? 'lit' : 'dim')) &&
      afterProject.lit === 5 &&
      /CareerTrack: uses 5 skills/.test(afterProject.announce),
    JSON.stringify(afterProject),
  )

  // Keyboard navigation: arrow keys move between categories on the core.
  await b.evaluate(`document.querySelector('#skills [data-sector="FE"]')?.focus()`)
  await b.key('ArrowRight', 39)
  const kbd = await b.evaluate(`document.activeElement?.dataset?.sector ?? null`)
  check('loadout: arrow keys move focus across categories on the core', kbd === 'BE', String(kbd))

  // Polish round: chip counts, top-count default, core center, keyboard focus handoff.
  const polish = await b.evaluate(`(async () => {
    const root = document.querySelector('#skills [data-loadout]')
    if (!root) return null
    const out = []
    for (const code of ['FE', 'BE', 'DB', 'QA', 'UX', 'AI']) {
      root.querySelector('[data-sector="' + code + '"]').click()
      await ${SETTLE}
      const chips = [...root.querySelectorAll('[data-skill]')]
      const counts = chips.map((c) => Number((c.getAttribute('aria-label').match(/, (\\d+) project/) || [])[1]))
      const labelsOk = chips.every((c, i) => c.getAttribute('aria-label') === c.dataset.skill + ', ' + counts[i] + (counts[i] === 1 ? ' project' : ' projects') && c.querySelector('[aria-hidden="true"]')?.textContent === String(counts[i]) && c.textContent === c.dataset.skill + counts[i])
      const sorted = counts.every((n, i) => i === 0 || counts[i - 1] >= n)
      const topDefault = chips[0].getAttribute('aria-pressed') === 'true' && chips.filter((c) => c.getAttribute('aria-pressed') === 'true').length === 1
      const centerTexts = [...root.querySelectorAll('[data-loadout-die] svg text')].map((t) => t.textContent)
      out.push({ code, labelsOk, sorted, topDefault, centerTexts })
    }
    return out
  })()`)
  check(
    'loadout: every skill shows its name and count (aria-hidden count, accessible name "name, N project(s)"), sorted by count, top-count skill selected by default',
    !!polish && polish.length === 6 && polish.every((p) => p.labelsOk && p.sorted && p.topDefault),
    JSON.stringify(polish),
  )
  check(
    'loadout: core center shows the linked-project total on two short lines, no "…"',
    !!polish && polish.every((p) => p.centerTexts.length === 2 && /^\d+$/.test(p.centerTexts[0]) && /^PROJECTS?$/.test(p.centerTexts[1]) && !p.centerTexts.join('').includes('…')),
    JSON.stringify(polish?.map((p) => p.centerTexts)),
  )
  await b.evaluate(`document.querySelector('#skills [data-sector="BE"]')?.focus()`)
  await b.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' })
  await b.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await new Promise((r) => setTimeout(r, 300))
  const focusAfter = await b.evaluate(`(() => { const a = document.activeElement; return { skill: a?.dataset?.skill ?? null, first: document.querySelector('#skills [data-skill]')?.dataset.skill ?? null } })()`)
  check('loadout: selecting a category with the keyboard moves focus to the first chip', !!focusAfter.skill && focusAfter.skill === focusAfter.first, JSON.stringify(focusAfter))

  // Phone: 44px tap targets at 390px, no themed slot tag.
  await open({ width: 390, height: 800, mobile: true })
  await scrollToId('skills')
  const phoneTargets = await b.evaluate(`(() => {
    const root = document.querySelector('#skills [data-loadout]')
    const h = (sel) => [...root.querySelectorAll(sel)].map((e) => Math.round(e.getBoundingClientRect().height * 10) / 10)
    const tag = root.querySelector('[data-loadout-readout] > div > div:first-of-type span:last-child')
    return { orbs: h('[data-sector]'), chips: h('[data-skill]'), tagDisplay: tag ? getComputedStyle(tag).display : 'none' }
  })()`)
  check(
    'loadout (390): category buttons and chips are at least 44px tall',
    !!phoneTargets && phoneTargets.orbs.length === 6 && phoneTargets.orbs.every((n) => n >= 44) && phoneTargets.chips.length > 0 && phoneTargets.chips.every((n) => n >= 44),
    JSON.stringify(phoneTargets),
  )
  const phoneRows = await b.evaluate(`(async () => {
    const root = document.querySelector('#skills [data-loadout]')
    const rows = [...root.querySelectorAll('[data-skill]')]
    const first = root.querySelector('[data-skill]').closest('li')
    const out = {
      board: !!root.querySelector('[data-loadout-board]'),
      traces: root.querySelectorAll('svg path[data-lit]').length,
      rows: rows.length,
      counts: rows.map((r) => r.getAttribute('aria-label')),
      tags: [...first.querySelectorAll('[data-open-gig]')].map((x) => [x.dataset.openGig, Math.round(x.getBoundingClientRect().height)]),
      others: rows.slice(1).filter((r) => r.closest('li').querySelector('[data-open-gig]')).length,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
    root.querySelector('[data-open-gig="pedalya"]').click()
    await ${until(`document.activeElement?.dataset.shard === 'pedalya'`)}
    out.focus = document.activeElement?.dataset.shard ?? null
    return out
  })()`)
  check(
    'loadout (390): no traces, one row per skill with its count, the picked row opens 4 project tags (44px) and each is an Open gig jump, no overflow',
    !!phoneRows && !phoneRows.board && phoneRows.traces === 0 && phoneRows.rows === 7 && phoneRows.counts[0] === 'HTML & CSS, 4 projects' &&
      phoneRows.tags.length === 4 && phoneRows.tags.every(([, h]) => h >= 44) && phoneRows.others === 0 && phoneRows.overflow <= 0 && phoneRows.focus === 'pedalya',
    JSON.stringify(phoneRows),
  )

  // Desktop and tablet widths: the board fits, every link has a trace, targets are 44px, and a pick draws in (not with reduced motion).
  for (const width of [1280, 900]) {
    await open({ width, height: 800 })
    await scrollToId('skills')
    const fit = await b.evaluate(`(async () => {
      const root = document.querySelector('#skills [data-loadout]')
      const body = root.querySelector('[data-loadout-readout]')
      root.querySelector('[data-skill="JavaScript"]').click()
      await ${SETTLE}
      const lit = root.querySelector('[data-loadout-board] path[data-lit]')
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        bodyOver: body.scrollWidth - body.clientWidth,
        traces: root.querySelectorAll('[data-loadout-board] path').length,
        projects: [...root.querySelectorAll('[data-project]')].map((e) => Math.round(e.getBoundingClientRect().height)),
        draw: lit ? getComputedStyle(lit).animationName : null,
      }
    })()`)
    check(
      `loadout (${width}): no horizontal overflow, 13 traces, project targets are at least 44px, a pick draws in`,
      fit.overflow <= 0 && fit.bodyOver <= 1 && fit.traces === 13 && fit.projects.length === 4 && fit.projects.every((n) => n >= 44) && /traceDraw/.test(fit.draw ?? ''),
      JSON.stringify(fit),
    )
  }
  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open()
  await scrollToId('skills')
  const still = await b.evaluate(`(async () => {
    document.querySelector('#skills [data-skill="JavaScript"]').click()
    await ${SETTLE}
    const lit = document.querySelector('#skills [data-loadout-board] path[data-lit]')
    return { name: getComputedStyle(lit).animationName, running: lit.getAnimations().length }
  })()`)
  check('loadout: reduced motion has no trace draw-in', still.name === 'none' && still.running === 0, JSON.stringify(still))
  await b.media([])
  await open()
  await scrollToId('skills')

  // Forced colors: decorative SVG core is hidden.
  await b.media([{ name: 'forced-colors', value: 'active' }])
  await open()
  await scrollToId('skills')
  const forced = await b.evaluate(`(() => {
    const root = document.querySelector('#skills [data-loadout]')
    if (!root) return null
    const svg = root.querySelector('[data-loadout-die] svg')
    const lit = root.querySelector('[data-loadout-board] path[data-lit]')
    return { rigSvg: svg ? getComputedStyle(svg).display : null, traceFilter: lit ? getComputedStyle(lit).filter : null, traceStroke: lit ? getComputedStyle(lit).stroke : null }
  })()`)
  check('loadout: forced colors hides the decorative SVG core and draws traces in system colors (no glow, not the yellow)', !!forced && forced.rigSvg === 'none' && forced.traceFilter === 'none' && !!forced.traceStroke && forced.traceStroke !== 'rgb(245, 233, 0)', JSON.stringify(forced))
  await b.media([])

  // Backdrop holds still: the photo's box must not follow the panel's height (bug 2026-12-03). At 560 px tall the
  // one-window layout is off (spec V14), so the panel still grows with its content.
  await open({ height: 560 })
  await scrollToId('skills')
  const holds = await b.evaluate(`(async () => {
    const root = document.querySelector('#skills [data-loadout]')
    const img = document.querySelector('[data-scene="skills"] [data-scene-backdrop] img')
    if (!root || !img) return null
    const sectors = [...root.querySelectorAll('[data-loadout-die] [data-sector]')]
    const measure = async (s) => {
      s.click()
      await ${SETTLE}
      const r = img.getBoundingClientRect(), sec = document.querySelector('[data-scene="skills"]').getBoundingClientRect()
      return { h: r.height, w: r.width, top: r.top - sec.top, left: r.left - sec.left, sec: sec.height, pos: getComputedStyle(img).objectPosition, panel: root.getBoundingClientRect().height }
    }
    const all = []
    for (const s of sectors) all.push(await measure(s))
    const panels = all.map((m) => m.panel)
    const lo = all[panels.indexOf(Math.min(...panels))], hi = all[panels.indexOf(Math.max(...panels))]
    return { lo, hi }
  })()`)
  check(
    'loadout: the section backdrop photo keeps its size and place when the panel height changes',
    !!holds && holds.hi.panel - holds.lo.panel > 20 && Math.abs(holds.hi.h - holds.lo.h) <= 1 && Math.abs(holds.hi.w - holds.lo.w) <= 1 && Math.abs(holds.hi.top - holds.lo.top) <= 1 && Math.abs(holds.hi.left - holds.lo.left) <= 1,
    JSON.stringify(holds),
  )

  // Review Focus 4: 10 projects and 40 skills via dev-server fixture (never shipped content).
  const projSrc = await (await fetch(`${ORIGIN}/src/content/projects.ts`)).text()
  const skillSrc = await (await fetch(`${ORIGIN}/src/content/skills.ts`)).text()
  const proj10 =
    projSrc +
    `\n;(() => { for (let n = 5; n <= 10; n++) projects.push({ ...projects[0], slug: 'sample-' + n, title: 'Sample Project ' + String(n).padStart(2, '0') }) })()\n`
  const skill40 =
    skillSrc +
    `\n;(() => {
      const extras = ['Sample UI', 'Sample Gateway', 'Sample Cache', 'Sample Contract', 'Sample Vector']
      extras.forEach((name, i) => skillGroups[i].skills.push({ name, projects: ['sample-' + (i + 5), 'sample-10'] }))
      skillGroups[0].skills[0].projects.push('pasa-buy','pedalya','smartfeather','sample-5','sample-6','sample-7','sample-8','sample-9','sample-10')
    })()\n`
  const stopFixture = b.onEvent((m) => {
    if (m.method !== 'Fetch.requestPaused') return
    const { requestId, request } = m.params
    if (/\/src\/content\/projects\.ts/.test(request.url)) {
      b.send('Fetch.fulfillRequest', {
        requestId,
        responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }, { name: 'Cache-Control', value: 'no-store' }],
        body: Buffer.from(proj10).toString('base64'),
      })
    } else if (/\/src\/content\/skills\.ts/.test(request.url)) {
      b.send('Fetch.fulfillRequest', {
        requestId,
        responseCode: 200,
        responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }, { name: 'Cache-Control', value: 'no-store' }],
        body: Buffer.from(skill40).toString('base64'),
      })
    } else {
      b.send('Fetch.continueRequest', { requestId })
    }
  })
  await b.send('Network.enable')
  await b.send('Network.setCacheDisabled', { cacheDisabled: true })
  await b.send('Fetch.enable', {
    patterns: [
      { urlPattern: '*/src/content/projects.ts*', requestStage: 'Request' },
      { urlPattern: '*/src/content/skills.ts*', requestStage: 'Request' },
    ],
  })
  try {
    await open({ width: 1280, height: 800 })
    await scrollToId('skills')
    const wide10 = await b.evaluate(`(async () => {
      const root = document.querySelector('#skills [data-loadout]')
      if (!root) return null
      const box = root.querySelector('[data-loadout-board]').getBoundingClientRect()
      const projects = [...root.querySelectorAll('[data-project]')]
      const skills = [...root.querySelectorAll('[data-skill]')]
      root.querySelector('[data-skill]').click()
      await ${SETTLE}
      return {
        projects: projects.length,
        skills: skills.length,
        traces: root.querySelectorAll('[data-loadout-board] path').length,
        lit: root.querySelectorAll('[data-loadout-board] path[data-lit]').length,
        inside: [...projects, ...skills].every((e) => { const r = e.getBoundingClientRect(); return r.left >= box.left - 1 && r.right <= box.right + 1 }),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }
    })()`)
    check(
      'loadout (10 projects, 40 skills, 1280): the board grows from content to 8 skills and 10 projects, one trace per link, the top skill lights 10, no overflow',
      !!wide10 && wide10.projects === 10 && wide10.skills === 8 && wide10.traces > 10 && wide10.lit === 10 && wide10.inside && wide10.overflow <= 0,
      JSON.stringify(wide10),
    )

    await open({ width: 375, height: 800, mobile: true })
    await scrollToId('skills')
    const phone10 = await b.evaluate(`(() => {
      const root = document.querySelector('#skills [data-loadout]')
      if (!root) return null
      return {
        rows: root.querySelectorAll('[data-skill]').length,
        tags: root.querySelectorAll('[data-open-gig]').length,
        board: !!root.querySelector('[data-loadout-board]'),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }
    })()`)
    check(
      'loadout (10 projects, 40 skills, 375): 8 rows, the picked row opens 10 project tags, no overflow',
      !!phone10 && phone10.rows === 8 && phone10.tags === 10 && !phone10.board && phone10.overflow <= 0,
      JSON.stringify(phone10),
    )
  } finally {
    stopFixture()
    await b.send('Fetch.disable')
    await b.send('Network.setCacheDisabled', { cacheDisabled: false })
    await b.send('Network.disable')
  }

  // The panel shows whole, with no inner scroll and only the board (Clive 2026-12-05). At 1280 and 1200 wide it fits one 800px
  // viewport; narrower, the window grows instead.
  for (const [width, height, side] of [[1280, 800, true], [1200, 800, true], [1024, 768, false]]) {
    await open({ width, height, hash: '#skills' })
    const whole = await b.evaluate(`(() => {
      const win = document.querySelector('#skills').closest('[data-window]').getBoundingClientRect()
      const panel = document.querySelector('[data-loadout-readout]')
      const p = panel.getBoundingClientRect()
      return {
        inside: Math.round(p.bottom - win.bottom), win: Math.round(win.height), vh: innerHeight,
        scrollers: [...panel.querySelectorAll('*')].filter((el) => ['auto', 'scroll'].includes(getComputedStyle(el).overflowY)).length,
        proof: !!panel.querySelector('[data-loadout-proof]'),
      }
    })()`)
    check(
      `loadout (${width}x${height}): the panel shows whole with no inner scroll and no proof strip${side ? ', within one viewport' : ''}`,
      whole.inside <= 0 && whole.scrollers === 0 && !whole.proof && (!side || whole.win <= whole.vh + 1),
      JSON.stringify(whole),
    )
  }
  await b.media([])
})

// ---------- Growth check (Task 12, docs/adding-content.md): a fifth project, no component edits ----------
groups.set('growth', async () => {
  // A fifth project and one skill that lists it, served from the dev server only (never shipped content).
  const projSrc = await (await fetch(`${ORIGIN}/src/content/projects.ts`)).text()
  const skillSrc = await (await fetch(`${ORIGIN}/src/content/skills.ts`)).text()
  const profSrc = await (await fetch(`${ORIGIN}/src/content/profile.ts`)).text()
  const club = profSrc + `
;profile.affiliations.push('Treasurer, Growth Club (2026 – present)')
`
  const fifth = projSrc + `\n;projects.push({ ...projects[0], slug: 'growth-sample', title: 'Growth Sample' })\n`
  const skills5 = skillSrc + `\n;skillGroups[0].skills[0].projects.push('growth-sample')\n`
  const stop = b.onEvent((m) => {
    if (m.method !== 'Fetch.requestPaused') return
    const { requestId, request } = m.params
    const body = /\/src\/content\/projects\.ts/.test(request.url) ? fifth : /\/src\/content\/skills\.ts/.test(request.url) ? skills5 : /\/src\/content\/profile\.ts/.test(request.url) ? club : null
    if (body) b.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }, { name: 'Cache-Control', value: 'no-store' }], body: Buffer.from(body).toString('base64') })
    else b.send('Fetch.continueRequest', { requestId })
  })
  await b.send('Network.enable')
  await b.send('Network.setCacheDisabled', { cacheDisabled: true })
  await b.send('Fetch.enable', { patterns: [{ urlPattern: '*/src/content/projects.ts*', requestStage: 'Request' }, { urlPattern: '*/src/content/skills.ts*', requestStage: 'Request' }, { urlPattern: '*/src/content/profile.ts*', requestStage: 'Request' }] })
  try {
    await open({ width: 1280, height: 800 })
    await scrollToId('projects')
    const rack = await b.evaluate(`(() => ({ shards: ${RACK}.length, slugs: ${RACK}.map((s) => s.dataset.shard), fit: ${FIT} }))()`)
    check('growth: the rack shows 5 shards, the fifth is the new project, nothing overflows', rack.shards === 5 && rack.slugs[4] === 'growth-sample' && rack.fit.page <= 0 && rack.fit.bay <= 0, JSON.stringify(rack))
    const opened = await b.evaluate(`(async () => { ${RACK}[4].click(); await ${until(`${VIEWER}.open`)}; await ${SETTLE}; const v = ${VIEWER}; return { open: v.open, title: v.querySelector('h2, h3')?.textContent.trim() } })()`)
    check('growth: the viewer opens the new project with its own title', opened.open && /Growth Sample/.test(opened.title ?? ''), JSON.stringify(opened))
    await b.evaluate(`${VIEWER}.close()`)
    await scrollToId('skills')
    const bus = await b.evaluate(`(async () => { document.querySelector('#skills [data-skill="React"]').click(); await ${SETTLE}; const p = document.querySelector('#skills [data-loadout] [data-project="growth-sample"]'); return { project: !!p, lit: p?.dataset.state } })()`)
    check('growth: the loadout board lists the new project and lights it for the skill that names it (React)', bus.project && bus.lit === 'lit', JSON.stringify(bus))
    await scrollToId('resume')
    const crew = await b.evaluate(`(async () => ({ want: (await import('/src/content/profile.ts')).profile.affiliations.length + 2, cards: document.querySelectorAll('[data-personnel] [data-record]').length, last: [...document.querySelectorAll('[data-personnel] [data-record]')].map((c) => c.textContent).find((t) => /Growth Club/.test(t)) ?? null, over: document.documentElement.scrollWidth - document.documentElement.clientWidth }))()`)
    // want = education + every affiliation (the fixture adds one) + "now", read from the served content.
    check('growth: a new organization in content adds a Personnel card, with no component edit', crew.cards === crew.want && /Treasurer/.test(crew.last ?? '') && crew.over <= 0, JSON.stringify(crew))
    await open({ design: 'pixel' })
    const pixel = await b.evaluate(`(() => ({ cards: document.querySelectorAll('#projects li[id^="project-"]').length, fifth: !!document.querySelector('#project-growth-sample') }))()`)
    check('growth: the Pixel page shows 5 project cards, the fifth is the new project', pixel.cards === 5 && pixel.fifth, JSON.stringify(pixel))
  } finally {
    stop()
    await b.send('Fetch.disable')
    await b.send('Network.setCacheDisabled', { cacheDisabled: false })
    await b.send('Network.disable')
  }
})

// ---------- Personnel shard (shard reader v2 spec V20) ----------
const PERSONNEL = `document.querySelector('[data-personnel]')`

groups.set('personnel', async () => {
  await open({ hash: '#resume' })
  await b.evaluate(`${SETTLE}`)
  // Expected counts and years come from content (served by the dev server), not from this script.
  const expected = await b.evaluate(`(async () => { const certs = (await import('/src/content/certifications.ts')).certifications, prof = (await import('/src/content/profile.ts')).profile; const dates = certs.filter((c) => c.published !== false && c.issued).map((c) => c.issued).concat(prof.education.years.match(/\\d{4}/)[0], prof.affiliations.map((t) => t.match(/\\d{4}/)?.[0]).filter(Boolean)).sort(); return { ticks: certs.filter((c) => c.published !== false && c.issued).length, first: +dates[0].slice(0, 4), last: +dates.at(-1).slice(0, 4) + 1, records: (await import('/src/lib/tape.ts')).tapeEntries(prof, certs).filter((e) => e.kind !== 'cert-tick'), } })()`)
  expected.dated = expected.records.filter((e) => /\d{4}/.test(e.date)).length
  expected.records = expected.records.length
  const shape = await b.evaluate(`(() => { const p = ${PERSONNEL}; return { years: [...p.querySelectorAll('[data-year]')].map((y) => +y.textContent), ticks: p.querySelectorAll('[data-mark=credential]').length, diamonds: p.querySelectorAll('[data-mark=record]').length, cards: p.querySelectorAll('[data-record]').length, ordered: p.querySelector('ol')?.tagName, hidden: p.querySelector('[data-personnel-strip]').getAttribute('aria-hidden'), note: p.querySelector(':scope > p').textContent } })()`)
  check('personnel: year labels run from the earliest year to the year after the latest date', shape.years[0] === expected.first && shape.years.at(-1) === expected.last && shape.years.length === expected.last - expected.first + 1, JSON.stringify({ shape: shape.years, expected }))
  check('personnel: one small tick per dated credential, the strip is decorative, and the note counts them', shape.ticks === expected.ticks && shape.hidden === 'true' && shape.note.includes(`are the ${expected.ticks} credentials`), JSON.stringify({ shape, expected }))
  check('personnel: one diamond per dated record', shape.diamonds === expected.dated, JSON.stringify({ shape: shape.diamonds, expected: expected.dated }))
  // Marks are rendered records first, then credentials, each in date order: x must not go backwards within a kind,
  // and every mark sits between the first and last year labels.
  const order = await b.evaluate(`(() => { const p = ${PERSONNEL}, x = (e) => parseFloat(e.style.getPropertyValue('--x')), ys = [...p.querySelectorAll('[data-year]')].map(x), ok = (k) => { const xs = [...p.querySelectorAll('[data-mark=' + k + ']')].map(x); return xs.every((v, i) => i === 0 || v >= xs[i - 1]) && xs.every((v) => v >= ys[0] && v <= ys.at(-1)) }; return { record: ok('record'), credential: ok('credential') } })()`)
  check('personnel: marks are placed by date, inside the year range', order.record && order.credential, JSON.stringify(order))
  // A fifth card (or a 13th mark) must still land before useEntrance flips to done at 1 s: the delays are capped.
  const late = await b.evaluate(`(() => { const p = ${PERSONNEL}; p.dataset.phase = 'go'; const end = (e, i) => { e.style.setProperty('--i', i); const cs = getComputedStyle(e); return parseFloat(cs.animationDelay) * 1000 + parseFloat(cs.animationDuration) * 1000 }; const r = { card: end(p.querySelector('[data-record]'), 9), mark: end(p.querySelector('[data-mark]'), 40) }; return r })()`)
  check('personnel: even with many cards or marks, the entrance ends within 1 s', late.card <= 1000 && late.mark <= 1000, JSON.stringify(late))
  await open({ hash: '#resume' })
  await b.evaluate(`${SETTLE}`)
  const link = await b.evaluate(`${PERSONNEL}.querySelector(':scope > p a')?.getAttribute('href')`)
  check('personnel: the note links to the Certifications section', link === '#certifications', String(link))
  check('personnel: one card per record, in an ordered list, with at least 16 px body text', shape.cards === expected.records && shape.ordered === 'OL' && await b.evaluate(`[...${PERSONNEL}.querySelectorAll('[data-record] p, [data-record] h3')].every((e) => parseFloat(getComputedStyle(e).fontSize) >= 16)`), JSON.stringify(shape))
  const v6 = await b.evaluate(`(async () => { const p = ${PERSONNEL}, cards = [...p.querySelectorAll('[data-record]')], cur = p.querySelector('[data-record][data-current="true"]'), delays = [...p.querySelectorAll('[data-mark]')].map((m) => parseFloat(m.style.getPropertyValue('--delay'))); cards[0]?.focus(); await new Promise((r) => requestAnimationFrame(r)); const litAfterFocus = p.querySelectorAll('[data-mark="record"][data-lit="true"]').length; cards[0]?.blur(); return { scanner: !!p.querySelector('[data-scanner]'), chamfered: cards.every((c) => c.getAttribute('data-cp-chamfer') === 'frame'), activeTag: cur?.textContent?.includes('ACTIVE') ?? false, chronoDelays: delays.every((d, i) => i === 0 || d >= delays[i - 1]), litAfterFocus } })()`)
  check('personnel (v6): scanner head, chamfered cards, ACTIVE tag on current role, chronological delays, and focus lights diamond', v6.scanner && v6.chamfered && v6.activeTag && v6.chronoDelays && v6.litAfterFocus === 1, JSON.stringify(v6))
  const fit = await b.evaluate(`(() => { const w = document.querySelector('#resume').closest('[data-window]').getBoundingClientRect(), low = Math.max(...[...document.querySelectorAll('#resume *')].map((e) => e.getBoundingClientRect().bottom)); return { win: Math.round(w.height), low: Math.round(low - w.top), vh: innerHeight, over: document.documentElement.scrollWidth - document.documentElement.clientWidth } })()`)
  check('personnel (1280x800): the section fits one window', fit.win <= fit.vh + 1 && fit.low <= fit.win && fit.over <= 0, JSON.stringify(fit))
  for (const width of [900, 390]) {
    await open({ width, height: 800, mobile: width < 600, hash: '#resume' })
    await b.evaluate(`${SETTLE}`)
    const over = await b.evaluate(`({ over: document.documentElement.scrollWidth - document.documentElement.clientWidth, cols: new Set([...${PERSONNEL}.querySelectorAll('[data-record]')].map((c) => Math.round(c.getBoundingClientRect().left))).size })`)
    check(`personnel (${width}): no horizontal overflow${width < 600 ? ' and the cards stack in one column' : ''}`, over.over <= 0 && (width >= 600 || over.cols === 1), JSON.stringify(over))
  }
})

// ---------- Holo badge wallet (shard reader v2 spec V9) ----------
const WALLET = `document.querySelector('[data-wallet]')`
const walletNow = `(() => { const w = ${WALLET}, cards = [...w.querySelectorAll('[data-wallet-card]')], cur = cards.find((c) => c.getAttribute('aria-hidden') !== 'true'); return { count: w.querySelector('[data-wallet-count]').textContent.replace(/\\s+/g, ' ').trim(), cur: cards.indexOf(cur), flipped: cur?.hasAttribute('data-flipped') ?? false, active: document.activeElement?.hasAttribute('data-wallet-verify') ? 'verify' : document.activeElement?.hasAttribute('data-wallet-fan') ? 'fan' : document.activeElement?.hasAttribute('data-wallet-front') ? 'front' : (document.activeElement?.tagName ?? ''), activeHref: document.activeElement?.getAttribute('href') ?? null, n: cards.length } })()`
const fmtDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
const byDate = [...published].sort((a, b) => (b.issued ?? '').localeCompare(a.issued ?? ''))
const pad2 = (n) => String(n).padStart(2, '0')
const mid = (n) => Math.max(0, Math.floor((n - 1) / 2))

groups.set('wallet', async () => {
  await open({ hash: '#certifications' })
  const n = published.length
  const certs = published.filter((c) => c.kind === 'certification').length
  const badges = published.filter((c) => c.kind === 'course-badge').length
  const badgeImgs = await b.evaluate(`(async () => { await new Promise((r) => setTimeout(r, 800)); const all = [...${WALLET}.querySelectorAll('[data-wallet-image]')]; return { n: all.length, bad: all.filter((x) => !(x.complete && x.naturalWidth > 0)).map((x) => x.getAttribute('src')) } })()`)
  check('wallet: every badge image is loaded once the wallet is near, including the off-screen fan cards', badgeImgs.n > 0 && badgeImgs.bad.length === 0, JSON.stringify(badgeImgs))
  const first = await b.evaluate(walletNow)
  check('wallet: it starts on the middle credential, the counter reads "MM / NN", with chips on both sides', new RegExp(`^${pad2(mid(n) + 1)} / ${pad2(n)}\\b`).test(first.count) && first.cur === mid(n) && first.n === n && first.cur > 0 && first.cur < n - 1, JSON.stringify(first))
  const filters = await b.evaluate(`[...${WALLET}.querySelectorAll('[data-wallet-filter]')].map((f) => ({ text: f.textContent.trim(), pressed: f.getAttribute('aria-pressed'), h: f.getBoundingClientRect().height }))`)
  check('wallet: the filter by kind shows a count on each button (All, Certifications, Course badges)', JSON.stringify(filters.map((f) => f.text)) === JSON.stringify([`All · ${n}`, `Certifications · ${certs}`, `Course badges · ${badges}`]) && filters[0].pressed === 'true' && filters[1].pressed === 'false', JSON.stringify(filters))
  const facts = await b.evaluate(`[...${WALLET}.querySelectorAll('[data-wallet-card]')].map((c) => c.querySelector('[data-wallet-front]').textContent)`)
  check('wallet: every front shows title, issuer and date as text, with no interaction', byDate.every((c, i) => facts[i].includes(c.name) && facts[i].includes(c.issuer) && (!c.issued || facts[i].includes(fmtDate(c.issued)))), JSON.stringify(facts.slice(0, 2)))
  const hrefs = await b.evaluate(`[...${WALLET}.querySelectorAll('[data-wallet-card]')].map((c) => { const a = c.querySelector('[data-wallet-verify]'); return a ? { href: a.getAttribute('href'), target: a.target, rel: a.rel } : null })`)
  check('wallet: every Verify link is the credential\'s real URL and opens safely in a new tab', byDate.every((c, i) => (c.verificationUrl ? hrefs[i]?.href === c.verificationUrl && hrefs[i].target === '_blank' && /noopener/.test(hrefs[i].rel) : hrefs[i] === null)), JSON.stringify(hrefs.slice(0, 2)))

  // Keyboard: arrows, Home and End on the fan.
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-fan]').focus()`)
  await b.key('ArrowRight', 39)
  const right = await b.evaluate(walletNow)
  check('wallet: ArrowRight moves to the next credential and the counter follows', right.cur === mid(n) + 1 && new RegExp(`^${pad2(mid(n) + 2)} / ${pad2(n)}\\b`).test(right.count), JSON.stringify(right))
  await b.key('End', 35)
  const end = await b.evaluate(walletNow)
  check('wallet: End jumps to the last credential', end.cur === n - 1 && new RegExp(`^${pad2(n)} / ${pad2(n)}\\b`).test(end.count), JSON.stringify(end))
  await b.key('Home', 36)
  const home = await b.evaluate(walletNow)
  check('wallet: Home jumps back to the first credential', home.cur === 0, JSON.stringify(home))

  // Enter flips, focus lands on the real Verify link; Esc flips back.
  await b.key('Enter', 13)
  const flipped = await b.evaluate(walletNow)
  check('wallet: Enter flips the credential and focus lands on its Verify link', flipped.flipped && flipped.active === 'verify' && flipped.activeHref === byDate[0].verificationUrl, JSON.stringify(flipped))
  const faces = await b.evaluate(`(() => { const c = ${WALLET}.querySelector('[data-wallet-card]:not([aria-hidden="true"])'); return { frontInert: c.querySelector('[data-wallet-front]').inert, backInert: c.querySelector('[data-wallet-back]').inert, back: c.querySelector('[data-wallet-back]').textContent } })()`)
  check('wallet: a flipped chip hides its front from the tab order and its back lists the skills and kind', faces.frontInert && !faces.backInert && byDate[0].skills.every((s) => faces.back.includes(s)), JSON.stringify(faces))
  await b.key('Escape', 27)
  const back = await b.evaluate(walletNow)
  check('wallet: Esc flips back and focus returns to the card button', !back.flipped && back.active === 'front', JSON.stringify(back))
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-fan]').focus()`)
  await b.key(' ', 32)
  const space = await b.evaluate(walletNow)
  check('wallet: Space flips too', space.flipped && space.active === 'verify', JSON.stringify(space))
  await b.key('ArrowRight', 39)
  const moved = await b.evaluate(walletNow)
  check('wallet: moving to another chip puts the flipped one back and focus on the fan', moved.cur === 1 && !moved.flipped && moved.active === 'fan' && (await b.evaluate(`[...${WALLET}.querySelectorAll('[data-wallet-card]')].filter((c) => c.hasAttribute('data-flipped')).length`)) === 0, JSON.stringify(moved))

  // Filter by kind.
  await b.evaluate(`${WALLET}.querySelectorAll('[data-wallet-filter]')[2].click()`)
  const filtered = await b.evaluate(walletNow)
  check('wallet: filtering to Course badges leaves only those and re-centers on the middle one', filtered.n === badges && filtered.cur === mid(badges) && new RegExp(`^${pad2(mid(badges) + 1)} / ${pad2(badges)}\\b`).test(filtered.count), JSON.stringify(filtered))

  // Motion: cards 220 to 350 ms ease-out; the flip turn 420 ms (spec 7.5); 3D on.
  await b.evaluate(`${WALLET}.querySelectorAll('[data-wallet-filter]')[0].click()`)
  const motion = await b.evaluate(`(() => { const c = ${WALLET}.querySelector('[data-wallet-card]'), i = c.querySelector('[data-wallet-inner]'), f = ${WALLET}.querySelector('[data-wallet-fan]'); const cs = getComputedStyle(c), is = getComputedStyle(i); return { card: cs.transitionProperty, cardMs: cs.transitionDuration, cardEase: cs.transitionTimingFunction, inner: is.transitionProperty, innerMs: is.transitionDuration, innerEase: is.transitionTimingFunction, persp: getComputedStyle(f).perspective } })()`)
  const ms = (s) => s.split(',').map((x) => parseFloat(x) * (x.includes('ms') ? 1 : 1000))
  check('wallet: cards animate only transform, opacity and the tilt rotate (220 to 400 ms, ease-out); the flip turns over 420 ms with cubic-bezier(0.45,0,0.2,1)', /^transform, opacity, rotate$/.test(motion.card) && motion.inner === 'transform' && ms(motion.cardMs).every((x) => x >= 220 && x <= 400) && /cubic-bezier\(0\.22, 1, 0\.36, 1\)/.test(motion.cardEase) && ms(motion.innerMs).every((x) => x === 420) && /cubic-bezier\(0\.45, 0, 0\.2, 1\)/.test(motion.innerEase) && motion.persp !== 'none', JSON.stringify(motion))
  // Deal (spec 7.5): forcing the entrance phase shows every card's animation ends by 980 ms, center out at a 70 ms stagger.
  const deal = await b.evaluate(`(() => { const w = ${WALLET}, prev = w.getAttribute('data-phase'); w.setAttribute('data-phase', 'go'); const cards = [...w.querySelectorAll('[data-wallet-card]')]; const t = cards.map((c) => { const a = c.getAnimations().find((x) => /deal/.test(x.animationName)); const ct = a?.effect.getComputedTiming(); return a ? { d: Math.round(ct.delay), end: Math.round(ct.endTime), ease: a.effect.getKeyframes()[0].easing } : null }); const cur = cards.findIndex((c) => c.getAttribute('aria-hidden') !== 'true'); const kf = cards[cur].getAnimations().find((x) => /deal/.test(x.animationName))?.effect.getKeyframes()[0]; w.setAttribute('data-phase', prev); cards.forEach((c) => c.getAnimations().forEach((x) => x.cancel())); return { t, cur, kf: kf && { rotate: kf.rotate, opacity: kf.opacity } } })()`)
  check('wallet: the deal starts at the front card (0 ms), then 70 ms per card in center-out order (left first), 560 ms each, all landed by 980 ms, rotate from -6deg', deal.t.every((x) => x && x.end <= 980 && x.end - x.d === 560 && /cubic-bezier\(0\.34, ?1\.35, ?0\.64, ?1\)/.test(x.ease)) && deal.t[deal.cur].d === 0 && deal.t[deal.cur - 1].d === 70 && deal.t[deal.cur + 1].d === 140 && deal.t[deal.cur - 2].d === 210 && deal.t[deal.cur + 2].d === 280 && deal.kf?.rotate === '-6deg' && deal.kf.opacity === '0', JSON.stringify(deal))
  // Flip (spec 7.5): the card lifts 40 px at 1.03, the shadow is its own layer that animates opacity only, the foil sweeps.
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-front]').click()`)
  await sleep(120)
  const lift = await b.evaluate(`(() => { const c = ${WALLET}.querySelector('[data-wallet-card]:not([aria-hidden="true"])'); const names = (el) => el.getAnimations().map((a) => ({ n: a.animationName, props: [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k)))].filter((k) => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)), kf: a.effect.getKeyframes().map((k) => ({ t: k.translate, s: k.scale })) })); const sh = c.querySelector('[class*="shadow"]'); return { inner: names(c.querySelector('[data-wallet-inner]')).filter((x) => /lift/.test(x.n)), shadow: names(sh).filter((x) => /shadow/i.test(x.n)), sheen: names(c.querySelector('[data-wallet-sheen]')).filter((x) => /sweep/.test(x.n)).length, shadowHidden: sh.getAttribute('aria-hidden') } })()`)
  check('wallet: a flip lifts the card (translateZ 40px, scale 1.03), sweeps the foil, and the separate shadow animates opacity only', lift.inner.length === 1 && lift.inner[0].kf.some((k) => /40px/.test(k.t ?? '') && k.s === '1.03') && lift.shadow.length === 1 && lift.shadow[0].props.join() === 'opacity' && lift.sheen === 1 && lift.shadowHidden === 'true', JSON.stringify(lift))
  await sleep(600)
  const turned = await b.evaluate(`getComputedStyle(${WALLET}.querySelector('[data-wallet-card]:not([aria-hidden="true"]) [data-wallet-inner]')).transform`)
  check('wallet: the flip is a 3D turn (matrix3d) in normal motion', /^matrix3d/.test(turned), turned)
  // Switch (spec 7.5): the arriving card leans 2deg; a flash (4 edge lines and a beam of at most 0.3 opacity) plays unless the switch follows within 250 ms.
  await b.evaluate(`${WALLET}.querySelectorAll('[data-wallet-filter]')[0].click()`)
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-fan]').focus()`)
  await sleep(400)
  await b.key('ArrowRight', 39)
  await sleep(60)
  const sw = await b.evaluate(`(() => { const c = ${WALLET}.querySelector('[data-wallet-card]:not([aria-hidden="true"])'), fx = c.querySelector('[data-wallet-fx]'); const lead = c.getAnimations().find((a) => /lead/i.test(a.animationName)); const beam = fx?.querySelector('b').getAnimations()[0], line = fx?.querySelector('i').getAnimations()[0]; return { lead: c.getAttribute('data-lead'), rotate: lead?.effect.getKeyframes()[0].rotate, lines: fx?.querySelectorAll('i').length, ms: line?.effect.getComputedTiming().duration, beamMs: beam?.effect.getComputedTiming().duration, beamPeak: beam && Math.max(...beam.effect.getKeyframes().map((k) => +(k.opacity ?? 0))) } })()`)
  check('wallet: a switch leans the arriving card 2deg toward its travel and plays the flash (4 lines of 60 ms) and the beam (380 ms, peak 0.3)', sw.lead === 'next' && sw.rotate === '2deg' && sw.lines === 4 && sw.ms === 60 && sw.beamMs === 380 && sw.beamPeak === 0.3, JSON.stringify(sw))
  // Held ArrowRight: 10 repeats 30 ms apart move 10 steps and flash at most once (plan review focus 3).
  await b.key('Home', 36)
  await sleep(400)
  await b.evaluate(`window.__flashes = 0; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches('[data-wallet-fx]') || n.querySelector('[data-wallet-fx]'))) window.__flashes++ }).observe(${WALLET}, { childList: true, subtree: true })`)
  for (let i = 0; i < 10; i++) { await b.key('ArrowRight', 39); await sleep(30) }
  await sleep(100)
  const held = await b.evaluate(`({ ...${walletNow}, flashes: window.__flashes })`)
  check('wallet: a held ArrowRight (10 repeats at 30 ms) moves 10 steps with at most one flash', held.cur === Math.min(10, n - 1) && held.flashes <= 1, JSON.stringify(held))
  await b.evaluate(`${WALLET}.querySelectorAll('[data-wallet-filter]')[0].click()`)
  // Tilt (spec 7.5): a fine pointer leans the card at most 6deg and moves a 200%-wide sheen by transform; leaving eases it back. No --hx repaint.
  await sleep(400)
  const wBox = await b.evaluate(`(() => { const q = ${WALLET}.querySelector('[data-wallet-card]:not([aria-hidden="true"])').getBoundingClientRect(), f = ${WALLET}.querySelector('[data-wallet-card]:not([aria-hidden="true"]) [data-wallet-front]'); return { x: q.left, y: q.top, w: q.width, h: q.height, fine: matchMedia('(hover: hover) and (pointer: fine)').matches, sheenW: f.querySelector('[data-wallet-sheen]').getBoundingClientRect().width } })()`)
  await mouse('mouseMoved', wBox.x + wBox.w * 0.95, wBox.y + wBox.h * 0.1)
  await sleep(500)
  const wTilt = await b.evaluate(`(() => { const c = ${WALLET}.querySelector('[data-wallet-card]:not([aria-hidden="true"])'), sh = c.querySelector('[data-wallet-sheen]').style.transform; const m = c.style.rotate.split(' ').map(parseFloat); return { rotate: c.style.rotate, sh, rx: m[0], ry: m[1], deg: m[3], tilting: c.hasAttribute('data-tilting'), hx: c.style.getPropertyValue('--hx') } })()`)
  await mouse('mouseMoved', wBox.x + wBox.w * 0.5, wBox.y - 200)
  await sleep(700)
  const wRest = await b.evaluate(`(() => { const c = ${WALLET}.querySelector('[data-wallet-card]:not([aria-hidden="true"])'); return { rotate: c.style.rotate, sh: c.querySelector('[data-wallet-sheen]').style.transform, tilting: c.hasAttribute('data-tilting'), dur: getComputedStyle(c).transitionDuration, prop: getComputedStyle(c).transitionProperty } })()`)
  check('wallet: a fine pointer tilts the card up to 6deg in total, shifts a 200%-wide sheen by transform (no --hx), and releasing eases back over 400 ms', wBox.fine && Math.abs(wBox.sheenW / wBox.w - 2) < 0.1 && wTilt.deg > 3 && wTilt.deg <= 6.001 && wTilt.rx > 0 && wTilt.ry > 0 && wTilt.tilting && wTilt.sh.startsWith("translateX") && !wTilt.hx && wRest.rotate === '' && wRest.sh === '' && !wRest.tilting && wRest.dur.includes("0.4s") && /rotate/.test(wRest.prop), JSON.stringify({ wBox, wTilt, wRest }))
  const chrome = await b.evaluate(`(() => { const w = ${WALLET}; const t = [...w.querySelectorAll('[data-wallet-tick]')]; const r = w.querySelector('[data-wallet-fan]').getBoundingClientRect(); return { ticks: t.length, current: t.filter((x) => x.getAttribute('aria-current') === 'true').length, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, fan: r.width } })()`)
  check('wallet: an index strip has one tick per credential, one marked current; no horizontal overflow', chrome.ticks === n && chrome.current === 1 && chrome.over <= 0, JSON.stringify(chrome))

  // The whole card is the control (no per-card flip buttons): one button per front, named and pressed.
  const ctl = await b.evaluate(`(() => { const cards = [...${WALLET}.querySelectorAll('[data-wallet-card]')]; return { extra: cards.reduce((n, c) => n + c.querySelectorAll('button:not([data-wallet-front])').length, 0), fronts: cards.filter((c) => c.querySelector('button[data-wallet-front]')).length, labels: cards.map((c) => c.querySelector('[data-wallet-front]').getAttribute('aria-label')), texts: cards.map((c) => c.querySelector('[data-wallet-front]').textContent), pressed: cards.map((c) => c.querySelector('[data-wallet-front]').getAttribute('aria-pressed')) } })()`)
  check('wallet: no flip buttons on the cards; each front is one button named by its visible text (no aria-label) with aria-pressed', ctl.extra === 0 && ctl.fronts === n && ctl.labels.every((l) => l === null) && byDate.every((c, i) => ctl.texts[i].includes(c.name) && ctl.texts[i].includes(c.issuer)) && ctl.pressed.filter((x) => x === 'true').length <= 1 && ctl.pressed.every((x) => x === 'true' || x === 'false'), JSON.stringify(ctl))
  const imgs = await b.evaluate(`[...${WALLET}.querySelectorAll('[data-wallet-card]')].map((c) => { const i = c.querySelector('[data-wallet-image]'); return { img: !!i, glyph: !!c.querySelector('[data-wallet-glyph]'), alt: i?.getAttribute('alt'), w: i?.getAttribute('width'), h: i?.getAttribute('height'), lazy: i?.getAttribute('loading'), src: i?.getAttribute('src'), size: i ? i.offsetWidth : null } })`)
  check('wallet: every card has its badge image (alt "", width and height, eager once near, 56 to 72 px) or a glyph, and each image is its own credential', imgs.every((x, i) => (byDate[i].image ? x.img && x.alt === '' && x.w && x.h && x.lazy === 'eager' && x.src === byDate[i].image && x.size >= 56 && x.size <= 72 : x.glyph)) && imgs.filter((x) => x.img).length === published.filter((c) => c.image).length, JSON.stringify(imgs.slice(0, 2)))
  check('wallet: the Azure Data Fundamentals credential is listed', byDate.some((c) => c.name === 'Microsoft Certified: Azure Data Fundamentals') && facts.some((f) => f.includes('Microsoft Certified: Azure Data Fundamentals')), '')
  const row = await b.evaluate(`(() => { const w = ${WALLET}, f = w.querySelector('[data-wallet-filter]').getBoundingClientRect(), last = [...w.querySelectorAll('[data-wallet-filter]')].at(-1).getBoundingClientRect(), a = [...w.querySelectorAll('a')].find((x) => /View all on Credly/.test(x.textContent)).getBoundingClientRect(); return { sameRow: Math.abs((f.top + f.bottom) / 2 - (a.top + a.bottom) / 2) < 30, beside: a.left >= last.right } })()`)
  check('wallet: the filter buttons and "View all on Credly" share one row, side by side', row.sameRow && row.beside, JSON.stringify(row))

  // A card click flips; a click on the real Verify link does not.
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-fan]').focus()`)
  await b.key('Home', 36)
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-front]').click()`)
  const clickFlip = await b.evaluate(walletNow)
  check('wallet: clicking the card flips it and focus lands on Verify', clickFlip.flipped && clickFlip.active === 'verify', JSON.stringify(clickFlip))
  const verifyClick = await b.evaluate(`(() => { const a = ${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-verify]'); a.addEventListener('click', (e) => e.preventDefault(), { once: true }); a.click(); return ${walletNow} })()`)
  check('wallet: clicking Verify does not flip the card back', verifyClick.flipped, JSON.stringify(verifyClick))
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-back]').click()`)
  const backClick = await b.evaluate(walletNow)
  check('wallet: clicking the back flips it to the front and focus returns to the card button', !backClick.flipped && backClick.active === 'front', JSON.stringify(backClick))

  // Review round: text on the back, centered Verify, Esc from Prev/Next, role on the back, hover brackets.
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-front]').click()`)
  await sleep(650) // the flip is 520 ms now (100 ms lift + 420 ms turn)
  const backGeo = await b.evaluate(`(() => { const c = ${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"]'), k = c.querySelector('[data-wallet-back]'), v = c.querySelector('[data-wallet-verify]'), kr = k.getBoundingClientRect(), vr = v.getBoundingClientRect(); return { dx: Math.abs((vr.left + vr.width / 2) - (kr.left + kr.width / 2)), h: vr.height, role: k.getAttribute('role'), label: k.getAttribute('aria-label'), text: k.textContent, help: document.querySelector('[data-wallet-help]')?.textContent ?? '' } })()`)
  check('wallet: the Verify link is centered on the back (within 2 px) and at least 44 px tall', backGeo.dx <= 2 && backGeo.h >= 43.5, JSON.stringify(backGeo))
  check('wallet: the back has no flip-back instruction line, and a role and a name', !/flip back/i.test(backGeo.text) && backGeo.role === 'group' && /details/i.test(backGeo.label ?? '') && backGeo.help.length < 80, JSON.stringify(backGeo))
  const hov = async (sel) => {
    const r = await b.evaluate(`(() => { const e = ${WALLET}.querySelector('${sel}'); const q = e.getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 } })()`)
    await b.evaluate('document.activeElement?.blur()')
    await mouse('mouseMoved', 5, 5)
    await sleep(80)
    const rest = await b.evaluate(`(() => { const s = getComputedStyle(${WALLET}.querySelector('${sel}'), '::before'); return { op: s.opacity, kind: ${WALLET}.querySelector('${sel}').getAttribute('data-cp-acquire') } })()`)
    await mouse('mouseMoved', r.x, r.y)
    await sleep(250)
    const over = await b.evaluate(`(() => { const s = getComputedStyle(${WALLET}.querySelector('${sel}'), '::before'); return { op: s.opacity, mask: s.maskImage !== 'none' || s.webkitMaskImage !== 'none', hov: ${WALLET}.querySelector('${sel}').matches(':hover'), at: (() => { const q = ${WALLET}.querySelector('${sel}').getBoundingClientRect(); const e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return e?.tagName + '.' + e?.className })() } })()`)
    return { rest, over }
  }
  const hFilter = await hov('[data-wallet-filter]')
  const hVerify = await hov('[data-wallet-card][aria-hidden="false"] [data-wallet-verify]')
  check('wallet: hovering a filter and the Verify link locks the corner brackets (data-cp-acquire, ::before shown)', [hFilter, hVerify].every((h) => h.rest.kind === 'control' && h.rest.op === '0' && h.over.op === '1' && h.over.mask), JSON.stringify({ hFilter, hVerify }))
  const hooks = await b.evaluate(`[...${WALLET}.querySelectorAll('[data-wallet-filter], [data-wallet-verify]')].every((e) => e.hasAttribute('data-cp-acquire')) && [...${WALLET}.querySelectorAll('a')].filter((a) => /View all on Credly/.test(a.textContent)).every((a) => a.hasAttribute('data-cp-acquire'))`)
  check('wallet: every wallet button (filters, Verify, View all on Credly) carries the hook', hooks)
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-side]').focus()`)
  const escBefore = await b.evaluate(walletNow)
  await b.key('Escape', 27)
  const escOut = await b.evaluate(walletNow)
  check('wallet: Esc flips back from a side chip button too (it was flipped first), and focus lands on the card button', escBefore.flipped && !escOut.flipped && escOut.active === 'front', JSON.stringify({ escBefore, escOut }))
  const css = await b.evaluate(`(() => { const cs = [...${WALLET}.querySelectorAll('[data-wallet-card]')]; return { cursor: cs.filter((c) => c.getAttribute('aria-hidden') === 'true').every((c) => getComputedStyle(c).cursor !== 'pointer'), wc: cs.map((c) => [c.getAttribute('data-a'), getComputedStyle(c).willChange]) } })()`)
  check('wallet: will-change only on the chips in view, and no pointer cursor on hidden ones', css.cursor && css.wc.every(([a, w]) => (a === '3') === (w === 'auto')), JSON.stringify(css))

  // Accessible names contain their visible labels (WCAG 2.5.3).
  const names = await b.evaluate(`[...${WALLET}.querySelectorAll('[data-wallet-front], [data-wallet-verify], [data-wallet-filter], [data-wallet-side]')].map((e) => { const c = e.cloneNode(true); c.querySelectorAll('[aria-hidden="true"]').forEach((x) => x.remove()); const name = c.textContent.replace(/\\s+/g, ' ').trim().toLowerCase(); c.querySelectorAll('.visually-hidden').forEach((x) => x.remove()); return { name, vis: c.textContent.replace(/\\s+/g, ' ').trim().toLowerCase() } }).filter((x) => !x.name.includes(x.vis))`)
  check('wallet: every button and link name contains its visible text', names.length === 0, JSON.stringify(names.slice(0, 3)))

  // No overlap: each chip face fits its card, longest titles included.
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-fan]').focus()`)
  await b.key('Home', 36)
  const fits = []
  for (let i = 0; i < n; i++) {
    fits.push(await b.evaluate(`(() => { const c = ${WALLET}.querySelector('[data-wallet-card]:not([aria-hidden="true"])'), f = c.querySelector('[data-wallet-front]'), fb = c.querySelector('[data-wallet-cue]').getBoundingClientRect(), last = f.querySelector('[data-wallet-kind]').getBoundingClientRect(); return { i: ${i}, gap: fb.top - last.bottom, clipped: f.scrollHeight - f.clientHeight } })()`))
    await b.key('ArrowRight', 39)
  }
  check('wallet: on every front the facts end above the flip cue, nothing clipped', fits.every((x) => x.gap >= 0 && x.clipped <= 0), JSON.stringify(fits.filter((x) => x.gap < 0 || x.clipped > 0)))
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-fan]').focus()`)
  await b.key('Home', 36)
  const backs = []
  for (let i = 0; i < n; i++) {
    await b.key('Enter', 13)
    await sleep(60)
    backs.push(await b.evaluate(`(() => { const k = ${WALLET}.querySelector('[data-wallet-card][data-flipped] [data-wallet-back]'); return { i: ${i}, clipped: k.scrollHeight - k.clientHeight } })()`))
    await b.key('Escape', 27)
    await b.evaluate(`${WALLET}.querySelector('[data-wallet-fan]').focus()`)
    await b.key('ArrowRight', 39)
  }
  check('wallet: every back fits its card (dates, ID, kind, skills, Verify)', backs.every((x) => x.clipped <= 0), JSON.stringify(backs.filter((x) => x.clipped > 0)))

  // Side chip buttons and swipe (spec V21): the Prev / Flip / Next bar is gone.
  await open({ hash: '#certifications' })
  await b.evaluate(`(async () => { const w = ${WALLET}; ${SHOW('w')}; await ${SETTLE} })()`)
  const sideNow = `(() => ({ ...${walletNow}, side: document.activeElement?.dataset?.walletSide ?? null }))()`
  const sides = await b.evaluate(`({ bar: ${WALLET}.querySelectorAll('[data-wallet-step], [data-wallet-flip-current]').length, btns: [...${WALLET}.querySelectorAll('[data-wallet-side]')].map((e) => { const r = e.getBoundingClientRect(); return { k: e.dataset.walletSide, name: e.getAttribute('aria-label'), w: Math.round(r.width), h: Math.round(r.height), inCard: !!e.closest('[data-wallet-card]'), tag: e.tagName } }), pan: getComputedStyle(${WALLET}.querySelector('[data-wallet-fan]')).touchAction })`)
  check('wallet: no Prev / Flip / Next bar; the fan allows vertical pan only (touch-action: pan-y)', sides.bar === 0 && sides.pan === 'pan-y', JSON.stringify(sides))
  check('wallet: side chips are real buttons named "Previous: ..." and "Next: ...", each 44 px or more, outside the inert cards', sides.btns.length === 2 && sides.btns.every((x) => x.tag === 'BUTTON' && x.w >= 44 && x.h >= 44 && !x.inCard) && sides.btns.find((x) => x.k === 'prev').name === `Previous: ${byDate[mid(n) - 1].name}` && sides.btns.find((x) => x.k === 'next').name === `Next: ${byDate[mid(n) + 1].name}`, JSON.stringify(sides.btns))
  const centerOf = (sel) => b.evaluate(`(() => { const q = ${WALLET}.querySelector('${sel}').getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 } })()`)
  const realClick = async (sel) => {
    const c = await centerOf(sel)
    await mouse('mouseMoved', c.x, c.y)
    await mouse('mousePressed', c.x, c.y, { buttons: 1 })
    await mouse('mouseReleased', c.x, c.y, { buttons: 0 })
    await sleep(450)
  }
  const hits = await b.evaluate(`(() => { const hit = (sel) => { const q = ${WALLET}.querySelector(sel).getBoundingClientRect(), el = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return el }; const nx = hit('[data-wallet-side="next"]'), pv = hit('[data-wallet-side="prev"]'), fr = hit('[data-wallet-card][aria-hidden="false"] [data-wallet-front]'); return { next: nx?.closest('[data-wallet-side]')?.dataset.walletSide ?? null, prev: pv?.closest('[data-wallet-side]')?.dataset.walletSide ?? null, front: !!fr?.closest('[data-wallet-front]') } })()`)
  check('wallet: elementFromPoint at each side button center hits that button, and at the center front\'s center hits the front', hits.next === 'next' && hits.prev === 'prev' && hits.front, JSON.stringify(hits))
  await realClick('[data-wallet-side="next"]')
  const sNext = await b.evaluate(sideNow)
  check('wallet: a real mouse press on the next side chip moves forward one and keeps focus on that button', sNext.cur === mid(n) + 1 && sNext.side === 'next', JSON.stringify(sNext))
  await realClick('[data-wallet-side="prev"]')
  const sPrev = await b.evaluate(sideNow)
  check('wallet: a real mouse press on the previous side chip moves back one', sPrev.cur === mid(n) && sPrev.side === 'prev', JSON.stringify(sPrev))
  await sleep(450)
  const drag = async (dx) => {
    const r = await b.evaluate(`(() => { const q = ${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-front]').getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 } })()`)
    await mouse('mouseMoved', r.x, r.y)
    await mouse('mousePressed', r.x, r.y, { buttons: 1 })
    for (const t of [0.25, 0.5, 0.75, 1]) await mouse('mouseMoved', r.x + dx * t, r.y, { button: 'left', buttons: 1 })
    await mouse('mouseReleased', r.x + dx, r.y, { buttons: 0 })
    await sleep(450)
    return b.evaluate(walletNow)
  }
  const dl = await drag(-100)
  check('wallet: a 100 px drag left moves to the next chip and does not flip it', dl.cur === mid(n) + 1 && !dl.flipped, JSON.stringify(dl))
  const dr = await drag(100)
  check('wallet: a 100 px drag right moves back to the previous chip and does not flip it', dr.cur === mid(n) && !dr.flipped, JSON.stringify(dr))
  const ds = await drag(-30)
  check('wallet: a 30 px drag does nothing (no move, no flip)', ds.cur === mid(n) && !ds.flipped, JSON.stringify(ds))
  const touch = async (dx, sel = '[data-wallet-card][aria-hidden="false"] [data-wallet-front]') => {
    const r = await centerOf(sel)
    await b.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] })
    for (const t of [0.25, 0.5, 0.75, 1]) await b.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r.x + dx * t, y: r.y }] })
    await b.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await sleep(450)
    return b.evaluate(walletNow)
  }
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
  const tl = await touch(-100)
  check('wallet: a 100 px touch swipe left moves one step and does not flip', tl.cur === mid(n) + 1 && !tl.flipped, JSON.stringify(tl))
  const ts = await touch(-30)
  check('wallet: a 30 px touch swipe does nothing', ts.cur === mid(n) + 1 && !ts.flipped, JSON.stringify(ts))
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-fan]').focus()`)
  await b.key('Enter', 13)
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await sleep(450)
  const afterDrag = await b.evaluate(walletNow)
  check('wallet: a keyboard Enter right after a touch swipe still flips the front', afterDrag.flipped, JSON.stringify(afterDrag))
  const bk = await b.evaluate(`(() => { const q = ${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-back] dl').getBoundingClientRect(); const x = q.left + 20, y = q.top + q.height / 2, h = document.elementFromPoint(x, y); return { x, y, hit: h?.tagName + '.' + (h?.closest('[data-wallet-back]') ? 'back' : h?.className), card: !!h?.closest('[data-wallet-card]') } })()`)
  await mouse('mouseMoved', bk.x, bk.y)
  await mouse('mousePressed', bk.x, bk.y, { buttons: 1 })
  for (const t of [0.25, 0.5, 0.75, 1]) await mouse('mouseMoved', bk.x - 120 * t, bk.y, { button: 'left', buttons: 1 })
  await mouse('mouseReleased', bk.x - 120, bk.y, { buttons: 0 })
  await sleep(450)
  const backDrag = await b.evaluate(walletNow)
  check('wallet: a drag that starts on the back face does not move the fan', backDrag.cur === mid(n) + 1 && backDrag.flipped, JSON.stringify({ backDrag, bk }))
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-back]').click()`)
  await sleep(450)
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-fan]').focus()`)
  await b.key('ArrowLeft', 37)
  await b.key('ArrowRight', 39)
  const ka = await b.evaluate(walletNow)
  await b.key('Enter', 13)
  const kf = await b.evaluate(walletNow)
  check('wallet: arrows still move and Enter still flips', ka.cur === mid(n) + 1 && kf.flipped && kf.active === 'verify', JSON.stringify({ ka, kf }))
  await b.key('Escape', 27)
  // The ends: no button where there is no neighbor; a button that vanishes hands focus to the new front.
  await b.key('End', 35)
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-fan]').focus()`)
  await b.key('ArrowRight', 39)
  const noWrapEnd = await b.evaluate(walletNow)
  check('wallet: ArrowRight on the last chip stays there (no wrap)', noWrapEnd.cur === n - 1, JSON.stringify(noWrapEnd))
  await b.key('ArrowLeft', 37)
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-side="next"]').click()`)
  const atEnd = await b.evaluate(`(() => ({ ...${walletNow}, next: !!${WALLET}.querySelector('[data-wallet-side="next"]'), prev: !!${WALLET}.querySelector('[data-wallet-side="prev"]') }))()`)
  check('wallet: on the last chip there is no next button, a previous one remains, and focus is on the card button', atEnd.cur === n - 1 && !atEnd.next && atEnd.prev && atEnd.active === 'front', JSON.stringify(atEnd))
  await b.key('Home', 36)
  const atHome = await b.evaluate(`(() => ({ ...${walletNow}, next: !!${WALLET}.querySelector('[data-wallet-side="next"]'), prev: !!${WALLET}.querySelector('[data-wallet-side="prev"]') }))()`)
  check('wallet: on the first chip there is no previous button', atHome.cur === 0 && !atHome.prev && atHome.next, JSON.stringify(atHome))
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-fan]').focus()`)
  await b.key('ArrowLeft', 37)
  const noWrapHome = await b.evaluate(walletNow)
  check('wallet: ArrowLeft on the first chip stays there (no wrap)', noWrapHome.cur === 0, JSON.stringify(noWrapHome))

  // Reduced motion: no 3D, the faces swap, nothing transitions.
  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open({ hash: '#certifications' })
  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  const rm0 = await b.evaluate(`(() => { const c = ${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"]'); return { backDisplay: getComputedStyle(c.querySelector('[data-wallet-back]')).display, frontDisplay: getComputedStyle(c.querySelector('[data-wallet-front]')).display } })()`)
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-front]').click()`)
  const rm1 = await b.evaluate(`(() => { const c = ${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"]'), cs = getComputedStyle(c), is = getComputedStyle(c.querySelector('[data-wallet-inner]')); return { persp: getComputedStyle(${WALLET}.querySelector('[data-wallet-fan]')).perspective, inner: is.transform, cardMs: cs.transitionDuration, innerMs: is.transitionDuration, backDisplay: getComputedStyle(c.querySelector('[data-wallet-back]')).display, frontDisplay: getComputedStyle(c.querySelector('[data-wallet-front]')).display, active: document.activeElement?.hasAttribute('data-wallet-verify') } })()`)
  check('wallet: under reduced motion there is no 3D and the faces swap instantly', rm0.backDisplay === 'none' && rm0.frontDisplay !== 'none' && rm1.persp === 'none' && rm1.inner === 'none' && parseFloat(rm1.cardMs) < 0.001 && parseFloat(rm1.innerMs) < 0.001 && rm1.backDisplay !== 'none' && rm1.frontDisplay === 'none' && rm1.active, JSON.stringify({ rm0, rm1 }))
  await b.media([])

  // Phones: every control is 44 px or more, nothing overflows, a chip still fits.
  await open({ width: 375, height: 800, mobile: true, hash: '#certifications' })
  await b.evaluate(`${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-front]').click()`)
  await sleep(450)
  const phone = await b.evaluate(`(() => { const w = ${WALLET}; const t = [...w.querySelectorAll('[data-wallet-filter], [data-wallet-side], [data-wallet-tick], [data-wallet-card]:not([aria-hidden="true"]) [data-wallet-front], [data-wallet-card]:not([aria-hidden="true"]) [data-wallet-verify]')].map((e) => { const r = e.getBoundingClientRect(); return { n: e.getAttribute('aria-label') ?? e.textContent.trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) } }); const c = w.querySelector('[data-wallet-card]:not([aria-hidden="true"])').getBoundingClientRect(); return { small: t.filter((x) => x.w < 43.5 || x.h < 43.5), n: t.length, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, cardLeft: c.left, cardRight: c.right, vw: innerWidth } })()`)
  check('wallet (375): filters, side chips, flip, Verify and index ticks are 44 px or more; no overflow; the chip fits the screen', phone.small.length === 0 && phone.n > 10 && phone.over <= 0 && phone.cardLeft >= 0 && phone.cardRight <= phone.vw, JSON.stringify(phone))

  // 20 credentials (Review Focus 4): the real ones plus copies, served from the dev server.
  const source = await (await fetch(`${ORIGIN}/src/content/certifications.ts`)).text()
  const extended = source + `\n;(() => { const base = certifications.slice(0); let i = 0; while (certifications.length < 20) { const c = base[i % base.length]; certifications.push({ ...c, name: c.name + ' Copy ' + (i + 1), issued: '2027-' + String((i % 12) + 1).padStart(2, '0') + '-15' }); i++ } })()\n`
  const stopFixture = b.onEvent((m) => {
    if (m.method !== 'Fetch.requestPaused') return
    const { requestId, request } = m.params
    if (/\/src\/content\/certifications\.ts/.test(request.url)) b.send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/javascript' }, { name: 'Cache-Control', value: 'no-store' }], body: Buffer.from(extended).toString('base64') }).catch(() => {})
    else b.send('Fetch.continueRequest', { requestId }).catch(() => {})
  })
  await b.send('Network.enable')
  await b.send('Network.setCacheDisabled', { cacheDisabled: true })
  await b.send('Fetch.enable', { patterns: [{ urlPattern: '*/src/content/certifications.ts*', requestStage: 'Request' }] })
  const big = async (width, mobile) => {
    await open({ width, height: 800, mobile, hash: '#certifications' })
    await b.evaluate(`${WALLET}.querySelector('[data-wallet-fan]').focus()`)
    await b.key('End', 35)
    return b.evaluate(`(() => { const w = ${WALLET}, now = ${walletNow}; return { ...now, ticks: w.querySelectorAll('[data-wallet-tick]').length, filters: [...w.querySelectorAll('[data-wallet-filter]')].map((f) => f.textContent.trim()), visible: [...w.querySelectorAll('[data-wallet-card]')].filter((c) => getComputedStyle(c).opacity > 0.05).length, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, smallTicks: [...w.querySelectorAll('[data-wallet-tick]')].filter((t) => { const r = t.getBoundingClientRect(); return r.width < ${mobile ? 43.5 : 23.5} || r.height < ${mobile ? 43.5 : 23.5} }).length } })()`)
  }
  const wide20 = await big(1280, false)
  check('wallet (20 credentials): counts, counter, index and End all follow; at most five chips are in view; no overflow', wide20.n === 20 && wide20.cur === 19 && /^20 \/ 20\b/.test(wide20.count) && wide20.ticks === 20 && /^All · 20$/.test(wide20.filters[0]) && wide20.visible <= 5 && wide20.over <= 0 && wide20.smallTicks === 0, JSON.stringify(wide20))
  const phone20 = await big(375, true)
  check('wallet (20 credentials, 375): at most three chips in view, ticks are 44 px, no overflow', phone20.n === 20 && phone20.visible <= 3 && phone20.over <= 0 && phone20.smallTicks === 0, JSON.stringify(phone20))
  stopFixture()
  await b.send('Fetch.disable')

  // Side cards keep their shape but not their words: cut-off text of a card that is not the current one would bleed through.
  await open({ hash: '#certifications' })
  const side = await b.evaluate(`(async () => {
    await new Promise((r) => setTimeout(r, 700))
    const cards = [...${WALLET}.querySelectorAll('[data-wallet-card]')].filter((c) => c.getAttribute('aria-hidden') === 'true')
    const seen = (el, root) => { let o = 1; for (let n = el; n && n !== root.parentElement; n = n.parentElement) o *= +getComputedStyle(n).opacity; return o }
    const texts = cards.flatMap((c) => [...c.querySelectorAll('[data-wallet-front] *')].filter((el) => el.checkVisibility() && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((el) => ({ t: el.textContent.trim().slice(0, 18), o: +seen(el, c).toFixed(2) })))
    const shapes = cards.filter((c) => +getComputedStyle(c).opacity > 0).map((c) => { const f = c.querySelector('[data-wallet-front]'); return getComputedStyle(f).borderTopWidth !== '0px' && f.getBoundingClientRect().height > 100 })
    return { sideCards: cards.length, texts: texts.length, loud: texts.filter((x) => x.o > 0.35).slice(0, 4), shapes }
  })()`)
  check('wallet: the text of side cards is at 35% opacity or less and their shapes stay', side.sideCards > 0 && side.texts > 0 && side.loud.length === 0 && side.shapes.length > 0 && side.shapes.every(Boolean), JSON.stringify(side))
  // A phone: after jumping to Certifications the side chip buttons are on screen, whole.
  await open({ width: 390, height: 844, mobile: true })
  await b.evaluate(`location.hash = '#certifications'`)
  await b.evaluate(STILL)
  const walletPhone = await b.evaluate(`(async () => {
    await ${SETTLE}
    const box = (a) => { const q = a.getBoundingClientRect(); return { top: Math.round(q.top), bottom: Math.round(q.bottom), left: Math.round(q.left), right: Math.round(q.right), w: Math.round(q.width), h: Math.round(q.height) } }
    const steps = [...${WALLET}.querySelectorAll('[data-wallet-side]')].map(box)
    return { vw: innerWidth, vh: innerHeight, steps, docX: document.documentElement.scrollWidth - document.documentElement.clientWidth }
  })()`)
  check('wallet: at 390x844 after jumping to #certifications both side chip buttons are on screen (at least 44 px of them visible) and 44 px or more', walletPhone.steps.length === 2 && walletPhone.steps.every((x) => Math.min(x.bottom, walletPhone.vh) - Math.max(x.top, 0) >= 44 && x.left >= 0 && x.right <= walletPhone.vw && x.h >= 44 && x.w >= 44) && walletPhone.docX <= 0, JSON.stringify(walletPhone))
  // Phones: each side button sits fully inside the fan's clip box, 44 x 44 or more, at 390, 360 and 320 wide.
  for (const w of [390, 360, 320]) {
    await open({ width: w, height: 800, mobile: true, hash: '#certifications' })
    await b.evaluate(`(async () => { const w = ${WALLET}; ${SHOW('w')}; await ${SETTLE} })()`)
    const inFan = await b.evaluate(`(() => { const f = ${WALLET}.querySelector('[data-wallet-fan]').getBoundingClientRect(), c = ${WALLET}.querySelector('[data-wallet-card][aria-hidden="false"]').getBoundingClientRect(); return { fan: [Math.round(f.left), Math.round(f.right)], card: [Math.round(c.left), Math.round(c.right)], btns: [...${WALLET}.querySelectorAll('[data-wallet-side]')].map((e) => { const r = e.getBoundingClientRect(); return { k: e.dataset.walletSide, l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height), inside: r.left >= f.left - 0.5 && r.right <= f.right + 0.5, clear: e.dataset.walletSide === 'prev' ? r.right <= c.left + 0.5 : r.left >= c.right - 0.5 } }) } })()`)
    check(`wallet (${w}): both side buttons sit inside the fan box, clear of the center card, 44 x 44 or more`, inFan.btns.length === 2 && inFan.btns.every((x) => x.inside && x.clear && x.w >= 44 && x.h >= 44), JSON.stringify(inFan))
  }
  await b.send('Network.setCacheDisabled', { cacheDisabled: false })
})

// ---------- Stacked sections, one per window (shard reader v2 spec V13, V14; Task 11b) ----------
const WINS = `[...document.querySelectorAll('main > [data-window]')]`
/** Each window's height, its top on screen, and its place in the page as if nothing were stuck. */
const winState = `(() => { const ws = ${WINS}, main = ws[0].parentElement; let y = main.getBoundingClientRect().top + scrollY + parseFloat(getComputedStyle(main).paddingTop); return ws.map((w) => { const t = y; y += w.offsetHeight + (parseFloat(getComputedStyle(w).marginBottom) || 0); return { id: w.querySelector('section[id]').id, h: w.offsetHeight, top: Math.round(w.getBoundingClientRect().top), flow: Math.round(t), sticky: getComputedStyle(w).position === 'sticky' } }) })()`
const heights = () => b.evaluate(`${WINS}.map((w) => w.offsetHeight)`)
const goTo = (y) => b.evaluate(`(async () => { scrollTo({ top: ${y}, behavior: 'instant' }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return ${winState} })()`)

/** Below this height the badge fan would scale under 90%, so Certifications uses the tall fallback instead (spec V14). */
const WALLET_FIT = 895

groups.set('stack', async () => {
  // One window per section at laptop and desktop sizes, and it never changes height on interaction.
  for (const [width, height] of [[1280, 800], [1440, 900]]) {
    await open({ width, height })
    const st = await b.evaluate(winState)
    check(`stack (${width}x${height}): six sticky windows (Identity first, then the other five sections), each exactly one viewport tall (Certifications is tall below ${WALLET_FIT} px)`, st.length === 6 && st.length === sections.length && st.every((w, i) => w.id === sections[i].id) && st.every((w) => w.sticky && (Math.abs(w.h - height) <= 1 || (w.id === 'certifications' && height < WALLET_FIT && w.h > height))), JSON.stringify(st.map((w) => w.id + ':' + w.h)))
    const before = await heights()
    const changed = []
    const act = async (label, js) => {
      await b.evaluate(`(async () => { ${js}; await ${SETTLE} })()`)
      const now = await heights()
      if (now.some((h, i) => Math.abs(h - before[i]) > 1)) changed.push(label + ':' + now.join())
    }
    for (let i = 0; i < 6; i++) await act(`sector ${i}`, `document.querySelectorAll('#skills [data-loadout-die] [data-sector]')[${i}].click(); for (const c of document.querySelectorAll('#skills [data-loadout-skills] button')) c.click()`)
    await act('show all', `document.querySelector('#skills [data-bus-more]')?.click()`)
    await act('profile open', `document.querySelector('[data-dossier] button[aria-expanded]').click()`)
    await act('profile close', `document.querySelector('[data-dossier] button[aria-expanded]').click()`)
    for (let i = 0; i < 3; i++) await act(`wallet filter ${i}`, `document.querySelectorAll('[data-wallet-filter]')[${i}].click()`)
    await act('wallet flip', `document.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-front]').click()`)
    await act('wallet flip back', `document.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-back]').click()`)
    await act('wallet side chips', `document.querySelector('[data-wallet-side="next"]').click(); document.querySelector('[data-wallet-side="prev"]').click()`)
    await act('comms channels', `document.getElementById('contact').scrollIntoView({ behavior: 'instant' }); await new Promise((r) => setTimeout(r, 2500)); for (const c of document.querySelectorAll('[data-term-cmd]')) { c.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })) }`)
    check(`stack (${width}x${height}): no window changes height after Skills chips, the profile drawer, wallet filters and flips, or comms channels`, changed.length === 0, JSON.stringify({ before, changed }))
  }

  // The profile drawer: an in-section overlay; Esc closes it and focus returns to its button.
  await open()
  const drawer = await b.evaluate(`(async () => {
    const btn = document.querySelector('[data-dossier] button[aria-expanded]'), d = document.querySelector('[data-profile-drawer]')
    btn.click(); await ${SETTLE}
    const opened = { focus: d.contains(document.activeElement), pos: getComputedStyle(d).position, shown: getComputedStyle(d).opacity }
    document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await ${SETTLE}
    return { opened, expanded: btn.getAttribute('aria-expanded'), back: document.activeElement === btn, inert: d.inert }
  })()`)
  check('stack: the full profile opens as an in-section drawer that takes focus; Esc closes it and focus returns to its button', drawer.opened.focus && drawer.opened.pos === 'absolute' && drawer.opened.shown === '1' && drawer.expanded === 'false' && drawer.back && drawer.inert, JSON.stringify(drawer))

  // While the drawer is open the dossier is inert: Shift+Tab from Close never lands inside it.
  await open()
  await b.evaluate(`(async () => { document.querySelector('[data-dossier] button[aria-expanded]').click(); await ${SETTLE} })()`)
  await b.key('Tab', 9, 8)
  const behind = await b.evaluate(`(async () => { await ${SETTLE}; const a = document.activeElement, d = document.querySelector('[data-profile-drawer]'); return { in: !!a.closest('[data-dossier]') && !d.contains(a), tag: a.tagName, text: (a.textContent || '').trim().slice(0, 30) } })()`)
  check('stack: with the profile drawer open the dossier is inert (Shift+Tab from Close leaves it, never reaching Read full profile or the readouts)', !behind.in, JSON.stringify(behind))

  // A ninth, tenth... window needs no CSS or order edit: its timelines come from its place in the page.
  await open()
  const extra = await b.evaluate(`(async () => {
    const ws = ${WINS}, total = ws.length, last = ws.at(-1), clone = last.cloneNode(true)
    clone.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'))
    clone.setAttribute('data-window', String(total + 1))
    // No remeasure yet: a window the stack has not named a timeline for must stay plain, never vanish.
    last.parentElement.append(clone)
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const unmatched = { opacity: getComputedStyle(last).opacity }
    dispatchEvent(new Event('resize'))
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const now = [...document.querySelectorAll('main > [data-window]')]
    let y = now[0].parentElement.getBoundingClientRect().top + scrollY + parseFloat(getComputedStyle(now[0].parentElement).paddingTop)
    for (const w of now.slice(0, total - 1)) y += w.offsetHeight + (parseFloat(getComputedStyle(w).marginBottom) || 0)
    const seventh = now[total - 1], hold = parseFloat(getComputedStyle(seventh).marginBottom) || 0
    scrollTo({ top: y, behavior: 'instant' }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const rest = { opacity: getComputedStyle(seventh).opacity, top: Math.round(seventh.getBoundingClientRect().top), scale: new DOMMatrix(getComputedStyle(seventh).transform).a }
    scrollTo({ top: y + hold + 300, behavior: 'instant' }); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    const rising = { opacity: getComputedStyle(seventh).opacity, scale: +new DOMMatrix(getComputedStyle(seventh).transform).a.toFixed(3), eighthTop: Math.round(now[total].getBoundingClientRect().top), edge: +getComputedStyle(now[total].querySelector('[data-stack-edge]')).opacity }
    return { n: now.length, total, unmatched, rest, rising }
  })()`)
  check('stack: an added window works with no per-window CSS (the last real one stays visible, then recedes as the added one rises); an unnamed timeline leaves a window plain', extra.n === extra.total + 1 && extra.unmatched.opacity === '1' && extra.rest.opacity === '1' && extra.rest.top === 0 && extra.rest.scale === 1 && +extra.rising.opacity > 0 && extra.rising.scale < 0.99 && extra.rising.eighthTop > 0 && extra.rising.eighthTop < 800, JSON.stringify(extra))

  // The outgoing window recedes as the next rises; the scroll is the browser's own.
  await open()
  const s0 = await b.evaluate(winState)
  const mid = await goTo(s0[2].flow - 400)
  const fx = await b.evaluate(`(() => { const w = ${WINS}[1], m = new DOMMatrix(getComputedStyle(w).transform); return { scale: +m.a.toFixed(3), filter: getComputedStyle(w).filter, veil: +getComputedStyle(w.querySelector('[data-stack-veil]')).opacity, rising: Math.round(${WINS}[2].getBoundingClientRect().top) } })()`)
  const rest = await goTo(s0[1].flow)
  const calm = await b.evaluate(`(() => { const w = ${WINS}[1], m = new DOMMatrix(getComputedStyle(w).transform); return { scale: m.a, veil: +getComputedStyle(w.querySelector('[data-stack-veil]')).opacity, top: Math.round(w.getBoundingClientRect().top) } })()`)
  check('stack: as Skills rises, Projects recedes (smaller, dimmer, veiled) and is untouched while it holds on top', fx.scale < 0.99 && fx.scale >= 0.9 && /brightness/.test(fx.filter) && fx.veil > 0.2 && fx.rising > 0 && fx.rising < 800 && calm.scale === 1 && calm.veil === 0 && calm.top === 0, JSON.stringify({ fx, calm, mid: mid[2].top, rest: rest[1].top }))
  const native = await b.evaluate(`(() => {
    const evs = [new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true }), new Event('touchmove', { bubbles: true, cancelable: true }), new Event('touchstart', { bubbles: true, cancelable: true })]
    const t = document.querySelector('#projects'); return evs.map((e) => { t.dispatchEvent(e); return e.defaultPrevented })
  })()`)
  const y0 = await b.evaluate('scrollY')
  await b.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 400, y: 400, deltaX: 0, deltaY: 300 })
  await b.evaluate(STILL)
  const y1 = await b.evaluate('scrollY')
  check('stack: scrolling stays native (nothing cancels wheel or touch; a wheel turn moves the page by its own amount, no snap)', native.every((x) => !x) && Math.abs(y1 - y0 - 300) <= 2, JSON.stringify({ native, moved: y1 - y0 }))

  // Tall fallback: a window taller than the viewport scrolls to its end, then pins, then recedes.
  for (const [width, height, mobile] of [[1280, 600, false], [375, 812, true]]) {
    await open({ width, height, mobile })
    const st = await b.evaluate(winState)
    const i = st.findIndex((w, k) => k < st.length - 1 && w.h > height + 1)
    const w = st[i]
    const start = (await goTo(w.flow))[i].top
    const end = (await goTo(w.flow + w.h - height))[i].top
    const held = (await goTo(w.flow + w.h - height + 50))[i].top
    const next = st[i + 1]
    await goTo(next.flow - height / 2)
    const recede = await b.evaluate(`new DOMMatrix(getComputedStyle(${WINS}[${i}]).transform).a`)
    check(`stack (${width}x${height}): a tall window (${w.id}, ${w.h} px) scrolls through, pins at its end, then recedes`, i >= 0 && start === 0 && end === height - w.h && held === height - w.h && recede < 0.995, JSON.stringify({ id: w?.id, h: w?.h, start, end, held, recede }))
  }

  // Each section's entrance plays once: scroll down through every window and back; nothing plays again.
  await open()
  const st = await b.evaluate(winState)
  for (const w of st) {
    await goTo(w.flow)
    await settle()
  }
  const replay = []
  for (const w of [...st].reverse()) {
    await goTo(w.flow)
    const n = await b.evaluate(`(async () => { await new Promise((r) => setTimeout(r, 250)); return ${WINS}.find((x) => x.querySelector('#${w.id}')).getAnimations({ subtree: true }).filter((a) => a.timeline === document.timeline && a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime)).length })()`)
    if (n) replay.push(w.id + ':' + n)
  }
  const shown = await b.evaluate(`({ hidden: document.querySelectorAll('[data-reveal]:not([data-revealed])').length, phase: document.querySelector('[data-dossier]').dataset.phase })`)
  check('stack: each section plays its entrance once (all revealed on the way down; nothing replays on the way back)', replay.length === 0 && shown.hidden === 0 && shown.phase === 'go', JSON.stringify({ replay, shown }))

  // Node-line jumps and a fresh deep link land on the right window, on top and uncovered.
  const landed = (id) => `(() => { const s = ${winState}, i = s.findIndex((w) => w.id === '${id}'); return { i, top: s[i].top, next: s[i + 1]?.top ?? null, hash: location.hash, scale: new DOMMatrix(getComputedStyle(${WINS}[i]).transform).a } })()`
  const ok = (r, height = 800) => r.i >= 0 && Math.abs(r.top) <= 1 && (r.next === null || r.next >= height - 1) && r.scale === 1
  await open()
  const jumps = []
  for (const id of ['contact', 'about', 'certifications', 'skills', 'projects', 'resume']) {
    await b.evaluate(`document.querySelector('header [data-node-line] a[data-node="${id}"]').click()`)
    await b.evaluate(STILL)
    const r = await b.evaluate(landed(id))
    if (!ok(r) || r.hash !== '#' + id) jumps.push({ id, ...r })
  }
  check('stack: node-line jumps land on their window, on top and uncovered, with the hash set (both directions)', jumps.length === 0, JSON.stringify(jumps))
  // Back to top (the footer link, an in-page link that is not on the node line) returns to Identity, window 1, at scrollY 0.
  await b.evaluate(`document.querySelector('footer a[href="#top"]').click()`)
  await b.evaluate(STILL)
  const backTop = await b.evaluate(`(() => ({ ...${landed(sections[0].id)}, y: Math.round(scrollY) }))()`)
  check('stack: Back to top lands on Identity, window 1, at scrollY 0', ok(backTop) && backTop.i === 0 && backTop.y === 0, JSON.stringify(backTop))
  await open({ hash: '#about' })
  const deepAbout = await b.evaluate(landed('about'))
  check('stack: a fresh load at /#about lands on Identity (window 1, on top)', ok(deepAbout) && deepAbout.i === 0, JSON.stringify(deepAbout))
  await open({ hash: '#contact' })
  const deep = await b.evaluate(landed('contact'))
  check('stack: a fresh load at /#contact lands on Comms', ok(deep), JSON.stringify(deep))
  await open({ hash: '#resume' })
  const deep2 = await b.evaluate(landed('resume'))
  check('stack: a fresh load at /#resume lands on Personnel', ok(deep2), JSON.stringify(deep2))

  // V15, V18: a refresh with no hash starts at the top, on Identity (window 1, in view), and its entrance plays again; a #hash reload still lands there.
  await open()
  await b.evaluate(`history.scrollRestoration = 'auto'`)
  const awayFlow = (await b.evaluate(winState)).find((w) => w.id === 'projects').flow
  await goTo(awayFlow)
  await settle()
  const before = await b.evaluate(`({ y: Math.round(scrollY), phase: document.querySelector('[data-dossier]').dataset.phase })`)
  await reload()
  const after = await b.evaluate(`({ y: Math.round(scrollY), restoration: history.scrollRestoration, phase: document.querySelector('[data-dossier]').dataset.phase, identityTop: Math.round(document.getElementById('about').getBoundingClientRect().top), first: document.querySelector('main > [data-window]').querySelector('section[id]').id, h1: document.querySelector('h1')?.closest('#about') !== null })`)
  check('stack: a refresh with no hash starts at scrollY 0 on Identity and its entrance plays again', before.y > 0 && before.phase === 'go' && after.y === 0 && after.restoration === 'manual' && after.phase === 'go' && after.first === 'about' && after.identityTop >= 0 && after.identityTop < 400 && after.h1, JSON.stringify({ before, after }))
  await open({ hash: '#contact' })
  await reload()
  const reContact = await b.evaluate(landed('contact'))
  check('stack: a reload at /#contact still lands on Comms', ok(reContact), JSON.stringify(reContact))

  // History: Back and a hand-edited hash land on their window too, on top and uncovered.
  await open()
  await b.evaluate(`document.querySelector('header [data-node-line] a[data-node="projects"]').click()`)
  await b.evaluate(STILL)
  await b.evaluate(`document.querySelector('header [data-node-line] a[data-node="contact"]').click()`)
  await b.evaluate(STILL)
  await b.evaluate(`history.back()`)
  await b.evaluate(STILL)
  const back = await b.evaluate(landed('projects'))
  await b.evaluate(`location.hash = '#skills'`)
  await b.evaluate(STILL)
  const edited = await b.evaluate(landed('skills'))
  check('stack: Back (Contact to Projects) and a hand-edited #skills land on their window, on top and uncovered', ok(back) && back.hash === '#projects' && ok(edited) && edited.hash === '#skills', JSON.stringify({ back, edited }))

  // Tab never lands in a covered or receded window.
  await open()
  const bad = []
  let steps = 0
  for (; steps < 70; steps++) {
    await b.key('Tab', 9)
    const r = await b.evaluate(`(async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))
      const a = document.activeElement, ws = ${WINS}, i = ws.findIndex((w) => w.contains(a))
      if (i < 0) return { out: true, end: a === document.body }
      const q = a.getBoundingClientRect(), next = ws[i + 1]?.getBoundingClientRect().top ?? Infinity
      return { i, name: (a.getAttribute('aria-label') ?? a.textContent).trim().slice(0, 24), top: Math.round(q.top), bottom: Math.round(q.bottom), next: Math.round(next), scale: new DOMMatrix(getComputedStyle(ws[i]).transform).a }
    })()`)
    if (r.out) continue
    if (r.top < -1 || r.bottom > 801 || r.bottom > (r.next ?? Infinity) + 1 || r.scale !== 1) bad.push(r)
  }
  check('stack: Tab never lands in a covered or receded window (70 stops from the top)', bad.length === 0, JSON.stringify(bad.slice(0, 4)))

  // Reduced motion and forced colors: a plain page.
  for (const feature of [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'forced-colors', value: 'active' }]) {
    await b.media([feature])
    await open()
    await b.evaluate('scrollTo({ top: 3000, behavior: "instant" })')
    const plain = await b.evaluate(`(() => { const ws = ${WINS}; return { stack: document.documentElement.dataset.stack ?? null, sticky: ws.filter((w) => getComputedStyle(w).position === 'sticky').length, anims: ws.flatMap((w) => w.getAnimations()).length, tf: ws.filter((w) => !['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(w).transform)).length, veils: [...document.querySelectorAll('[data-stack-veil], [data-stack-edge]')].filter((v) => getComputedStyle(v).display !== 'none').length, hold: ws.filter((w) => parseFloat(getComputedStyle(w).marginBottom) > 0).length } })()`)
    check(`stack: ${feature.name} gives a plain page (no sticking, holds, recede or veils)`, plain.stack === null && plain.sticky === 0 && plain.anims === 0 && plain.tf === 0 && plain.veils === 0 && plain.hold === 0, JSON.stringify(plain))
  }
  await b.media([])

  // Badge wallet: it scales no lower than 90%, so text stays 16 px or more and targets 44 px or more; shorter screens use the tall fallback.
  for (const [width, height] of [[1280, 800], [1440, 900]]) {
    await open({ width, height })
    await b.evaluate(`(async () => { const w = ${WALLET}; ${SHOW('w')}; w.querySelector('[data-wallet-card][aria-hidden="false"] [data-wallet-front]').click(); await ${SETTLE} })()`)
    const fit = await b.evaluate(`(() => {
      const w = ${WALLET}, card = w.querySelector('[data-wallet-card][aria-hidden="false"]'), k = parseFloat(getComputedStyle(card).scale) || 1
      const titles = [...card.querySelectorAll('[class*="title"]')].filter((t) => t.checkVisibility()).map((t) => +(parseFloat(getComputedStyle(t).fontSize) * k).toFixed(1))
      const targets = [...w.querySelectorAll('[data-wallet-filter], [data-wallet-side], [data-wallet-tick]'), card.querySelector('[data-wallet-verify]')].filter(Boolean).map((t) => { const r = t.getBoundingClientRect(); return { n: t.getAttribute('data-wallet-verify') !== null ? 'verify' : (t.className.match(/\\b\\w*(filter|side|tick)\\w*/)?.[0] ?? t.tagName), w: Math.round(r.width), h: Math.round(r.height) } })
      const win = w.closest('[data-window]')
      return { k, titles, small: targets.filter((t) => t.w < 43.5 || t.h < 43.5).slice(0, 4), n: targets.length, winH: win.offsetHeight }
    })()`)
    check(`stack (${width}x${height}): the wallet keeps its scale at 90% or more, card titles at 16 px or more and every target at 44 px or more${height < WALLET_FIT ? '; the window is tall' : '; the window is one viewport'}`, fit.k >= 0.9 && fit.titles.length >= 2 && fit.titles.every((t) => t >= 15.95) && fit.small.length === 0 && fit.n > 5 && (height < WALLET_FIT ? fit.winH > height : Math.abs(fit.winH - height) <= 1), JSON.stringify(fit))
  }

  // Tier 2 (no scroll-driven animations): a window nobody is covering carries no transform or filter layer.
  {
    const off = await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `{ const o = CSS.supports.bind(CSS); CSS.supports = (...a) => /animation-timeline|timeline-scope/.test(a.join(' ')) ? false : o(...a) }` })
    await open()
    await b.evaluate('scrollTo({ top: 0, behavior: "instant" })')
    const layers = await b.evaluate(`(async () => { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const ws = ${WINS}; return { js: document.documentElement.hasAttribute('data-stack-js'), layered: ws.map((w, i) => ({ i, tf: getComputedStyle(w).transform, f: getComputedStyle(w).filter })).filter((x) => x.tf !== 'none' || x.f !== 'none') } })()`)
    const s2 = await b.evaluate(winState)
    await goTo(s2[2].flow - 400)
    const mid2 = await b.evaluate(`(() => { const w = ${WINS}[1]; return { tf: getComputedStyle(w).transform !== 'none', f: getComputedStyle(w).filter !== 'none' } })()`)
    await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: off.identifier })
    check('stack: without scroll-driven animations, an unscrolled window has transform none and filter none; the receding one gets both', layers.js && layers.layered.length === 0 && mid2.tf && mid2.f, JSON.stringify({ layers, mid2 }))
  }

  // Section entrances (v2 spec V16): Gig Archive, Cyberware Loadout, Personnel shard and Verified Credentials.
  // Each plays once at 30% in view (pre, then go, then done within 1.2 s), never replays, and is final at once under reduced motion.
  const ENTRANCES = [['archive', '[data-rack]', 'projects'], ['loadout', '[data-loadout]', 'skills'], ['wallet', '[data-wallet]', 'certifications'], ['personnel', '[data-personnel]', 'resume']]
  const running = (sel) => `document.querySelector('${sel}').getAnimations({ subtree: true }).filter((a) => a.timeline === document.timeline && a.playState === 'running' && Number.isFinite(a.effect?.getComputedTiming().endTime)).length`
  await open()
  const wins = await b.evaluate(winState)
  for (const [name, sel, id] of ENTRANCES) {
    await open()
    const pre = await b.evaluate(`document.querySelector('${sel}').dataset.phase ?? null`)
    await b.evaluate(`(() => { const el = document.querySelector('${sel}'); window.__ph = [[el.dataset.phase, performance.now()]]; new MutationObserver(() => window.__ph.push([el.dataset.phase, performance.now()])).observe(el, { attributes: true, attributeFilter: ['data-phase'] }) })()`)
    await b.evaluate(`(async () => { ${SHOW(`document.querySelector('${sel}')`)}; await ${until(`document.querySelector('${sel}').dataset.phase === 'done'`, 3000)}; await new Promise((r) => setTimeout(r, 250)) })()`)
    const play = await b.evaluate(`({ log: window.__ph.map((x) => x[0]), ms: Math.round(window.__ph.at(-1)[1] - window.__ph.find((x) => x[0] === 'go')?.[1]), left: ${running(sel)} })`)
    const w = wins.find((x) => x.id === id)
    await goTo(0)
    await goTo(w.flow)
    await b.evaluate(`new Promise((r) => setTimeout(r, 300))`)
    const again = await b.evaluate(`({ log: window.__ph.map((x) => x[0]).join(), phase: document.querySelector('${sel}').dataset.phase, left: ${running(sel)} })`)
    check(`entrance (${name}): pre before it is in view, go at 30% in view, done within 1.2 s, nothing running after, and no replay on the way back`,
      pre === 'pre' && play.log.join() === 'pre,go,done' && play.ms <= 1200 && play.left === 0 && again.log === 'pre,go,done' && again.phase === 'done' && again.left === 0, JSON.stringify({ pre, play, again }))
  }
  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open()
  const entranceCalm = []
  for (const [name, sel] of ENTRANCES) entranceCalm.push(await b.evaluate(`(async () => { const el = document.querySelector('${sel}'); ${SHOW('el')}; await new Promise((r) => setTimeout(r, 150)); return { name: '${name}', phase: el.dataset.phase, anims: ${running(sel)} } })()`))
  await b.media([])
  check('entrance: reduced motion gives done at once, with no running animations', entranceCalm.every((x) => x.phase === 'done' && x.anims === 0), JSON.stringify(entranceCalm))

  // No sideways scroll at 320 px.
  await open({ width: 320, height: 700, mobile: true })
  const over = await b.evaluate(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)
  check('stack: no horizontal overflow at 320 px', over <= 0, String(over))
})

// ---------- Section arrival glitch (FUI v6 spec 7.2, Task 2) ----------
groups.set('glitch', async () => {
  // Counts each time a scene gains data-glitch, and tracks the lowest opacity of text in a glitching scene.
  const WATCH = `(() => {
    window.__gl = []; window.__minOp = 1
    new MutationObserver((ms) => { for (const m of ms) { const v = m.target.getAttribute('data-glitch'); if (v && !m.oldValue) window.__gl.push({ id: m.target.dataset.scene, v, dir: m.target.dataset.glitchDir }) } })
      .observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-glitch'], attributeOldValue: true });
    (function loop() { for (const s of document.querySelectorAll('[data-scene][data-glitch]')) for (const t of s.querySelectorAll('h2, p')) { let el = t; while (el && el !== s) { window.__minOp = Math.min(window.__minOp, Number(getComputedStyle(el).opacity)); el = el.parentElement } } requestAnimationFrame(loop) })()
  })()`
  const winAt = (i) => b.evaluate(`scrollTo({ top: (${winState})[${i}].flow, behavior: 'instant' })`)
  const log = () => b.evaluate('window.__gl.length')
  /** A fresh page whose entrances have played (so opacity checks see only the glitch), parked at the top. */
  async function prepared(extra = {}) {
    await open(extra)
    for (let i = 1; i < sections.length; i++) {
      await winAt(i)
      await sleep(250)
    }
    await sleep(1500)
    await b.evaluate(`scrollTo({ top: 0, behavior: 'instant' })`)
    await sleep(800)
    await b.evaluate(WATCH)
  }

  await prepared()
  await winAt(1)
  await sleep(800)
  await winAt(2)
  await sleep(800)
  const down = await b.evaluate('({ log: window.__gl, minOp: window.__minOp })')
  check('glitch: scrolling two sections down fires two glitches, on the arriving sections, direction down', down.log.length === 2 && down.log[0].id === sections[1].id && down.log[1].id === sections[2].id && down.log.every((x) => x.dir === 'down'), JSON.stringify(down))
  check('glitch: text opacity stays 1 throughout', down.minOp === 1, String(down.minOp))
  const idle = await b.evaluate(`document.querySelectorAll('[data-glitch]').length`)
  check('glitch: the attributes are gone after 300 ms', idle === 0, String(idle))

  await sleep(700)
  const before = await log()
  for (const i of [3, 2, 3, 2]) {
    await winAt(i)
    await sleep(120)
  }
  await sleep(900)
  const wobble = (await log()) - before
  check('glitch: a wobble between two sections fires at most once', wobble <= 1, String(wobble))

  await winAt(1)
  await sleep(300)
  await winAt(0)
  await sleep(900)
  const atTop = await log()
  await b.evaluate(`scrollTo({ top: 0, behavior: 'instant' })`)
  await sleep(900)
  check('glitch: the top never fires', (await log()) === atTop, String(atTop))

  // Tracker (spec 7.3): the arriving node locks for 440 ms and the SYNC text jitters, then settles on the true value.
  await prepared()
  await b.evaluate(`(() => {
    window.__lock = []; window.__sync = []
    const h = document.querySelector('header'), r = h.querySelector('[data-sync]')
    new MutationObserver((ms) => { for (const m of ms) if (m.target.hasAttribute('data-lock') && !m.oldValue && m.target.hasAttribute('aria-current')) window.__lock.push(m.target.dataset.node) }).observe(h, { subtree: true, attributes: true, attributeFilter: ['data-lock'], attributeOldValue: true })
    new MutationObserver(() => window.__sync.push(r.textContent)).observe(r, { childList: true, characterData: true, subtree: true })
  })()`)
  await winAt(1)
  await sleep(900)
  const trk = await b.evaluate(`({ lock: window.__lock, sync: window.__sync, left: document.querySelectorAll('header [data-lock]').length, text: document.querySelector('header [data-sync]').textContent })`)
  check('glitch: the arriving node locks once and the lock clears', trk.lock.length === 1 && trk.lock[0] === sections[1].id && trk.left === 0, JSON.stringify(trk))
  check('glitch: the SYNC readout jitters (3 writes plus the settle) and ends on a zero-padded value', trk.sync.length >= 4 && /^SYNC \d{3}%$/.test(trk.text) && trk.sync.every((x) => /^SYNC \d{3}%$/.test(x)), JSON.stringify(trk))

  await prepared()
  await b.evaluate(`document.querySelector('header [data-node="contact"]').click()`)
  await sleep(2500)
  const jump = await b.evaluate('window.__gl')
  check('glitch: a node jump from Identity to Contact fires one glitch, on Contact', jump.length === 1 && jump[0].id === 'contact', JSON.stringify(jump))

  // A first-load deep link never glitches (the observer is installed before the page's own scripts run).
  const early = await b.send('Page.addScriptToEvaluateOnNewDocument', { source: WATCH.replace('document.body', 'document.documentElement') })
  for (const id of ['contact', 'skills']) {
    await open({ hash: '#' + id })
    await sleep(1800)
    const deep = await b.evaluate('window.__gl')
    check(`glitch: a first-load deep link to #${id} fires none`, Array.isArray(deep) && deep.length === 0, JSON.stringify(deep))
  }
  await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: early.identifier })

  await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await open()
  await b.evaluate(WATCH)
  for (const s of sections.slice(1, 4)) {
    await b.evaluate(`document.getElementById('${s.id}').scrollIntoView({ behavior: 'instant' })`)
    await sleep(800)
  }
  check('glitch: reduced motion fires none', (await log()) === 0, String(await log()))
  await b.media([])

  await open({ design: 'pixel' })
  await b.evaluate(WATCH)
  await b.evaluate(`document.getElementById('${sections[2].id}').scrollIntoView({ behavior: 'instant' })`)
  await sleep(800)
  check('glitch: Pixel fires none', (await log()) === 0, String(await log()))
})

// ---------- Run ----------
const order = ['smoke', ...[...groups.keys()].filter((k) => k !== 'smoke' && (!only || only.includes(k)))]
const unknown = (only ?? []).filter((k) => !groups.has(k))
if (unknown.length) {
  console.error(`Unknown group: ${unknown.join(', ')}. Groups: ${[...groups.keys()].join(', ')}`)
  await b.close()
  process.exit(2)
}
for (const name of order) {
  // Every group starts from the same ground: no emulated media, no touch emulation.
  await b.media([])
  await b.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  await b.send('Emulation.setEmitTouchEventsForMouse', { enabled: false })
  try {
    await groups.get(name)()
  } catch (error) {
    check(`group ${name} ran to the end`, false, error.message)
  }
}

console.log(`\n${count()} checks (groups: ${order.join(', ')})`)
await b.close()
process.exit(done())
