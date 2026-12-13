import type { Note, SoundName } from './sound.ts'

/** Cues that belong to a Cyberpunk animation. Each is as long as the motion it plays with. */
export type CyberSoundName =
  | 'charge' | 'seat' | 'warp' | 'glitch' | 'project' | 'collapse' | 'signal' | 'ignite' | 'transmit'

/**
 * Cyberpunk's sound set, kept dark: growling detuned saws, heavy metal, muffled static, and D against
 * E flat or A flat for unease. Nothing bright or bell-like. One cue per action (Clive, 2026-12-13: do not
 * overuse them), so a long motion gets one long cue, not a string of small ones. `sound.ts` adds the
 * distortion and the reverb; the distortion is also what keeps the bass audible on phone speakers.
 * All of it is synthesised in the browser. A shared cue not listed here plays as in Pixel.
 */
export const cyberCues: Record<CyberSoundName, readonly Note[]> & Partial<Record<SoundName, readonly Note[]>> = {
  // --- Buttons and links: heavy switches ---
  navigate: [
    { freq: 1, at: 0, dur: 0.03, wave: 'noise', level: 3.96, filter: { type: 'lowpass', from: 1400 } },
    { freq: 146.83, to: 98, at: 0, dur: 0.12, wave: 'sine', level: 3.96, fm: { ratio: 1.41, depth: 1.5 } },
  ],
  confirm: [
    { freq: 73.42, at: 0, dur: 0.12, wave: 'sawtooth', spread: 20, filter: { type: 'lowpass', from: 1400, to: 250, q: 8 } },
    { freq: 110, at: 0.1, dur: 0.28, wave: 'sawtooth', spread: 20, filter: { type: 'lowpass', from: 1800, to: 220, q: 8 } },
  ],
  back: [
    { freq: 110, to: 51.91, at: 0, dur: 0.22, wave: 'sawtooth', level: 3, spread: 20, filter: { type: 'lowpass', from: 1300, to: 160, q: 7 } },
    { freq: 1, at: 0, dur: 0.12, wave: 'noise', level: 1.5, filter: { type: 'bandpass', from: 900, to: 250, q: 2 } },
  ],
  open: [
    { freq: 55, to: 73.42, at: 0, dur: 0.3, wave: 'sawtooth', level: 0.7, attack: 0.2, spread: 24, filter: { type: 'lowpass', from: 140, to: 1300, q: 8 } },
    { freq: 98, to: 55, at: 0.24, dur: 0.14, wave: 'sine', level: 0.7, fm: { ratio: 1.41, depth: 2 } },
  ],
  download: [
    { freq: 146.83, at: 0, dur: 0.07, wave: 'sawtooth', level: 0.8, filter: { type: 'lowpass', from: 1200, to: 300, q: 6 } },
    { freq: 103.83, at: 0.08, dur: 0.07, wave: 'sawtooth', level: 0.8, filter: { type: 'lowpass', from: 1000, to: 260, q: 6 } },
    { freq: 73.42, to: 36.71, at: 0.16, dur: 0.24, wave: 'sine', level: 1.12, fm: { ratio: 1.41, depth: 2.5 } },
  ],
  external: [
    { freq: 73.42, to: 155.56, at: 0, dur: 0.3, wave: 'sawtooth', attack: 0.16, spread: 30, filter: { type: 'lowpass', from: 200, to: 1600, q: 7 } },
    { freq: 1, at: 0, dur: 0.3, wave: 'noise', level: 0.5, attack: 0.18, filter: { type: 'bandpass', from: 250, to: 1500, q: 2 } },
  ],
  // The category's wires take the current.
  tab: [
    { freq: 1, at: 0, dur: 0.03, wave: 'noise', level: 1.4, filter: { type: 'bandpass', from: 1100, q: 1.5 } },
    { freq: 73.42, to: 110, at: 0.02, dur: 0.3, wave: 'square', level: 0.63, spread: 30, filter: { type: 'lowpass', from: 1500, to: 200, q: 9 } },
  ],
  select: [
    { freq: 1, at: 0, dur: 0.025, wave: 'noise', level: 4.94, filter: { type: 'bandpass', from: 1000, q: 1.5 } },
    { freq: 98, to: 73.42, at: 0, dur: 0.12, wave: 'sine', level: 5.43, fm: { ratio: 1.41, depth: 2 } },
  ],
  // The quietest one: it is pressed the most.
  peek: [
    { freq: 1, at: 0, dur: 0.02, wave: 'noise', level: 1.98, filter: { type: 'bandpass', from: 800, q: 1.5 } },
    { freq: 130.81, to: 98, at: 0, dur: 0.07, wave: 'sine', level: 2.38, fm: { ratio: 1.41, depth: 1 } },
  ],
  flip: [
    { freq: 1, at: 0, dur: 0.28, wave: 'noise', level: 0.82, attack: 0.16, filter: { type: 'bandpass', from: 220, to: 1200, q: 2 } },
    { freq: 87.31, to: 51.91, at: 0.22, dur: 0.16, wave: 'sine', level: 1.4, fm: { ratio: 1.41, depth: 2 } },
  ],
  // A heavy panel slides into place.
  page: [
    { freq: 1, at: 0, dur: 0.34, wave: 'noise', level: 0.6, attack: 0.2, filter: { type: 'bandpass', from: 240, to: 1100, q: 2.5 } },
    { freq: 73.42, to: 55, at: 0.02, dur: 0.36, wave: 'sawtooth', level: 0.7, attack: 0.16, spread: 24, filter: { type: 'lowpass', from: 200, to: 800, q: 6 } },
  ],
  // One project sinks into the emitter, the next rises out of it.
  travel: [
    { freq: 110, to: 36.71, at: 0, dur: 0.5, wave: 'sawtooth', level: 0.8, spread: 26, filter: { type: 'lowpass', from: 1600, to: 140, q: 7 } },
    { freq: 51.91, to: 73.42, at: 0.4, dur: 0.6, wave: 'sawtooth', level: 0.8, attack: 0.44, spread: 26, filter: { type: 'lowpass', from: 140, to: 1300, q: 7 } },
    { freq: 73.42, to: 36.71, at: 0.9, dur: 0.3, wave: 'sine', level: 0.96, fm: { ratio: 1.41, depth: 1.5 } },
  ],

  // --- The dive (lengths: heroDive.ts) ---
  // One build from the press until the shard reaches the socket: forge, unfold and align in a single breath.
  charge: [
    { freq: 36.71, to: 73.42, at: 0, dur: 1.84, wave: 'sawtooth', level: 0.9, attack: 1.7, spread: 22, filter: { type: 'lowpass', from: 110, to: 1300, q: 8 } },
    { freq: 38.89, to: 77.78, at: 0.4, dur: 1.44, wave: 'sawtooth', level: 0.6, attack: 1.3, filter: { type: 'lowpass', from: 110, to: 900, q: 6 } },
    { freq: 1, at: 0.5, dur: 1.34, wave: 'noise', level: 0.5, attack: 1.2, filter: { type: 'bandpass', from: 160, to: 1500, q: 2.5 } },
    { freq: 98, to: 55, at: 0, dur: 0.16, wave: 'sine', level: 1.2, fm: { ratio: 1.41, depth: 2.5 } },
  ],
  // Metal on metal, a held breath, then it slams home.
  seat: [
    { freq: 116.54, to: 82.41, at: 0.2, dur: 0.12, wave: 'sine', level: 0.9, fm: { ratio: 2.76, depth: 3 } },
    { freq: 1, at: 0.34, dur: 0.17, wave: 'noise', level: 0.5, attack: 0.13, filter: { type: 'bandpass', from: 400, to: 1300, q: 3 } },
    { freq: 1, at: 0.5, dur: 0.07, wave: 'noise', level: 1.2, filter: { type: 'lowpass', from: 1500 } },
    { freq: 73.42, to: 32.7, at: 0.5, dur: 0.5, wave: 'sine', level: 1.7, fm: { ratio: 1.41, depth: 3 } },
    { freq: 73.42, at: 0.5, dur: 0.5, wave: 'sawtooth', level: 0.6, spread: 30, filter: { type: 'lowpass', from: 1500, to: 120, q: 6 } },
  ],
  // Pulled under.
  warp: [
    { freq: 1, at: 0, dur: 0.55, wave: 'noise', level: 0.8, attack: 0.18, filter: { type: 'bandpass', from: 1800, to: 130, q: 1.8 } },
    { freq: 146.83, to: 32.7, at: 0, dur: 0.6, wave: 'sawtooth', attack: 0.16, spread: 34, filter: { type: 'lowpass', from: 1800, to: 130, q: 7 } },
    { freq: 55, to: 32.7, at: 0.2, dur: 0.6, wave: 'sine', level: 1.4 },
  ],

  // --- Sections ---
  // The picture tears: one growl chopped into three by the cut, then the power drops and the new section settles on it.
  glitch: [
    { freq: 77.78, at: 0, dur: 0.045, wave: 'sawtooth', level: 1.2, spread: 60, filter: { type: 'lowpass', from: 1700, q: 5 } },
    { freq: 73.42, at: 0.065, dur: 0.03, wave: 'sawtooth', level: 1.2, spread: 60, filter: { type: 'lowpass', from: 1100, q: 5 } },
    { freq: 1, at: 0.065, dur: 0.03, wave: 'noise', level: 0.5, filter: { type: 'lowpass', from: 1300 } },
    { freq: 51.91, at: 0.11, dur: 0.05, wave: 'sawtooth', level: 1.3, spread: 60, filter: { type: 'lowpass', from: 1500, q: 5 } },
    { freq: 73.42, to: 36.71, at: 0.17, dur: 0.5, wave: 'sine', level: 1.5, fm: { ratio: 0.5, depth: 1.5 } },
    { freq: 73.42, at: 0.17, dur: 0.5, wave: 'sawtooth', level: 0.5, spread: 26, filter: { type: 'lowpass', from: 900, to: 120, q: 4 } },
  ],

  // --- The project viewer (times: holoTimeline.ts) ---
  // A switch is thrown, the machine spins up with the cone, and it locks on a low D, A flat.
  project: [
    { freq: 98, to: 55, at: 0, dur: 0.14, wave: 'sine', level: 1.1, fm: { ratio: 1.41, depth: 2.5 } },
    { freq: 36.71, to: 73.42, at: 0.22, dur: 1.06, wave: 'sawtooth', level: 0.9, attack: 0.95, spread: 26, filter: { type: 'lowpass', from: 120, to: 1300, q: 8 } },
    { freq: 1, at: 0.48, dur: 0.82, wave: 'noise', level: 0.4, attack: 0.74, filter: { type: 'bandpass', from: 200, to: 1200, q: 2.5 } },
    { freq: 73.42, to: 36.71, at: 1.28, dur: 0.42, wave: 'sine', level: 1.4, fm: { ratio: 1.41, depth: 2 } },
    { freq: 103.83, at: 1.28, dur: 0.42, wave: 'sawtooth', level: 0.45, spread: 20, filter: { type: 'lowpass', from: 1100, to: 160, q: 5 } },
  ],
  // The machine loses power.
  collapse: [
    { freq: 110, to: 32.7, at: 0, dur: 0.95, wave: 'sawtooth', attack: 0.03, spread: 28, filter: { type: 'lowpass', from: 1600, to: 110, q: 7 } },
    { freq: 1, at: 0, dur: 0.6, wave: 'noise', level: 0.45, attack: 0.06, filter: { type: 'bandpass', from: 1300, to: 180, q: 2 } },
    { freq: 55, to: 32.7, at: 0.85, dur: 0.35, wave: 'sine', level: 1.3, fm: { ratio: 1.41, depth: 1.5 } },
  ],
  // Tapping a process stage: current hums down the cables until the stage lights.
  signal: [
    { freq: 1, at: 0, dur: 0.025, wave: 'noise', level: 0.5, filter: { type: 'bandpass', from: 1000, q: 1.5 } },
    { freq: 55, to: 82.41, at: 0.01, dur: 0.32, wave: 'square', level: 0.25, attack: 0.18, spread: 34, filter: { type: 'lowpass', from: 350, to: 1300, q: 8 } },
  ],
  ignite: [
    { freq: 73.42, at: 0, dur: 0.36, wave: 'sawtooth', level: 2.2, spread: 28, filter: { type: 'lowpass', from: 1700, to: 150, q: 9 } },
    { freq: 110, to: 73.42, at: 0, dur: 0.2, wave: 'sine', level: 2.2, fm: { ratio: 1.41, depth: 2.5 } },
  ],
  // Contact: keys of an old terminal, then the line opens.
  transmit: [
    { freq: 1, at: 0, dur: 0.025, wave: 'noise', level: 0.8, filter: { type: 'bandpass', from: 900, q: 2 } },
    { freq: 1, at: 0.07, dur: 0.025, wave: 'noise', level: 0.6, filter: { type: 'bandpass', from: 700, q: 2 } },
    { freq: 1, at: 0.12, dur: 0.025, wave: 'noise', level: 0.8, filter: { type: 'bandpass', from: 1100, q: 2 } },
    { freq: 1, at: 0.2, dur: 0.025, wave: 'noise', level: 0.6, filter: { type: 'bandpass', from: 800, q: 2 } },
    { freq: 73.42, at: 0.3, dur: 0.42, wave: 'sawtooth', level: 0.8, spread: 24, filter: { type: 'lowpass', from: 1300, to: 180, q: 7 } },
    { freq: 110, at: 0.36, dur: 0.36, wave: 'sawtooth', level: 0.6, spread: 24, filter: { type: 'lowpass', from: 1300, to: 180, q: 7 } },
  ],
}
