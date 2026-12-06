/*
 * Applies the saved design mode and color theme to <html> before the page
 * paints, so a returning visitor never sees a flash of the wrong theme.
 *
 * It is a separate file, not an inline <script>, because the Content Security
 * Policy only allows scripts from the site itself (script-src 'self').
 * Keep the keys and values in sync with src/lib/preferences.ts (a test checks this).
 */
;(function () {
  var root = document.documentElement
  var design = null
  var theme = null
  try {
    design = localStorage.getItem('portfolio:design')
    theme = localStorage.getItem('portfolio:color-theme')
  } catch {
    // Storage blocked: use the defaults below.
  }
  if (design !== 'classic' && design !== 'pixel') design = 'pixel'
  if (theme !== 'day' && theme !== 'night') {
    theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day'
  }
  root.setAttribute('data-design', design)
  root.setAttribute('data-color-theme', theme)
  // Each design has its own "C" favicon; src/lib/preferences.ts swaps it on a live switch.
  var icon = document.querySelector('link[rel="icon"]')
  if (icon) icon.setAttribute('href', design === 'classic' ? '/favicon-cyber.svg' : '/favicon-pixel.svg')

  // Cyberpunk entry gate: cover the page until React opens the gate, so the
  // site never flashes before it. Same rule as shouldShowGate in
  // src/lib/gate.ts: Cyberpunk, not yet seen this session, top-of-page hash.
  if (design === 'classic') {
    var seen = false
    try {
      seen = window.sessionStorage.getItem('portfolio:gate-seen') === '1'
    } catch {
      // Session storage blocked: show the gate (once per page load).
    }
    var hash = window.location.hash
    if (!seen && (hash === '' || hash === '#' || hash === '#top' || hash === '#main')) {
      root.setAttribute('data-gate', 'pending')
    }
  }
})()
