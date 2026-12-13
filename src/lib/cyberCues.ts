import type { Note, SoundName } from './sound.ts'

/** Cues that belong to a Cyberpunk animation. Each is as long as the motion it plays with. */
export type CyberSoundName =
  | 'forge' | 'unfold' | 'align' | 'seat' | 'locked' | 'warp'
  | 'glitch' | 'arrive' | 'project' | 'collapse' | 'relay' | 'ignite' | 'transmit'

/**
 * Cyberpunk's sound set: filtered noise, detuned saws, and frequency-modulated
 * "glass", tuned around D and A so overlapping cues agree. Like the Pixel cues, all of it is
 * synthesised in the browser. A shared cue not listed here plays as in Pixel.
 */
export const cyberCues: Record<CyberSoundName, readonly Note[]> & Partial<Record<SoundName, readonly Note[]>> = {
  // --- Buttons and links: short, glassy, with a little air ---
  navigate: [
    { freq: 1760, at: 0, dur: 0.09, wave: 'sine', level: 2.08, fm: { ratio: 2.76, depth: 1.6 } },
    { freq: 1, at: 0, dur: 0.03, wave: 'noise', level: 1.3, filter: { type: 'highpass', from: 5000 } },
  ],
  confirm: [
    { freq: 587.33, at: 0, dur: 0.1, wave: 'sine', fm: { ratio: 2, depth: 2.2 } },
    { freq: 880, at: 0.07, dur: 0.2, wave: 'sine', fm: { ratio: 3.5, depth: 1.8 } },
    { freq: 146.83, at: 0, dur: 0.16, wave: 'sawtooth', level: 0.8, spread: 12, filter: { type: 'lowpass', from: 300, to: 1800, q: 6 } },
  ],
  back: [
    { freq: 880, to: 293.66, at: 0, dur: 0.16, wave: 'sine', level: 1.8, fm: { ratio: 1.5, depth: 2 } },
    { freq: 1, at: 0, dur: 0.16, wave: 'noise', level: 1.08, filter: { type: 'bandpass', from: 3200, to: 400, q: 3 } },
  ],
  open: [
    { freq: 1, at: 0, dur: 0.24, wave: 'noise', level: 0.7, attack: 0.12, filter: { type: 'bandpass', from: 500, to: 5200, q: 3 } },
    { freq: 293.66, to: 587.33, at: 0, dur: 0.2, wave: 'sawtooth', level: 0.8, spread: 14, filter: { type: 'lowpass', from: 400, to: 3600, q: 7 } },
    { freq: 1760, at: 0.15, dur: 0.18, wave: 'sine', level: 0.6, fm: { ratio: 2.76, depth: 1.2 } },
  ],
  download: [
    { freq: 1760, at: 0, dur: 0.06, wave: 'sine', level: 0.65, fm: { ratio: 2, depth: 2 } },
    { freq: 1174.66, at: 0.06, dur: 0.06, wave: 'sine', level: 0.65, fm: { ratio: 2, depth: 2 } },
    { freq: 880, at: 0.12, dur: 0.06, wave: 'sine', level: 0.65, fm: { ratio: 2, depth: 2 } },
    { freq: 110, to: 73.42, at: 0.18, dur: 0.22, wave: 'sine', level: 0.91, fm: { ratio: 1, depth: 1.5 } },
  ],
  external: [
    { freq: 440, to: 1760, at: 0, dur: 0.22, wave: 'sawtooth', level: 0.84, attack: 0.08, spread: 16, filter: { type: 'bandpass', from: 700, to: 4200, q: 4 } },
    { freq: 2349.32, at: 0.17, dur: 0.16, wave: 'sine', level: 0.72, fm: { ratio: 1.41, depth: 1 } },
  ],
  // The category's wires light up across the board.
  tab: [
    { freq: 1, at: 0, dur: 0.025, wave: 'noise', level: 1.04, filter: { type: 'highpass', from: 3500 } },
    { freq: 293.66, to: 880, at: 0.02, dur: 0.26, wave: 'sawtooth', level: 0.78, spread: 10, filter: { type: 'bandpass', from: 600, to: 3600, q: 8 } },
    { freq: 1174.66, at: 0.2, dur: 0.16, wave: 'sine', level: 0.78, fm: { ratio: 2, depth: 1.5 } },
  ],
  select: [
    { freq: 1, at: 0, dur: 0.02, wave: 'noise', level: 1.92, filter: { type: 'bandpass', from: 4200, q: 2 } },
    { freq: 1174.66, at: 0, dur: 0.11, wave: 'sine', level: 1.92, fm: { ratio: 1.41, depth: 2.4 } },
  ],
  peek: [{ freq: 2349.32, to: 2637.02, at: 0, dur: 0.07, wave: 'sine', level: 1.92, fm: { ratio: 2, depth: 0.9 } }],
  flip: [
    { freq: 1, at: 0, dur: 0.3, wave: 'noise', level: 0.96, attack: 0.14, filter: { type: 'bandpass', from: 700, to: 3800, q: 2.5 } },
    { freq: 220, to: 440, at: 0, dur: 0.22, wave: 'sine', level: 1.2, fm: { ratio: 0.5, depth: 2 } },
    { freq: 1760, at: 0.24, dur: 0.14, wave: 'sine', level: 0.6, fm: { ratio: 2.76, depth: 1.4 } },
  ],
  // The beam prints the next panel while it glides forward.
  page: [
    { freq: 1, at: 0, dur: 0.4, wave: 'noise', level: 0.6, attack: 0.16, filter: { type: 'bandpass', from: 900, to: 5200, q: 5 } },
    { freq: 440, to: 880, at: 0, dur: 0.34, wave: 'sine', level: 0.6, attack: 0.05, fm: { ratio: 7, depth: 0.8 } },
  ],
  // One project sinks into the emitter, the next rises out of it.
  travel: [
    { freq: 587.33, to: 73.42, at: 0, dur: 0.42, wave: 'sawtooth', level: 0.8, spread: 18, filter: { type: 'lowpass', from: 3600, to: 240, q: 6 } },
    { freq: 1, at: 0.3, dur: 0.6, wave: 'noise', level: 0.7, attack: 0.36, filter: { type: 'bandpass', from: 300, to: 4800, q: 3 } },
    { freq: 146.83, to: 293.66, at: 0.36, dur: 0.6, wave: 'sawtooth', level: 0.8, attack: 0.3, spread: 16, filter: { type: 'lowpass', from: 300, to: 3000, q: 5 } },
    { freq: 880, at: 0.82, dur: 0.35, wave: 'sine', level: 0.5, fm: { ratio: 3.5, depth: 1.4 } },
  ],

  // --- The dive, one cue per beat (lengths: heroDive.ts) ---
  // The button condenses into the shard: energy gathers.
  forge: [
    { freq: 55, to: 220, at: 0, dur: 0.56, wave: 'sawtooth', attack: 0.42, spread: 20, filter: { type: 'lowpass', from: 160, to: 2600, q: 8 } },
    { freq: 1, at: 0, dur: 0.56, wave: 'noise', level: 0.6, attack: 0.46, filter: { type: 'bandpass', from: 400, to: 6000, q: 3 } },
    { freq: 1174.66, at: 0.46, dur: 0.3, wave: 'sine', level: 0.6, fm: { ratio: 2.76, depth: 2 } },
  ],
  // The name shears open into the socket: servos and plates.
  unfold: [
    { freq: 180, to: 420, at: 0, dur: 0.3, wave: 'square', level: 1.5, attack: 0.05, filter: { type: 'bandpass', from: 900, to: 2200, q: 8 } },
    { freq: 420, to: 260, at: 0.28, dur: 0.16, wave: 'square', level: 1.5, filter: { type: 'bandpass', from: 2200, to: 1200, q: 8 } },
    { freq: 1, at: 0.02, dur: 0.05, wave: 'noise', level: 6, filter: { type: 'bandpass', from: 2600, q: 2 } },
    { freq: 1, at: 0.4, dur: 0.08, wave: 'noise', level: 6, filter: { type: 'bandpass', from: 1500, q: 2 } },
  ],
  // The shard arcs toward the slit: a slow fly-by.
  align: [
    { freq: 1, at: 0, dur: 0.78, wave: 'noise', level: 0.8, attack: 0.44, filter: { type: 'bandpass', from: 260, to: 1900, q: 2.5 } },
    { freq: 220, to: 146.83, at: 0, dur: 0.78, wave: 'sawtooth', level: 0.6, attack: 0.4, spread: 26, filter: { type: 'lowpass', from: 500, to: 1500, q: 4 } },
  ],
  // Detent, hold, push, snap home.
  seat: [
    { freq: 1, at: 0.02, dur: 0.2, wave: 'noise', level: 0.38, attack: 0.1, filter: { type: 'bandpass', from: 1400, to: 2600, q: 4 } },
    { freq: 330, to: 165, at: 0.22, dur: 0.07, wave: 'sine', level: 0.75, fm: { ratio: 3.5, depth: 3 } },
    { freq: 1, at: 0.35, dur: 0.16, wave: 'noise', level: 0.45, attack: 0.12, filter: { type: 'bandpass', from: 900, to: 3400, q: 4 } },
    { freq: 1, at: 0.5, dur: 0.05, wave: 'noise', level: 0.9, filter: { type: 'lowpass', from: 3000 } },
    { freq: 110, to: 46, at: 0.5, dur: 0.2, wave: 'sine', level: 1.13, fm: { ratio: 1.41, depth: 2 } },
  ],
  // Link made: a low impact with a D chord opening over it.
  locked: [
    { freq: 73.42, to: 36.71, at: 0, dur: 0.5, wave: 'sine', level: 1.6 },
    { freq: 293.66, at: 0, dur: 0.75, wave: 'sawtooth', level: 0.45, spread: 14, filter: { type: 'lowpass', from: 4200, to: 500, q: 4 } },
    { freq: 440, at: 0, dur: 0.75, wave: 'sawtooth', level: 0.4, spread: 14, filter: { type: 'lowpass', from: 4200, to: 500, q: 4 } },
    { freq: 659.25, at: 0.05, dur: 0.7, wave: 'sine', level: 0.5, fm: { ratio: 2, depth: 1.5 } },
    { freq: 1760, at: 0.1, dur: 0.5, wave: 'sine', level: 0.35, fm: { ratio: 2.76, depth: 1.5 } },
  ],
  // Through the aperture.
  warp: [
    { freq: 1, at: 0, dur: 0.5, wave: 'noise', level: 0.65, attack: 0.2, filter: { type: 'bandpass', from: 7000, to: 260, q: 2 } },
    { freq: 880, to: 55, at: 0, dur: 0.5, wave: 'sawtooth', level: 0.52, attack: 0.14, spread: 30, filter: { type: 'lowpass', from: 5000, to: 300, q: 6 } },
    { freq: 55, at: 0.2, dur: 0.4, wave: 'sine', level: 0.91 },
  ],

  // --- Sections ---
  // Out, three torn bands, in (the cut takes 420 ms and swaps at 110).
  glitch: [
    { freq: 1, at: 0, dur: 0.07, wave: 'noise', level: 0.8, filter: { type: 'highpass', from: 1800, to: 6000 } },
    { freq: 1480, to: 185, at: 0.02, dur: 0.08, wave: 'square', level: 0.4, filter: { type: 'bandpass', from: 2600, q: 4 } },
    { freq: 932.33, to: 1864.66, at: 0.11, dur: 0.035, wave: 'square', level: 0.45, filter: { type: 'bandpass', from: 3400, q: 4 } },
    { freq: 1, at: 0.15, dur: 0.04, wave: 'noise', level: 0.8, filter: { type: 'bandpass', from: 1200, q: 3 } },
    { freq: 220, to: 73.42, at: 0.11, dur: 0.28, wave: 'sawtooth', level: 0.9, spread: 24, filter: { type: 'lowpass', from: 2600, to: 200, q: 7 } },
  ],
  // A section draws itself in: a quiet scan with a few data blips. Plays once per section.
  arrive: [
    { freq: 1, at: 0, dur: 0.7, wave: 'noise', level: 0.41, attack: 0.3, filter: { type: 'bandpass', from: 700, to: 4200, q: 6 } },
    { freq: 1174.66, at: 0.16, dur: 0.06, wave: 'sine', level: 0.41, fm: { ratio: 2, depth: 1.6 } },
    { freq: 1760, at: 0.3, dur: 0.06, wave: 'sine', level: 0.41, fm: { ratio: 2, depth: 1.6 } },
    { freq: 1318.51, at: 0.4, dur: 0.06, wave: 'sine', level: 0.41, fm: { ratio: 2, depth: 1.6 } },
    { freq: 2349.32, at: 0.56, dur: 0.22, wave: 'sine', level: 0.41, fm: { ratio: 2.76, depth: 1.2 } },
  ],

  // --- The project viewer (times: holoTimeline.ts) ---
  // Packet down the trace, emitter flare, cone rising, panels lifting out, link stable.
  project: [
    { freq: 2349.32, to: 587.33, at: 0, dur: 0.24, wave: 'sine', level: 0.33, fm: { ratio: 1.41, depth: 2 } },
    { freq: 73.42, to: 55, at: 0.24, dur: 0.4, wave: 'sine', level: 0.77, fm: { ratio: 1, depth: 1.5 } },
    { freq: 146.83, to: 293.66, at: 0.3, dur: 0.9, wave: 'sawtooth', level: 0.39, attack: 0.5, spread: 18, filter: { type: 'lowpass', from: 260, to: 3400, q: 6 } },
    { freq: 1, at: 0.48, dur: 0.8, wave: 'noise', level: 0.33, attack: 0.4, filter: { type: 'bandpass', from: 500, to: 5600, q: 4 } },
    { freq: 587.33, at: 1.2, dur: 0.3, wave: 'sine', level: 0.28, fm: { ratio: 2, depth: 1.8 } },
    { freq: 880, at: 1.28, dur: 0.4, wave: 'sine', level: 0.28, fm: { ratio: 3.5, depth: 1.4 } },
  ],
  // The open played backwards: panels squeeze down, the cone drops, the emitter goes dark.
  collapse: [
    { freq: 880, to: 440, at: 0, dur: 0.12, wave: 'sine', level: 0.42, fm: { ratio: 1.5, depth: 2 } },
    { freq: 1, at: 0, dur: 0.8, wave: 'noise', level: 0.36, attack: 0.1, filter: { type: 'bandpass', from: 5200, to: 300, q: 4 } },
    { freq: 293.66, to: 73.42, at: 0.04, dur: 0.85, wave: 'sawtooth', level: 0.42, attack: 0.08, spread: 18, filter: { type: 'lowpass', from: 3000, to: 160, q: 6 } },
    { freq: 73.42, to: 36.71, at: 0.8, dur: 0.35, wave: 'sine', level: 0.78 },
  ],
  // The signal runs along one cable.
  relay: [
    { freq: 587.33, to: 1760, at: 0, dur: 0.14, wave: 'sine', level: 0.9, attack: 0.03, fm: { ratio: 5, depth: 1.2 } },
    { freq: 1, at: 0, dur: 0.12, wave: 'noise', level: 0.6, attack: 0.05, filter: { type: 'bandpass', from: 1800, to: 5200, q: 6 } },
  ],
  // The stage it was sent to lights up.
  ignite: [
    { freq: 146.83, at: 0, dur: 0.22, wave: 'sawtooth', level: 1.28, spread: 14, filter: { type: 'lowpass', from: 2800, to: 300, q: 8 } },
    { freq: 1174.66, at: 0.02, dur: 0.3, wave: 'sine', level: 0.96, fm: { ratio: 2.76, depth: 1.8 } },
  ],
  // Contact: the command types itself out, then the channel answers.
  transmit: [
    { freq: 1568, at: 0, dur: 0.025, wave: 'square', level: 0.3 },
    { freq: 1760, at: 0.06, dur: 0.025, wave: 'square', level: 0.3 },
    { freq: 1396.91, at: 0.11, dur: 0.025, wave: 'square', level: 0.3 },
    { freq: 1975.53, at: 0.17, dur: 0.025, wave: 'square', level: 0.3 },
    { freq: 1568, at: 0.22, dur: 0.025, wave: 'square', level: 0.3 },
    { freq: 587.33, at: 0.32, dur: 0.12, wave: 'sine', level: 0.68, fm: { ratio: 2, depth: 2 } },
    { freq: 880, at: 0.4, dur: 0.28, wave: 'sine', level: 0.68, fm: { ratio: 2.76, depth: 1.6 } },
  ],
}
