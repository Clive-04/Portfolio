// Shared, dependency-free DevTools-protocol helpers for the browser QA scripts.
// Launches an installed Edge or Chrome headless and returns a small client.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const BROWSERS = [
  process.env.QA_BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean)

/** Starts a headless browser and connects to its first page. */
export async function launch() {
  const browserPath = BROWSERS.find((p) => existsSync(p))
  if (!browserPath) throw new Error('No Edge or Chrome found; set QA_BROWSER to its path.')
  const port = 9600 + Math.floor(Math.random() * 300)
  const profile = mkdtempSync(join(tmpdir(), 'qa-cdp-'))
  const browser = spawn(
    browserPath,
    ['--headless=new', '--disable-extensions', '--no-first-run', '--no-default-browser-check', '--disable-gpu',
      '--hide-scrollbars', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank'],
    { stdio: 'ignore' },
  )
  const killTree = () => {
    if (!browser.pid) return
    if (process.platform === 'win32') {
      spawnSync('taskkill', ['/PID', String(browser.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true })
    } else {
      browser.kill('SIGKILL')
    }
  }
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => (killTree(), process.exit(130)))
  let targets = []
  for (let i = 0; i < 60 && !targets.some((t) => t.type === 'page'); i++) {
    await sleep(200)
    targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((r) => r.json(), () => [])
  }
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((r) => ws.addEventListener('open', r, { once: true }))
  let id = 0
  const pending = new Map()
  const listeners = []
  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data)
    if (msg.id) pending.get(msg.id)?.(msg)
    else for (const fn of listeners) fn(msg)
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
  /**
   * Polls `expression` (page JavaScript, may be async) until it is truthy, then returns its value.
   * On timeout it returns the last value instead of throwing, so the check that follows reports the failure.
   * Errors while polling (a page mid-navigation) count as "not yet".
   */
  const waitFor = async (expression, timeoutMs = 5000, intervalMs = 20) => {
    const end = Date.now() + timeoutMs
    for (;;) {
      const value = await evaluate(expression).catch(() => undefined)
      if (value || Date.now() >= end) return value
      await sleep(intervalMs)
    }
  }
  const key = async (k, code, modifiers = 0) => {
    await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code: k, windowsVirtualKeyCode: code, modifiers })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: code, modifiers })
  }
  const size = (width, height, mobile = false) =>
    send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile })
  const media = (features) => send('Emulation.setEmulatedMedia', { features })
  await send('Runtime.enable')
  await send('Page.enable')
  await send('Page.bringToFront')
  await send('Emulation.setFocusEmulationEnabled', { enabled: true })
  const close = async () => {
    ws.close()
    killTree()
    await sleep(300)
    try {
      rmSync(profile, { recursive: true, force: true })
    } catch {
      // The browser can hold its profile briefly; the OS temp cleanup removes it later.
    }
  }
  return { send, evaluate, waitFor, key, size, media, onEvent: (fn) => { listeners.push(fn); return () => { const at = listeners.indexOf(fn); if (at >= 0) listeners.splice(at, 1) } }, close }
}

/** A Passed/Failed reporter; `done()` prints the total and returns the exit code. */
export function reporter() {
  const results = []
  return {
    check(name, ok, detail = '') {
      results.push(ok)
      console.log(`${ok ? 'Passed' : 'Failed'}  ${name}${detail ? ` — ${detail}` : ''}`)
    },
    count: () => results.length,
    done() {
      const failed = results.filter((r) => !r).length
      console.log(`\n${results.length - failed} passed, ${failed} failed`)
      return failed ? 1 : 0
    },
  }
}
