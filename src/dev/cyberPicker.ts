/** The A/B/C picker for the Cyberpunk sound candidates, at the top of the sound lab. Picks stay in this browser. */
import { VOLUME, playNotes } from '../lib/sound'
import { candidates, type Version } from './cyberVersions'
import { gains } from './cyberGains'

const KEY = 'sound-lab:cyber-picks'
const VERSIONS: Version[] = ['A', 'B', 'C']
type Choice = Version | 'None'
const picks: Record<string, { choice?: Choice; note?: string }> = JSON.parse(localStorage.getItem(KEY) ?? '{}')

function element<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, string | number | boolean> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  Object.assign(node, props)
  node.append(...children)
  return node
}

export function cyberPicker(): HTMLElement {
  const result = element('textarea', { readOnly: true, rows: candidates.length + 1, className: 'lab-settings', ariaLabel: 'Your picks' })
  const count = element('p', { className: 'lab-note' })
  count.setAttribute('role', 'status')

  const save = () => {
    localStorage.setItem(KEY, JSON.stringify(picks))
    const done = candidates.filter(({ name }) => picks[name]?.choice).length
    count.textContent = `${done} of ${candidates.length} picked`
    result.value = ['Cyberpunk sound picks', ...candidates.map(({ name }) => `${name}: ${picks[name]?.choice ?? '-'}${picks[name]?.note ? ` (${picks[name].note})` : ''}`)].join('\n')
  }

  const rows = candidates.map(({ name, where, versions }, row) => {
    const radio = (choice: Choice) => {
      const input = element('input', { type: 'radio', name: `pick-${row}`, checked: picks[name]?.choice === choice })
      input.addEventListener('change', () => {
        picks[name] = { ...picks[name], choice }
        save()
      })
      return element('label', { className: 'pick-choice' }, input, choice === 'None' ? 'None of these' : `Pick ${choice}`)
    }
    const note = element('input', { type: 'text', className: 'pick-note', value: picks[name]?.note ?? '', placeholder: 'Optional note, e.g. shorter', ariaLabel: `Note for ${name}` })
    note.addEventListener('input', () => {
      picks[name] = { ...picks[name], note: note.value }
      save()
    })
    return element(
      'section',
      { className: 'lab-cue' },
      element('h3', {}, name),
      element('p', {}, where),
      element(
        'div',
        { className: 'lab-row' },
        ...VERSIONS.map((version) => {
          const play = element('button', { type: 'button', textContent: `\u25B6 ${version}`, ariaLabel: `Play ${name}, version ${version}` })
          play.addEventListener('click', () => playNotes(versions[version], VOLUME * gains[name][version], true))
          return element('div', { className: 'pick-version' }, play, radio(version))
        }),
        radio('None'),
      ),
      note,
    )
  })

  const copy = element('button', { type: 'button', className: 'secondary', textContent: 'Copy my picks' })
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(result.value)
      copy.textContent = 'Copied'
    } catch {
      result.select()
      copy.textContent = 'Select and copy manually'
    }
    window.setTimeout(() => (copy.textContent = 'Copy my picks'), 1500)
  })

  save()
  return element(
    'div',
    { className: 'lab-picker' },
    element('style', {
      textContent: `
      .lab-picker { display: grid; gap: 1.25rem; padding-bottom: 2rem; border-bottom: 2px solid var(--color-border-strong); }
      .lab-cue h3 { font-family: var(--font-display); font-size: 1.15rem; text-transform: uppercase; }
      .pick-version { display: grid; justify-items: center; gap: .25rem; }
      .pick-version button { min-width: 6rem; }
      .pick-choice { display: flex; align-items: center; gap: .4rem; min-height: 44px; cursor: pointer; }
      .pick-note { width: 100%; min-height: 44px; padding: .4rem .6rem; border: 1px solid var(--color-border-strong); background: var(--color-surface); color: var(--color-text); }
    `,
    }),
    element('h2', {}, 'Cyberpunk: pick a version of each'),
    element('p', { className: 'lab-note' }, 'A is soft and minimal, B is digital ticks and grains, C is rounder and deeper. All are matched in loudness. Pick one for each, or \u201CNone of these\u201D, then copy your picks and paste them back.'),
    count,
    ...rows,
    result,
    element('div', { className: 'lab-row' }, copy),
  )
}
