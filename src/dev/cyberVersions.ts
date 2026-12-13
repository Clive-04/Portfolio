/**
 * Candidates for the Cyberpunk sounds, heard only in the sound lab. Clive picks one version of each by ear;
 * the winners then replace `src/lib/cyberCues.ts` and this file goes away.
 *
 * Character (decided 2026-12-13): a sleek hacker interface. Clean and precise, little bass.
 * A is soft and minimal, B is digital (grains of data), C is rounder and deeper.
 */
import type { Note } from '../lib/sound'

export type Version = 'A' | 'B' | 'C'

export interface Candidate {
  name: string
  where: string
  /** Loudness targets differ: big moments stand out, sounds heard often sit back. */
  weight: 'moment' | 'button' | 'often'
  versions: Record<Version, Note[]>
}

/** A tiny dry click. */
const tick = (at: number, freq = 3000, level = 0.6): Note => ({ freq: 1, at, dur: 0.018, wave: 'noise', level, filter: { type: 'bandpass', from: freq, q: 3 } })
/** A plain soft tone; give `to` to slide it and `attack` to let it swell. */
const tone = (at: number, freq: number, dur: number, level = 1, to?: number, attack?: number): Note => ({ freq, to, at, dur, wave: 'sine', level, attack })
/** A tone with a digital edge that fades as it rings. */
const data = (at: number, freq: number, dur: number, level = 1, ratio = 2, depth = 1, to?: number): Note => ({ freq, to, at, dur, wave: 'sine', level, fm: { ratio, depth } })
/** Moving air. */
const air = (at: number, dur: number, from: number, to: number, level = 0.5, attack = dur * 0.5): Note => ({ freq: 1, at, dur, wave: 'noise', level, attack, filter: { type: 'bandpass', from, to, q: 1.2 } })
/** A warm, filtered hum. */
const hum = (at: number, freq: number, dur: number, level = 0.6, attack = dur * 0.5, to?: number, bright = 900): Note => ({ freq, to, at, dur, wave: 'sawtooth', level, attack, spread: 9, filter: { type: 'lowpass', from: bright * 0.4, to: bright, q: 1 } })
/** `count` grains from `at` over `dur`, closing up as they go: data gathering speed. */
const stream = (at: number, dur: number, count: number, make: (at: number, progress: number, i: number) => Note): Note[] =>
  Array.from({ length: count }, (_, i) => make(at + dur * (1 - (1 - i / count) ** 1.8), i / count, i))

const SCALE = [587.33, 698.46, 880, 1046.5, 1174.66, 1396.91, 1760]
const pick = (i: number) => SCALE[(i * 3) % SCALE.length]

// Dive beats (heroDive.ts): the shard forms from 0, reaches the socket at 1.82, seats at 2.32, warps at 2.84.
// Viewer beats (holoTimeline.ts): the emitter flares at 0.24, the cone rises from 0.48, the panels settle at 1.3.
export const candidates: Candidate[] = [
  {
    name: 'Dive',
    where: 'Dive into the net: the shard forms, clicks into the socket, then the rush into the first section',
    weight: 'moment',
    versions: {
      A: [
        air(0, 1.9, 500, 2600, 0.35, 1.6), tone(0.1, 293.66, 1.8, 0.4, 440, 1.5),
        tick(2.32, 2400, 1.2), tone(2.32, 587.33, 0.3, 0.9), tone(2.36, 880, 0.4, 0.5),
        air(2.8, 0.65, 900, 4200, 0.8, 0.3), tone(2.84, 440, 0.5, 0.4, 880, 0.2),
      ],
      B: [
        ...stream(0, 1.85, 26, (at, p, i) => data(at, pick(i), 0.05, 0.25 + p * 0.45, 2, 0.8)), air(0.6, 1.3, 1200, 3800, 0.25, 1.1),
        tick(2.3, 3400, 1), tick(2.34, 2200, 1.2), data(2.34, 1174.66, 0.2, 0.7, 1.5, 1.2),
        ...stream(2.82, 0.4, 12, (at, p) => data(at, 880 + p * 1400, 0.04, 0.5, 2, 0.8)), air(2.84, 0.6, 1400, 5200, 0.6, 0.25),
      ],
      C: [
        hum(0, 146.83, 1.9, 0.8, 1.7, 220, 1100), ...stream(0.5, 1.3, 9, (at, p) => tone(at, 293.66 + p * 146, 0.09, 0.3 + p * 0.3)),
        tick(2.32, 1500, 1.3), tone(2.32, 196, 0.35, 1.3, 146.83), tone(2.34, 440, 0.3, 0.5),
        air(2.8, 0.7, 2600, 500, 0.8, 0.22), hum(2.84, 220, 0.6, 0.7, 0.15, 146.83, 1400),
      ],
    },
  },
  {
    name: 'Open a project',
    where: 'Project cards: the hologram flickers on, then the panels rise',
    weight: 'moment',
    versions: {
      A: [
        tone(0.2, 1318.51, 0.05, 0.4), tone(0.31, 1318.51, 0.05, 0.5), tone(0.48, 1318.51, 0.9, 0.5, undefined, 0.2), tone(0.48, 1324, 0.9, 0.4, undefined, 0.3),
        tone(0.48, 659.25, 0.95, 0.45, undefined, 0.35),
      ],
      B: [
        ...[0.2, 0.24, 0.33, 0.37, 0.41].map((at) => data(at, 1975.53, 0.025, 0.5, 1.01, 2)), data(0.5, 987.77, 0.9, 0.7, 1.005, 1.5),
        air(0.5, 0.8, 2200, 4800, 0.3, 0.5), ...[0.8, 0.95, 1.1, 1.25].map((at, i) => tick(at, 3200 + i * 300, 0.45)),
      ],
      C: [
        hum(0.2, 220, 0.07, 0.9, 0.01, undefined, 1800), hum(0.32, 220, 0.07, 1, 0.01, undefined, 1800), hum(0.48, 220, 1, 0.9, 0.12, undefined, 1500),
        hum(0.48, 329.63, 1, 0.6, 0.4, undefined, 1500), tone(1.26, 659.25, 0.3, 0.5),
      ],
    },
  },
  {
    name: 'Close a project',
    where: 'Close button, Esc, or clicking outside: the light switches off',
    weight: 'button',
    versions: {
      A: [tone(0, 1318.51, 0.16, 0.7, 659.25), tone(0.2, 1318.51, 0.04, 0.35)],
      B: [data(0, 987.77, 0.14, 0.8, 1.005, 1.5), data(0.18, 987.77, 0.025, 0.6, 1.005, 2), data(0.24, 740, 0.025, 0.5, 1.005, 2), tick(0.3, 1800, 0.6)],
      C: [hum(0, 329.63, 0.35, 1, 0.01, 196, 1200), tick(0.26, 1200, 0.8)],
    },
  },
  {
    name: 'Switch project',
    where: 'The project menu inside the viewer: one hologram sinks, the next rises',
    weight: 'button',
    versions: {
      A: [tone(0, 1318.51, 0.3, 0.6, 880), tone(0.42, 880, 0.5, 0.6, 1318.51, 0.25)],
      B: [...stream(0, 0.3, 7, (at, p) => data(at, 1760 - p * 900, 0.03, 0.5, 1.005, 1.5)), ...stream(0.45, 0.4, 7, (at, p) => data(at, 880 + p * 900, 0.03, 0.5, 1.005, 1.5))],
      C: [hum(0, 329.63, 0.4, 0.9, 0.02, 220, 1200), hum(0.4, 220, 0.6, 0.9, 0.35, 329.63, 1500)],
    },
  },
  {
    name: 'Section change',
    where: 'Desktop: every scroll step or section link, while the screen tears for 0.4 s',
    weight: 'often',
    versions: {
      A: [air(0, 0.05, 1800, 1800, 0.7, 0.005), air(0.09, 0.05, 1400, 1400, 0.5, 0.005), tone(0.15, 440, 0.12, 0.5, 392)],
      B: [...[0, 0.03, 0.06, 0.12, 0.15].map((at, i) => data(at, [880, 880, 932, 698, 698][i], 0.018, 0.6, 1.5, 1.5))],
      C: [hum(0, 220, 0.04, 1, 0.004, undefined, 1400), hum(0.07, 207.65, 0.04, 0.8, 0.004, undefined, 1000), hum(0.14, 196, 0.16, 0.9, 0.01, undefined, 900)],
    },
  },
  {
    name: 'Skill category',
    where: 'Skills: choosing a category, its wires light up',
    weight: 'button',
    versions: {
      A: [tone(0, 392, 0.3, 0.8, 587.33, 0.12), tone(0.16, 880, 0.2, 0.4)],
      B: [...[392, 523.25, 587.33, 783.99].map((f, i) => data(i * 0.045, f, 0.07, 0.6, 2, 1))],
      C: [hum(0, 196, 0.32, 1, 0.16, 293.66, 1600), tone(0.2, 587.33, 0.16, 0.5)],
    },
  },
  {
    name: 'Skill',
    where: 'Skills: choosing one skill or one project on the board',
    weight: 'often',
    versions: {
      A: [tone(0, 1046.5, 0.07, 0.7)],
      B: [tick(0, 3600, 0.5), data(0.004, 1567.98, 0.04, 0.5, 2, 1)],
      C: [tone(0, 523.25, 0.08, 1), tick(0, 1800, 0.4)],
    },
  },
  {
    name: 'Process stage',
    where: 'How it works: the packet runs along the cable, then the stage lights up at 0.5 s',
    weight: 'button',
    versions: {
      A: [tone(0, 440, 0.48, 0.45, 880, 0.35), tone(0.5, 880, 0.3, 0.8), tone(0.5, 1318.51, 0.35, 0.4)],
      B: [tick(0, 2600, 0.7), ...stream(0.07, 0.42, 9, (at, p) => data(at, 698.46 + p * 480, 0.025, 0.4, 2, 1)), data(0.5, 1174.66, 0.25, 0.7, 1.5, 1.2)],
      C: [tick(0, 1500, 0.8), hum(0.02, 220, 0.48, 0.7, 0.4, 293.66, 1300), tone(0.5, 440, 0.35, 1), tone(0.5, 659.25, 0.35, 0.5)],
    },
  },
  {
    name: 'Flip a badge',
    where: 'Certifications: turning a badge over',
    weight: 'button',
    versions: {
      A: [air(0, 0.22, 900, 2800, 0.7, 0.12), tone(0.22, 783.99, 0.14, 0.6)],
      B: [air(0, 0.16, 1600, 3600, 0.5, 0.08), data(0.16, 1396.91, 0.03, 0.6, 2, 1), data(0.21, 1396.91, 0.03, 0.6, 2, 1), data(0.26, 1864.66, 0.07, 0.6, 2, 1)],
      C: [air(0, 0.24, 500, 1500, 0.9, 0.14), tick(0.23, 1300, 1), tone(0.23, 349.23, 0.16, 0.9)],
    },
  },
  {
    name: 'Run a command',
    where: 'Contact: a quick command or Run; the command types out, then the reply',
    weight: 'button',
    versions: {
      A: [...[0, 0.07, 0.13, 0.21].map((at, i) => tick(at, 1900 + (i % 2) * 300, 0.7)), tone(0.34, 659.25, 0.12, 0.6), tone(0.44, 880, 0.22, 0.6)],
      B: [...[0, 0.05, 0.09, 0.15, 0.19, 0.24].map((at, i) => tick(at, 2800 + (i % 3) * 500, 0.7)), data(0.34, 1046.5, 0.04, 0.6, 1.5, 1), data(0.4, 1046.5, 0.04, 0.6, 1.5, 1), data(0.46, 1567.98, 0.1, 0.6, 1.5, 1)],
      C: [...[0, 0.08, 0.15, 0.24].map((at, i) => tick(at, 1100 + (i % 2) * 200, 1)), tone(0.36, 329.63, 0.3, 1), tone(0.38, 493.88, 0.3, 0.5)],
    },
  },
  {
    name: 'Copy',
    where: 'Contact: copying the email or phone number',
    weight: 'button',
    versions: {
      A: [tone(0, 880, 0.06, 0.7), tone(0.07, 880, 0.12, 0.6)],
      B: [data(0, 1567.98, 0.03, 0.6, 2, 1), data(0.05, 2093, 0.06, 0.6, 2, 1)],
      C: [tick(0, 1400, 0.9), tone(0.05, 493.88, 0.14, 1)],
    },
  },
  {
    name: 'Section link',
    where: 'Menu links on phones, and any link to another part of the page',
    weight: 'often',
    versions: {
      A: [tone(0, 698.46, 0.09, 0.8, 783.99)],
      B: [tick(0, 2800, 0.8), data(0.01, 932.33, 0.04, 0.6, 1.5, 1)],
      C: [tick(0, 1300, 0.8), tone(0, 349.23, 0.1, 1, 392)],
    },
  },
  {
    name: 'Open a menu',
    where: 'The phone menu and the project menu',
    weight: 'button',
    versions: {
      A: [tone(0, 523.25, 0.16, 0.7, 783.99, 0.05)],
      B: [data(0, 783.99, 0.035, 0.6, 2, 1), data(0.05, 1174.66, 0.06, 0.6, 2, 1)],
      C: [hum(0, 261.63, 0.18, 1, 0.07, 392, 1500), tick(0.14, 1500, 0.5)],
    },
  },
  {
    name: 'Close a menu',
    where: 'Closing a menu or the profile window, turning Sound off',
    weight: 'button',
    versions: {
      A: [tone(0, 783.99, 0.16, 0.7, 523.25)],
      B: [data(0, 1174.66, 0.035, 0.6, 2, 1), data(0.05, 783.99, 0.06, 0.6, 2, 1)],
      C: [hum(0, 392, 0.18, 1, 0.01, 261.63, 1300)],
    },
  },
  {
    name: 'Filter',
    where: 'Certifications: the filter buttons',
    weight: 'button',
    versions: {
      A: [tone(0, 622.25, 0.05, 0.7), tone(0.04, 932.33, 0.08, 0.5)],
      B: [tick(0, 3200, 0.8), tick(0.04, 2400, 0.8), data(0.045, 1244.51, 0.04, 0.5, 1.5, 1)],
      C: [tick(0, 1600, 1), tone(0.01, 415.3, 0.1, 1)],
    },
  },
  {
    name: 'Previous / Next',
    where: 'Viewer panels and badges: the next one slides in',
    weight: 'button',
    versions: {
      A: [air(0, 0.2, 1000, 2400, 0.7, 0.1), tone(0.04, 587.33, 0.14, 0.4, 659.25, 0.06)],
      B: [...stream(0, 0.16, 6, (at, p) => tick(at, 2000 + p * 1800, 0.7)), data(0.17, 1318.51, 0.04, 0.5, 2, 1)],
      C: [air(0, 0.22, 450, 1200, 1, 0.12), tick(0.2, 1200, 0.9)],
    },
  },
  {
    name: 'Open another site',
    where: 'GitHub, LinkedIn, Verify, Live and Code links',
    weight: 'button',
    versions: {
      A: [tone(0, 659.25, 0.24, 0.6, 1318.51, 0.12)],
      B: [data(0, 987.77, 0.03, 0.6, 2, 1), data(0.05, 1318.51, 0.03, 0.6, 2, 1), air(0.07, 0.18, 2000, 5000, 0.5, 0.06)],
      C: [hum(0, 246.94, 0.26, 1, 0.16, 493.88, 1900)],
    },
  },
  {
    name: 'R\u00e9sum\u00e9 download',
    where: 'The r\u00e9sum\u00e9 button',
    weight: 'button',
    versions: {
      A: [tone(0, 880, 0.1, 0.6), tone(0.09, 659.25, 0.1, 0.6), tone(0.18, 440, 0.22, 0.7)],
      B: [...stream(0, 0.24, 8, (at, p) => data(at, 1567.98 - p * 800, 0.025, 0.5, 2, 1)), tick(0.28, 1800, 1)],
      C: [hum(0, 392, 0.24, 1, 0.02, 220, 1400), tick(0.24, 1000, 1.2), tone(0.24, 220, 0.16, 1)],
    },
  },
  {
    name: 'Email and confirm',
    where: 'The email button, turning Sound on, switching designs',
    weight: 'button',
    versions: {
      A: [tone(0, 587.33, 0.1, 0.7), tone(0.09, 880, 0.24, 0.7)],
      B: [data(0, 880, 0.04, 0.6, 1.5, 1), data(0.06, 1318.51, 0.04, 0.6, 1.5, 1), data(0.12, 1760, 0.09, 0.5, 1.5, 1)],
      C: [tone(0, 293.66, 0.14, 1), tone(0.1, 440, 0.28, 1), tick(0, 1400, 0.5)],
    },
  },
]
