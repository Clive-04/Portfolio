/**
 * Interface sound effects for the pixel design.
 *
 * Every cue is synthesised here with the Web Audio API: short square- and
 * triangle-wave notes written for this site. Nothing is sampled from a game
 * or a sound library, and there are no audio files to download.
 *
 * Sound is off by default and never autoplays. `playSound` does nothing until
 * `setSoundEnabled(true)` (the visitor turned sound on in the pixel design),
 * and the AudioContext is only created by the first sound after that, which
 * always follows a click or key press.
 */

export type SoundName =
  | 'navigate' | 'confirm' | 'back' | 'open' | 'download' | 'external' | 'tab' | 'page'
  | 'select' | 'peek' | 'insert' | 'boot' | 'stamp' | 'flip' | 'chirp' | 'lantern' | 'travel'

export interface Note {
  /** Frequency in hertz. */
  freq: number
  /** Optional end frequency: the note slides from `freq` to `to` over its length. */
  to?: number
  /** Start time in seconds after the cue begins. */
  at: number
  /** Length in seconds. */
  dur: number
  wave: 'square' | 'triangle'
}

/** Each action gets its own short, distinct cue. */
export const cues: Record<SoundName, readonly Note[]> = {
  // A single short tick when jumping to a section.
  navigate: [{ freq: 880, at: 0, dur: 0.035, wave: 'square' }],
  // Rising fourth: a choice was accepted.
  confirm: [
    { freq: 587.33, at: 0, dur: 0.05, wave: 'square' },
    { freq: 783.99, at: 0.055, dur: 0.07, wave: 'square' },
  ],
  // Falling fourth, softer wave: back or close.
  back: [
    { freq: 659.25, at: 0, dur: 0.05, wave: 'triangle' },
    { freq: 493.88, at: 0.055, dur: 0.08, wave: 'triangle' },
  ],
  // Quick three-note lift: a dialog opens.
  open: [
    { freq: 392, at: 0, dur: 0.04, wave: 'square' },
    { freq: 523.25, at: 0.045, dur: 0.04, wave: 'square' },
    { freq: 698.46, at: 0.09, dur: 0.07, wave: 'square' },
  ],
  // Four-note climb that lands an octave up: a download started.
  download: [
    { freq: 523.25, at: 0, dur: 0.05, wave: 'square' },
    { freq: 659.25, at: 0.06, dur: 0.05, wave: 'square' },
    { freq: 783.99, at: 0.12, dur: 0.05, wave: 'square' },
    { freq: 1046.5, at: 0.18, dur: 0.12, wave: 'triangle' },
  ],
  // Upward sweep with a small sparkle: a link opens in another browser tab.
  external: [
    { freq: 392, to: 1046.5, at: 0, dur: 0.09, wave: 'square' },
    { freq: 1567.98, at: 0.1, dur: 0.06, wave: 'triangle' },
  ],
  // One soft, round note that dips: switching a skill pocket.
  tab: [{ freq: 740, to: 494, at: 0, dur: 0.07, wave: 'triangle' }],
  // Quick double tick on one pitch: turning to the previous or next case study.
  page: [
    { freq: 440, at: 0, dur: 0.025, wave: 'square' },
    { freq: 440, at: 0.045, dur: 0.025, wave: 'square' },
  ],
  // Two quick high blips: picking a cartridge.
  select: [
    { freq: 987.77, at: 0, dur: 0.03, wave: 'square' },
    { freq: 1318.51, at: 0.035, dur: 0.03, wave: 'square' },
  ],
  // One tiny high tick: looking at a skill in the satchel.
  peek: [{ freq: 1174.66, at: 0, dur: 0.025, wave: 'square' }],
  // A low clunk and a latch click: the cartridge seats in the console.
  insert: [
    { freq: 220, to: 110, at: 0, dur: 0.07, wave: 'square' },
    { freq: 1760, at: 0.08, dur: 0.02, wave: 'square' },
  ],
  // Power-on: a rising sweep, then a two-note shimmer as the console boots.
  boot: [
    { freq: 261.63, to: 523.25, at: 0, dur: 0.12, wave: 'square' },
    { freq: 1046.5, at: 0.14, dur: 0.1, wave: 'triangle' },
    { freq: 1318.51, at: 0.22, dur: 0.15, wave: 'triangle' },
  ],
  // A soft thud with a snap on top: a passport stamp opens.
  stamp: [
    { freq: 180, to: 70, at: 0, dur: 0.09, wave: 'triangle' },
    { freq: 2093, at: 0, dur: 0.015, wave: 'square' },
  ],
  // Up and back down: the trainer card flips over.
  flip: [
    { freq: 330, to: 990, at: 0, dur: 0.08, wave: 'triangle' },
    { freq: 990, to: 660, at: 0.085, dur: 0.06, wave: 'triangle' },
  ],
  // Two bright upward chirps: Lumikit has another tip.
  chirp: [
    { freq: 1567.98, to: 2093, at: 0, dur: 0.05, wave: 'triangle' },
    { freq: 1760, to: 2349.32, at: 0.07, dur: 0.05, wave: 'triangle' },
  ],
  // A warm two-note glow: walking to a camp on the lantern trail.
  lantern: [
    { freq: 783.99, at: 0, dur: 0.05, wave: 'triangle' },
    { freq: 1174.66, at: 0.06, dur: 0.12, wave: 'triangle' },
  ],
  // A whoosh that lands on a note: travelling to another quest.
  travel: [
    { freq: 196, to: 587.33, at: 0, dur: 0.12, wave: 'square' },
    { freq: 783.99, at: 0.13, dur: 0.05, wave: 'triangle' },
  ],
}

/**
 * Master level. 0.05 was only audible at 60–80% system volume (owner
 * feedback, 2026-11-25), so it is now 3× louder: clear at about 30% while
 * still short and well below full scale.
 */
export const VOLUME = 0.15

/** Triangle waves sound much softer than square waves at the same level, so they get a lift. */
const WAVE_GAIN = { square: 1, triangle: 1.6 } as const

let enabled = false
let context: AudioContext | null = null

export function setSoundEnabled(on: boolean) {
  enabled = on
}

export function isSoundEnabled() {
  return enabled
}

/** Plays a named cue, but only after the visitor turned sound on. */
export function playSound(name: SoundName) {
  if (!enabled) return
  playNotes(cues[name])
}

/**
 * Plays notes directly, without the "sound is on" check. Only for the
 * local sound lab (sound-lab.html), which is never part of the built site;
 * the site itself always goes through `playSound`.
 */
export function playNotes(notes: readonly Note[], volume = VOLUME) {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()
    const start = context.currentTime + 0.005
    const master = context.createGain()
    master.gain.value = volume
    master.connect(context.destination)

    for (const note of notes) {
      const osc = context.createOscillator()
      const env = context.createGain()
      const t = start + note.at
      osc.type = note.wave
      osc.frequency.setValueAtTime(note.freq, t)
      if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, t + note.dur)
      // A tiny attack and a fast decay avoid clicks at the start and end of each note.
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(WAVE_GAIN[note.wave], t + 0.005)
      env.gain.exponentialRampToValueAtTime(0.001, t + note.dur)
      osc.connect(env).connect(master)
      osc.start(t)
      osc.stop(t + note.dur + 0.02)
    }
  } catch {
    // Audio is a nice-to-have; never let it break an interaction.
  }
}
