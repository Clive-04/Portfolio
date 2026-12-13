import type { Note, SoundName } from './sound.ts'

/** Cues only Cyberpunk has. */
export type CyberSoundName =
  | 'charge' | 'unfold' | 'seat' | 'warp' | 'glitch' | 'project' | 'collapse' | 'signal' | 'ignite'
  | 'category' | 'filter' | 'transmit' | 'copy'

/**
 * Cyberpunk's sound set: a sleek hacker interface, clean and precise with little bass.
 * Clive picked these by ear from three versions (2026-12-13), then had the dive re-timed to its motion: change them only with him.
 * One cue per action. The same job sounds the same everywhere; what exists in one section only has its own
 * sound, and the big moments never share one. Levels are set so all play about as loud as Pixel's.
 * All of it is synthesised in the browser. A shared cue not listed here plays as in Pixel.
 */
export const cyberCues: Record<CyberSoundName, readonly Note[]> & Partial<Record<SoundName, readonly Note[]>> = {
  // --- Shared: the same job sounds the same everywhere ---
  // A link to another part of the page.
  navigate: [
    { freq: 698.46, to: 783.99, at: 0, dur: 0.09, wave: 'sine', level: 0.76 },
  ],
  // A menu opens.
  open: [
    { freq: 261.63, to: 392, at: 0, dur: 0.18, wave: 'sawtooth', level: 0.98, attack: 0.07, spread: 9, filter: { type: 'lowpass', from: 600, to: 1500, q: 1 } },
    { freq: 1, at: 0.14, dur: 0.018, wave: 'noise', level: 0.49, filter: { type: 'bandpass', from: 1500, q: 3 } },
  ],
  // A menu or the profile window closes; Sound turns off.
  back: [
    { freq: 783.99, to: 523.25, at: 0, dur: 0.16, wave: 'sine', level: 0.76 },
  ],
  // The next panel or badge slides in.
  page: [
    { freq: 1, at: 0, dur: 0.2, wave: 'noise', level: 1.07, attack: 0.1, filter: { type: 'bandpass', from: 1000, to: 2400, q: 1.2 } },
    { freq: 587.33, to: 659.25, at: 0.04, dur: 0.14, wave: 'sine', level: 0.61, attack: 0.06 },
  ],
  // A link to another site.
  external: [
    { freq: 659.25, to: 1318.51, at: 0, dur: 0.24, wave: 'sine', level: 0.44, attack: 0.12 },
  ],
  // The résumé.
  download: [
    { freq: 880, at: 0, dur: 0.1, wave: 'sine', level: 0.72 },
    { freq: 659.25, at: 0.09, dur: 0.1, wave: 'sine', level: 0.72 },
    { freq: 440, at: 0.18, dur: 0.22, wave: 'sine', level: 0.84 },
  ],
  // Email, Sound on, switching designs.
  confirm: [
    { freq: 587.33, at: 0, dur: 0.1, wave: 'sine', level: 0.58 },
    { freq: 880, at: 0.09, dur: 0.24, wave: 'sine', level: 0.58 },
  ],

  // --- The dive (beats: heroDive.ts; moments measured from the shard's real motion) ---
  // Pressed: the button shrinks, and at 0.38 the shard pops out of it.
  charge: [
    { freq: 1, at: 0, dur: 0.018, wave: 'noise', level: 0.6, filter: { type: 'bandpass', from: 2400, q: 3 } },
    { freq: 1, at: 0, dur: 0.44, wave: 'noise', level: 0.37, attack: 0.34, filter: { type: 'bandpass', from: 600, to: 3200, q: 1.2 } },
    { freq: 293.66, to: 587.33, at: 0.04, dur: 0.38, wave: 'sine', level: 0.3, attack: 0.3 },
    { freq: 880, at: 0.38, dur: 0.22, wave: 'sine', level: 0.37 },
  ],
  // The socket opens and the shard lifts, then flies: fastest at 0.67, slowing as it lines up.
  // Its own cue because audio can start about 0.1 s late on a page's first click.
  unfold: [
    { freq: 1, at: 0, dur: 0.018, wave: 'noise', level: 0.52, filter: { type: 'bandpass', from: 1600, q: 3 } },
    { freq: 392, to: 523.25, at: 0.01, dur: 0.36, wave: 'sine', level: 0.3, attack: 0.08 },
    { freq: 1, at: 0.44, dur: 0.78, wave: 'noise', level: 0.63, attack: 0.24, filter: { type: 'bandpass', from: 1900, to: 600, q: 1.2 } },
    { freq: 587.33, to: 392, at: 0.44, dur: 0.75, wave: 'sine', level: 0.3, attack: 0.23 },
  ],
  // The tip touches, it is pushed in, and at 0.54 it locks.
  seat: [
    { freq: 1, at: 0.01, dur: 0.018, wave: 'noise', level: 0.6, filter: { type: 'bandpass', from: 1800, q: 3 } },
    { freq: 392, at: 0.01, dur: 0.1, wave: 'sine', level: 0.34 },
    { freq: 1, at: 0.33, dur: 0.17, wave: 'noise', level: 0.45, attack: 0.06, filter: { type: 'bandpass', from: 900, to: 2000, q: 1.5 } },
    { freq: 1, at: 0.52, dur: 0.018, wave: 'noise', level: 0.9, filter: { type: 'bandpass', from: 2400, q: 3 } },
    { freq: 587.33, at: 0.53, dur: 0.35, wave: 'sine', level: 0.67 },
    { freq: 880, at: 0.54, dur: 0.46, wave: 'sine', level: 0.45 },
  ],
  // The rush in, loudest as the screens swap at 0.2, then the first section settles.
  warp: [
    { freq: 1, at: 0, dur: 0.55, wave: 'noise', level: 0.75, attack: 0.2, filter: { type: 'bandpass', from: 900, to: 3600, q: 1.2 } },
    { freq: 440, to: 880, at: 0, dur: 0.4, wave: 'sine', level: 0.3, attack: 0.2 },
    { freq: 880, at: 0.24, dur: 0.5, wave: 'sine', level: 0.26, attack: 0.05 },
  ],

  // --- Sections ---
  // The screen tears for 0.4 s: the signal skips twice, then holds.
  glitch: [
    { freq: 220, at: 0, dur: 0.04, wave: 'sawtooth', level: 1.4, attack: 0.004, spread: 9, filter: { type: 'lowpass', from: 560, to: 1400, q: 1 } },
    { freq: 207.65, at: 0.07, dur: 0.04, wave: 'sawtooth', level: 1.12, attack: 0.004, spread: 9, filter: { type: 'lowpass', from: 400, to: 1000, q: 1 } },
    { freq: 196, at: 0.14, dur: 0.16, wave: 'sawtooth', level: 1.26, attack: 0.01, spread: 9, filter: { type: 'lowpass', from: 360, to: 900, q: 1 } },
  ],

  // --- Projects (viewer beats: holoTimeline.ts) ---
  // The hologram flickers twice, then steadies.
  project: [
    { freq: 220, at: 0.2, dur: 0.07, wave: 'sawtooth', level: 1.57, attack: 0.01, spread: 9, filter: { type: 'lowpass', from: 720, to: 1800, q: 1 } },
    { freq: 220, at: 0.32, dur: 0.07, wave: 'sawtooth', level: 1.75, attack: 0.01, spread: 9, filter: { type: 'lowpass', from: 720, to: 1800, q: 1 } },
    { freq: 220, at: 0.48, dur: 1, wave: 'sawtooth', level: 1.57, attack: 0.12, spread: 9, filter: { type: 'lowpass', from: 600, to: 1500, q: 1 } },
    { freq: 329.63, at: 0.48, dur: 1, wave: 'sawtooth', level: 1.05, attack: 0.4, spread: 9, filter: { type: 'lowpass', from: 600, to: 1500, q: 1 } },
    { freq: 659.25, at: 1.26, dur: 0.3, wave: 'sine', level: 0.87 },
  ],
  // Its light switches off.
  collapse: [
    { freq: 329.63, to: 196, at: 0, dur: 0.35, wave: 'sawtooth', level: 1.08, attack: 0.01, spread: 9, filter: { type: 'lowpass', from: 480, to: 1200, q: 1 } },
    { freq: 1, at: 0.26, dur: 0.018, wave: 'noise', level: 0.87, filter: { type: 'bandpass', from: 1200, q: 3 } },
  ],
  // One hologram sinks, the next rises.
  travel: [
    { freq: 1318.51, to: 880, at: 0, dur: 0.3, wave: 'sine', level: 0.38 },
    { freq: 880, to: 1318.51, at: 0.42, dur: 0.5, wave: 'sine', level: 0.38, attack: 0.25 },
  ],
  // A process stage is chosen: the packet runs along the cables.
  signal: [
    { freq: 1, at: 0, dur: 0.018, wave: 'noise', level: 0.43, filter: { type: 'bandpass', from: 1500, q: 3 } },
    { freq: 220, to: 293.66, at: 0.02, dur: 0.48, wave: 'sawtooth', level: 0.37, attack: 0.4, spread: 9, filter: { type: 'lowpass', from: 520, to: 1300, q: 1 } },
  ],
  // It arrives, and the stage lights up.
  ignite: [
    { freq: 440, at: 0, dur: 0.35, wave: 'sine', level: 0.53 },
    { freq: 659.25, at: 0, dur: 0.35, wave: 'sine', level: 0.27 },
  ],

  // --- Skills ---
  // A category powers up its wires.
  category: [
    { freq: 392, to: 587.33, at: 0, dur: 0.3, wave: 'sine', level: 0.46, attack: 0.12 },
    { freq: 880, at: 0.16, dur: 0.2, wave: 'sine', level: 0.23 },
  ],
  // One skill or project on the board.
  peek: [
    { freq: 1046.5, at: 0, dur: 0.07, wave: 'sine', level: 0.82 },
  ],

  // --- Certifications ---
  // A filter button.
  filter: [
    { freq: 1, at: 0, dur: 0.018, wave: 'noise', level: 1.9, filter: { type: 'bandpass', from: 3200, q: 3 } },
    { freq: 1, at: 0.04, dur: 0.018, wave: 'noise', level: 1.9, filter: { type: 'bandpass', from: 2400, q: 3 } },
    { freq: 1244.51, at: 0.045, dur: 0.04, wave: 'sine', level: 1.19, fm: { ratio: 1.5, depth: 1 } },
  ],
  // A badge turns over.
  flip: [
    { freq: 1, at: 0, dur: 0.24, wave: 'noise', level: 1.12, attack: 0.14, filter: { type: 'bandpass', from: 500, to: 1500, q: 1.2 } },
    { freq: 1, at: 0.23, dur: 0.018, wave: 'noise', level: 1.24, filter: { type: 'bandpass', from: 1300, q: 3 } },
    { freq: 349.23, at: 0.23, dur: 0.16, wave: 'sine', level: 1.12 },
  ],

  // --- Contact ---
  // The command types out, then the reply.
  transmit: [
    { freq: 1, at: 0, dur: 0.018, wave: 'noise', level: 0.75, filter: { type: 'bandpass', from: 1100, q: 3 } },
    { freq: 1, at: 0.08, dur: 0.018, wave: 'noise', level: 0.75, filter: { type: 'bandpass', from: 1300, q: 3 } },
    { freq: 1, at: 0.15, dur: 0.018, wave: 'noise', level: 0.75, filter: { type: 'bandpass', from: 1100, q: 3 } },
    { freq: 1, at: 0.24, dur: 0.018, wave: 'noise', level: 0.75, filter: { type: 'bandpass', from: 1300, q: 3 } },
    { freq: 329.63, at: 0.36, dur: 0.3, wave: 'sine', level: 0.75 },
    { freq: 493.88, at: 0.38, dur: 0.3, wave: 'sine', level: 0.38 },
  ],
  // Copied to the clipboard.
  copy: [
    { freq: 880, at: 0, dur: 0.06, wave: 'sine', level: 1.01 },
    { freq: 880, at: 0.07, dur: 0.12, wave: 'sine', level: 0.87 },
  ],
}
