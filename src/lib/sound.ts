/**
 * Interface sound effects for both designs: Pixel's chiptune cues, and Cyberpunk's synth set in `cyberCues.ts`.
 *
 * Every cue is synthesised here with the Web Audio API: short notes
 * written for this site. Nothing is sampled from a game
 * or a sound library, and there are no audio files to download.
 *
 * Sound is off by default and never autoplays. `playSound` does nothing until
 * `setSoundEnabled(true)` (the visitor turned sound on),
 * and the AudioContext is only created by the first sound after that, which
 * always follows a click or key press.
 */

import { cyberCues, type CyberSoundName } from './cyberCues.ts'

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
  wave: 'square' | 'triangle' | 'sawtooth' | 'sine' | 'noise'
  /** Loudness against the other notes; 1 when left out. */
  level?: number
  /** Seconds to reach full level; near zero when left out. A long one swells. */
  attack?: number
  /** Plays a second voice this many cents away, and both drift apart: the wide synth sound. */
  spread?: number
  /** Frequency modulation, for glass and metal: `ratio` sets the color, `depth` how bright it starts. */
  fm?: { ratio: number; depth: number }
  /** A filter that can sweep from one frequency to another over the note. */
  filter?: { type: BiquadFilterType; from: number; to?: number; q?: number }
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

/** Triangle waves sound much softer than square waves at the same level, so they get a lift; sawtooths are harsher, so they sit lower. */
const WAVE_GAIN = { square: 1, triangle: 1.6, sawtooth: 0.55, sine: 1.2, noise: 0.9 } as const

let enabled = false
let context: AudioContext | null = null
let last: { name: SoundName | CyberSoundName; at: number } | null = null

export function setSoundEnabled(on: boolean) {
  enabled = on
  if (!on || typeof document === 'undefined') return
  // Adding the same listener again does nothing, so this is safe to call on every change.
  document.addEventListener('click', wakeOnAction, true)
  document.addEventListener('keydown', wakeOnAction, true)
}

/**
 * Safari only starts audio from inside a click or key press, but an animation's cue plays from a timer or a scroll.
 * So the visitor's actions start it, and start it again if the phone paused it (a call, the lock screen).
 */
function wakeOnAction() {
  if (!enabled) return
  try {
    wake()
  } catch {
    // Audio is a nice-to-have; never let it break an interaction.
  }
}

function wake(): AudioContext {
  context ??= new AudioContext()
  if (context.state !== 'running') context.resume().catch(() => {})
  return context
}

export function isSoundEnabled() {
  return enabled
}

/** Plays a named cue, but only after the visitor turned sound on. Cyberpunk's animation cues are silent in Pixel. */
export function playSound(name: SoundName | CyberSoundName) {
  if (!enabled || typeof document === 'undefined') return
  // Until the first click or key press a browser keeps audio paused, and queued cues would all play at once on it.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
  // A button that opens a dialog reports twice (its click, then the dialog): play one.
  const now = performance.now()
  if (last?.name === name && now - last.at < 100) return
  last = { name, at: now }
  const cyber = document.documentElement.dataset.design === 'classic' ? cyberCues[name] : undefined
  if (cyber) playNotes(cyber, VOLUME, true)
  else if (name in cues) playNotes(cues[name as SoundName])
}

/**
 * Cyberpunk's output: distortion for grit, a dark reverb for space, and a limiter because its cues overlap.
 * Built once; an old browser without these parts plays the cues plain.
 */
let synthOut: GainNode | null = null
function synthBus(ctx: AudioContext): GainNode {
  if (synthOut) return synthOut
  const input = ctx.createGain()
  try {
    const drive = new WaveShaperNode(ctx, { curve: Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 9) / 4.5), oversample: '2x' })
    const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2400, Q: 0.5 })
    // Trims the bass headphones would overdo; phone speakers barely play it anyway.
    const trim = new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 130, gain: -7 })
    const room = new ConvolverNode(ctx, { buffer: darkRoom(ctx) })
    const wet = new GainNode(ctx, { gain: 0.35 })
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -12, ratio: 12, attack: 0.003, release: 0.15 })
    input.connect(drive).connect(tone).connect(trim).connect(limiter).connect(ctx.destination)
    trim.connect(room).connect(wet).connect(limiter)
  } catch {
    input.connect(ctx.destination)
  }
  return (synthOut = input)
}

/** A large concrete room: fading noise that also loses its highs. */
function darkRoom(ctx: AudioContext): AudioBuffer {
  const room = ctx.createBuffer(2, ctx.sampleRate * 1.2, ctx.sampleRate)
  for (const channel of [0, 1]) {
    const data = room.getChannelData(channel)
    let low = 0
    for (let i = 0; i < data.length; i++) {
      low += (Math.random() * 2 - 1 - low) * 0.12
      data[i] = low * (1 - i / data.length) ** 3
    }
  }
  return room
}

let noise: AudioBuffer | null = null
function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noise) return noise
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return noise
}

/**
 * Plays notes directly, without the "sound is on" check. Only for the
 * local sound lab (sound-lab.html), which is never part of the built site;
 * the site itself always goes through `playSound`.
 */
export function playNotes(notes: readonly Note[], volume = VOLUME, synth = false) {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return
  try {
    const ctx = wake()
    const start = ctx.currentTime + 0.005
    const master = ctx.createGain()
    master.gain.value = volume
    master.connect(synth ? synthBus(ctx) : ctx.destination)

    for (const note of notes) {
      const env = ctx.createGain()
      const t = start + note.at
      const end = t + note.dur
      // A tiny attack and a fast decay avoid clicks at the start and end of each note.
      env.gain.setValueAtTime(0, t)
      env.gain.linearRampToValueAtTime(WAVE_GAIN[note.wave] * (note.level ?? 1), t + (note.attack ?? 0.005))
      env.gain.exponentialRampToValueAtTime(0.001, end)
      env.connect(master)

      let into: AudioNode = env
      if (note.filter) {
        const filter = ctx.createBiquadFilter()
        filter.type = note.filter.type
        filter.Q.value = note.filter.q ?? 1
        filter.frequency.setValueAtTime(note.filter.from, t)
        if (note.filter.to) filter.frequency.exponentialRampToValueAtTime(note.filter.to, end)
        filter.connect(env)
        into = filter
      }
      const run = (source: AudioScheduledSourceNode) => {
        source.start(t)
        source.stop(end + 0.02)
      }

      if (note.wave === 'noise') {
        const hiss = ctx.createBufferSource()
        hiss.buffer = noiseBuffer(ctx)
        hiss.loop = true
        hiss.connect(into)
        run(hiss)
        continue
      }
      for (const cents of note.spread ? [-note.spread / 2, note.spread / 2] : [0]) {
        const osc = ctx.createOscillator()
        osc.type = note.wave
        osc.detune.value = cents
        osc.frequency.setValueAtTime(note.freq, t)
        if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, end)
        if (note.fm) {
          const mod = ctx.createOscillator()
          const depth = ctx.createGain()
          mod.frequency.value = note.freq * note.fm.ratio
          depth.gain.setValueAtTime(note.freq * note.fm.depth, t)
          depth.gain.exponentialRampToValueAtTime(1, end)
          mod.connect(depth).connect(osc.frequency)
          run(mod)
        }
        osc.connect(into)
        run(osc)
      }
    }
  } catch {
    // Audio is a nice-to-have; never let it break an interaction.
  }
}
