// Browser checks for the Cyberpunk shell (design stored as `classic`):
// the dot line, phone menu, themed headings and chips, and that Pixel is untouched.
// Spec: docs/superpowers/specs/2026-11-27-cyberpunk-shell-design.md
//
//   npm run dev               (in one terminal)
//   npm run qa:cyberpunk      (in another; QA_URL to change the address)
//
// Headless, so animation frames run whether or not any window is visible.
import { launch, reporter, sleep } from './cdp.mjs'

const URL = process.env.QA_URL ?? 'http://localhost:5173/'
const b = await launch()
const { check, done } = reporter()

/** Loads the page with saved preferences, optionally at a #hash. */
async function open({ design = 'classic', width = 1280, height = 800, mobile = false, hash = '', theme = 'day' } = {}) {
  await b.size(width, height, mobile)
  await b.send('Page.navigate', { url: URL })
  await sleep(400)
  await b.evaluate(`localStorage.clear(); localStorage.setItem('portfolio:sound-prompt-dismissed','true'); localStorage.setItem('portfolio:color-theme','${theme}'); localStorage.setItem('portfolio:design','${design}'); history.scrollRestoration = 'manual'`)
  await b.send('Page.navigate', { url: URL + hash })
  await sleep(1800)
}
const rail = `document.querySelector('[data-sync-rail]')`
const state = `(() => { const r = ${rail}; return r ? { current: r.querySelector('[aria-current]')?.dataset.node ?? null, states: [...r.querySelectorAll('a')].map((a) => a.dataset.state).join(',') } : null })()`
const exposedNavs = `[...document.querySelectorAll('nav')].filter((n) => !n.closest('dialog') && getComputedStyle(n).display !== 'none').map((n) => n.getAttribute('aria-label'))`
const scrollToId = (id) => b.evaluate(`document.getElementById('${id}').scrollIntoView({ behavior: 'instant' }); new Promise((r) => setTimeout(r, 900))`)

await b.media([])

// ---------- Desktop: dot line ----------
await open()
let navs = await b.evaluate(exposedNavs)
check('rail: one nav exposed per breakpoint (desktop)', navs.length === 1 && navs[0] === 'Sections', navs.join(', '))
const names = await b.evaluate(`[...${rail}.querySelectorAll('a')].map((a) => a.textContent.replace(/\\s+/g, ' ').trim())`)
check(
  'rail: six nodes with accessible names',
  JSON.stringify(names) ===
    JSON.stringify(['Identity shard (About)', 'Gig archive (Projects)', 'Cyberware loadout (Skills)', 'Personnel shard (Résumé)', 'Verified credentials (Certifications)', 'Secure comms (Contact)']),
  names.join(' | '),
)
let s = await b.evaluate(state)
check('rail: no current node at the hero', s.current === null, JSON.stringify(s))
await scrollToId('skills')
s = await b.evaluate(state)
check('rail: scroll marks passed/current/upcoming', s.states === 'passed,passed,current,upcoming,upcoming,upcoming', s.states)
await b.evaluate(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); new Promise((r) => setTimeout(r, 900))`)
await b.evaluate(`document.querySelector('footer a[href="#top"]').click(); new Promise((r) => { const t = Date.now(); (function wait() { if (scrollY < 2 || Date.now() - t > 4000) setTimeout(r, 600); else requestAnimationFrame(wait) })() })`)
s = await b.evaluate(state)
check('rail: Back to top clears the current node', s.current === null, JSON.stringify(s))

// Keyboard: Tab from "Switch to Pixel" reaches the first dot; five more reach the last.
await b.evaluate(`window.scrollTo({ top: 0, behavior: 'instant' }); [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to Pixel').focus()`)
const label = `new Promise((r) => setTimeout(() => { const a = document.activeElement, h = a.querySelector('[data-holo]'); const q = h?.getBoundingClientRect(); r({ node: a.dataset?.node, opacity: h && getComputedStyle(h).opacity, inside: !!q && q.left >= 0 && q.right <= innerWidth && q.top >= 0 && q.bottom <= innerHeight, ring: getComputedStyle(a).outlineStyle + ' ' + getComputedStyle(a).outlineColor }) }, 350))`
await b.key('Tab', 9)
const first = await b.evaluate(label)
for (let i = 0; i < 5; i++) await b.key('Tab', 9)
const last = await b.evaluate(label)
check(
  'focused labels stay in viewport',
  first.node === 'about' && last.node === 'contact' && [first, last].every((x) => x.opacity === '1' && x.inside && x.ring === 'solid rgb(0, 240, 255)'),
  JSON.stringify({ first, last }),
)

// The fixed dot line must never sit over page content (spec 5.3), including at mid widths.
for (const width of [1024, 1280]) {
  await open({ width, height: 800 })
  const gap = await b.evaluate(`(() => {
    const railLeft = ${rail}.querySelector('ol').getBoundingClientRect().left
    const contentRight = Math.max(...[...document.querySelectorAll('main section > div, header > div')].map((e) => e.getBoundingClientRect().right - parseFloat(getComputedStyle(e).paddingRight)))
    return Math.round(railLeft - contentRight)
  })()`)
  check(`rail: never overlaps content at ${width}px`, gap >= 4, `gap ${gap}px`)
}

// ---------- Deep link and design switching ----------
await open({ hash: '#projects' })
s = await b.evaluate(state)
check('deep link marks its node current', s.current === 'projects', JSON.stringify(s))

await open({ design: 'pixel' })
await scrollToId('skills')
await b.evaluate(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to Cyberpunk').click(); new Promise((r) => setTimeout(r, 900))`)
s = await b.evaluate(state)
navs = await b.evaluate(exposedNavs)
const toPixel = await b.evaluate(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to Pixel').click(); new Promise((r) => setTimeout(() => r({ rail: !!${rail}, navs: ${exposedNavs} }), 900))`)
check(
  'design switch keeps one exposed nav',
  s?.current === 'skills' && navs.length === 1 && navs[0] === 'Sections' && !toPixel.rail && toPixel.navs.length === 1,
  JSON.stringify({ afterCyberpunk: { ...s, navs }, afterPixel: toPixel }),
)

// ---------- Headings and chips ----------
await open()
const headings = await b.evaluate(`({ projects: document.getElementById('projects-heading').textContent.replace(/\\s+/g, ' ').trim(), contact: document.getElementById('contact-heading').textContent.replace(/\\s+/g, ' ').trim() })`)
check('headings: themed with short anchors', headings.projects === 'Gig archive Projects' && headings.contact === 'Secure comms Contact', JSON.stringify(headings))
const chip = await b.evaluate(`document.querySelector('#projects li [data-cyber-status]').parentElement.textContent.replace(/\\s+/g, ' ').trim()`)
check('chips: themed + plain', chip === 'Contract closed · Completed', chip)

// ---------- Reduced motion and forced colors ----------
await b.media([{ name: 'prefers-reduced-motion', value: 'reduce' }])
await open()
await b.evaluate(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to Pixel').focus()`)
await b.key('Tab', 9)
// A transition always reports its start value in the frame it begins, so read after 30 ms:
// reduced motion is fully shown by then (normal motion is still mid-fade at about 0.56).
const instant = await b.evaluate(`new Promise((r) => setTimeout(() => { const h = document.activeElement.querySelector('[data-holo]'); r({ opacity: getComputedStyle(h).opacity, duration: getComputedStyle(h).transitionDuration }) }, 30))`)
check('reduced motion: label shows instantly', instant.opacity === '1' && parseFloat(instant.duration) < 0.001, JSON.stringify(instant))
await b.media([{ name: 'forced-colors', value: 'active' }])
await open()
await b.evaluate(`[...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Switch to Pixel').focus()`)
await b.key('Tab', 9)
const forced = await b.evaluate(`new Promise((r) => setTimeout(() => { const a = document.activeElement, d = a.querySelector('[class*=dot]'); r({ dotBorder: getComputedStyle(d).borderTopStyle, outline: getComputedStyle(a).outlineStyle }) }, 350))`)
check('forced colors: dots and focus visible', forced.dotBorder === 'solid' && forced.outline === 'solid', JSON.stringify(forced))
await b.media([])

// ---------- Phones ----------
await open({ width: 390, height: 844, mobile: true })
navs = await b.evaluate(exposedNavs)
check('rail: one nav exposed per breakpoint (phone)', navs.length === 1 && navs[0] === 'Main', navs.join(', '))
await scrollToId('skills')
const phone = await b.evaluate(`(async () => {
  const btn = document.querySelector('header button[aria-expanded]')
  btn.click(); await new Promise((r) => setTimeout(r, 400))
  const opened = btn.getAttribute('aria-expanded')
  const row = [...document.querySelectorAll('header nav a')].find((a) => a.getAttribute('href') === '#certifications')
  row.click(); await new Promise((r) => setTimeout(r, 2000))
  const top = document.getElementById('certifications').getBoundingClientRect().top
  const strip = document.querySelector('header').getBoundingClientRect()
  return { opened, closed: btn.getAttribute('aria-expanded'), top: Math.round(top), stripTop: Math.round(strip.top), stripHeight: Math.round(strip.height) }
})()`)
check(
  'phone menu row closes and lands below the strip',
  phone.opened === 'true' && phone.closed === 'false' && phone.stripTop === 0 && phone.top >= phone.stripHeight - 1 && phone.top <= phone.stripHeight + 40,
  JSON.stringify(phone),
)
for (const open320 of [false, true]) {
  await open({ width: 320, height: 640, mobile: true })
  if (open320) await b.evaluate(`document.querySelector('header button[aria-expanded]').click(); new Promise((r) => setTimeout(r, 400))`)
  const over = await b.evaluate(`document.documentElement.scrollWidth - document.documentElement.clientWidth`)
  check(`cyber 320px: no horizontal overflow (menu ${open320 ? 'open' : 'closed'})`, over <= 0, `${over}px`)
}

// ---------- Pixel is untouched ----------
await open({ design: 'pixel' })
const pixelMarkup = await b.evaluate(`['[data-sync-rail]', '[data-kicker]', '[data-cyber-status]'].filter((q) => document.querySelector(q))`)
check('pixel: no Cyberpunk markup', pixelMarkup.length === 0, pixelMarkup.join(', ') || 'none')
await b.evaluate(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); new Promise((r) => setTimeout(r, 900))`)
const before = await b.evaluate(`document.querySelector('header nav [aria-current]')?.getAttribute('href') ?? null`)
await b.evaluate(`document.querySelector('footer a[href="#top"]').click(); new Promise((r) => { const t = Date.now(); (function wait() { if (scrollY < 2 || Date.now() - t > 4000) setTimeout(r, 600); else requestAnimationFrame(wait) })() })`)
const after = await b.evaluate(`document.querySelector('header nav [aria-current]')?.getAttribute('href') ?? null`)
check('pixel: aria-current unchanged after Back to top (existing behavior, D11)', before !== null && after !== null, JSON.stringify({ before, after }))

await b.close()
process.exit(done())
