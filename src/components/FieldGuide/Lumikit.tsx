import { memo } from 'react'

/** Lumikit, the original lantern-tailed guide (28x22 pixel sprite, ported from docs/mockups/field-guide-data.js). */
export type LumikitMode = 'day' | 'night' | 'ember'
type Run = [number, number, string]

const runs: Run[] = [
  // ears
  [0, 9, 'o'], [0, 24, 'o'], [1, 9, 'oGo'], [1, 22, 'oGo'], [2, 9, 'oGgo'], [2, 21, 'ogGo'], [3, 9, 'oGggooooooooggGo'],
  // head
  [4, 8, 'o' + 'b'.repeat(16) + 'o'], [4, 10, 'lll'],
  ...[5, 6, 7, 8, 9, 10, 11].map((r): Run => [r, 7, 'o' + 'b'.repeat(18) + 'o']), [5, 9, 'll'], [6, 8, 'l'],
  [12, 8, 'o' + 'b'.repeat(16) + 'o'], [13, 9, 'o' + 'b'.repeat(14) + 'o'],
  // face
  [10, 12, 'cccccccccc'], [11, 11, 'cccccccccccc'], [12, 12, 'cccccccccc'], [13, 13, 'cccccccc'],
  [10, 16, 'nn'], [10, 9, 'pp'], [10, 23, 'pp'], [12, 15, 'm'], [12, 18, 'm'],
  // body
  [14, 9, 'o' + 'b'.repeat(14) + 'o'], [14, 13, 'cccccccc'],
  ...[15, 16, 17, 18, 19].map((r): Run => [r, 8, 'o' + 'b'.repeat(16) + 'o']),
  ...[15, 16, 17, 18, 19].map((r): Run => [r, 12, 'cccccccccc']), ...[16, 17, 18, 19].map((r): Run => [r, 23, 'dd']),
  [20, 9, 'o' + 'b'.repeat(14) + 'o'], [20, 11, 'ccc'], [20, 20, 'ccc'], [21, 9, 'o'.repeat(16)],
  // a leaf scarf
  [14, 10, 'Ggg'], [14, 21, 'ggG'],
]
const tailRuns: Run[] = [
  [8, 3, 'obo'], [9, 3, 'obo'], [10, 3, 'obo'], [11, 3, 'obbo'], [12, 3, 'obbo'], [13, 3, 'obbbo'], [14, 4, 'obbbo'],
  [15, 5, 'obbbb'], [16, 5, 'olbbb'], [17, 6, 'obbb'], [18, 7, 'obb'], [19, 7, 'oo'],
]
const lanternRuns: Run[] = [[2, 3, 'oo'], [3, 2, 'otto'], [4, 1, 'otyyto'], [5, 1, 'otyyto'], [6, 1, 'otyyto'], [7, 2, 'otto']]
const eyeRuns: Run[] = [[7, 11, 'hee'], [8, 11, 'eee'], [9, 11, 'eee'], [7, 20, 'hee'], [8, 20, 'eee'], [9, 20, 'eee']]

const palettes: Record<LumikitMode, Record<string, string>> = {
  day: { o: '#0a1626', b: '#3f7fa8', l: '#6fb0d0', d: '#2c5d80', c: '#e8efe9', g: '#b7f36b', G: '#6aa83a', e: '#07111f', h: '#f4f7f5', n: '#07111f', m: '#2c5d80', p: '#ffb48a', t: '#ff8a3d', y: '#ffe2a8' },
  night: { o: '#02060c', b: '#1c4161', l: '#2c5d80', d: '#143049', c: '#3c5f7a', g: '#5f9a46', G: '#3d6b2e', e: '#73e6e8', h: '#f4f7f5', n: '#0a1626', m: '#1c4161', p: '#1c4161', t: '#73e6e8', y: '#e9ffff' },
  ember: { o: '#1a0f08', b: '#3f7fa8', l: '#ffb48a', d: '#2c5d80', c: '#f6e6d6', g: '#b7f36b', G: '#6aa83a', e: '#1a0f08', h: '#fff4e0', n: '#1a0f08', m: '#2c5d80', p: '#ff9a6a', t: '#ff8a3d', y: '#ffe2a8' },
}

function paint(list: Run[], p: Record<string, string>) {
  return list.flatMap(([r, c, cells], j) =>
    [...cells].map((ch, i) => (ch === '.' ? null : <rect key={`${j}-${i}`} x={c + i} y={r} width={1} height={1} fill={p[ch]} />)),
  )
}

/** With no label the sprite is decorative and hidden from assistive tech. */
export const Lumikit = memo(function Lumikit({ mode = 'day', label }: { mode?: LumikitMode; label?: string }) {
  const p = palettes[mode]
  return (
    <svg className="lumikit" viewBox="0 0 28 22" shapeRendering="crispEdges" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <g className="lk-tail">{paint(tailRuns, p)}<g className="lk-lantern">{paint(lanternRuns, p)}</g></g>
      <g className="lk-body">{paint(runs, p)}<g className="lk-eyes">{paint(eyeRuns, p)}</g></g>
    </svg>
  )
})
