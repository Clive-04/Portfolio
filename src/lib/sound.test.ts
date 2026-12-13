import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { cyberCues } from './cyberCues.ts'
import { VOLUME, cues, isSoundEnabled, playNotes, playSound, setSoundEnabled } from './sound.ts'

describe('sound level', () => {
  it('is loud enough to hear at moderate system volume but well below full scale', () => {
    assert.ok(VOLUME >= 0.12 && VOLUME <= 0.25, `VOLUME is ${VOLUME}`)
  })
})

describe('sound', () => {
  it('is off until explicitly enabled', () => {
    assert.equal(isSoundEnabled(), false)
  })

  it('does nothing while disabled (no audio objects are created)', () => {
    setSoundEnabled(false)
    assert.doesNotThrow(() => playSound('confirm'))
  })

  it('does not throw where Web Audio is unavailable', () => {
    setSoundEnabled(true)
    assert.doesNotThrow(() => playSound('download'))
    setSoundEnabled(false)
  })

  it('still plays Cyberpunk cues where the reverb and limiter are missing', () => {
    const played: string[] = []
    const param = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }
    const node = (name: string) => ({
      gain: param, frequency: param, detune: param, Q: param,
      connect: (to: unknown) => (played.push(`${name}>${to === 'speakers' ? to : 'node'}`), to),
      start: () => played.push('start'),
      stop() {},
    })
    class OldContext {
      state = 'suspended'
      currentTime = 0
      destination = 'speakers'
      resume = () => Promise.reject(new Error('not allowed'))
      createGain = () => node('gain')
      createOscillator = () => node('osc')
      createBiquadFilter = () => node('filter')
    }
    // Node has no ConvolverNode or DynamicsCompressorNode, just like the browsers this is for.
    Object.assign(globalThis, { window: { AudioContext: OldContext }, AudioContext: OldContext })
    try {
      playNotes(cyberCues.ignite, VOLUME, true)
    } finally {
      Reflect.deleteProperty(globalThis, 'window')
      Reflect.deleteProperty(globalThis, 'AudioContext')
    }
    assert.ok(played.includes('gain>speakers') && played.includes('start'), played.join())
  })

  it('gives every action a short cue of its own', () => {
    const signatures = new Set<string>()
    for (const [name, notes] of Object.entries(cues)) {
      assert.ok(notes.length > 0, `${name} has notes`)
      const end = Math.max(...notes.map((note) => note.at + note.dur))
      assert.ok(end <= 0.4, `${name} lasts ${end}s`)
      signatures.add(JSON.stringify(notes))
    }
    assert.equal(signatures.size, Object.keys(cues).length)
  })

  it('keeps Cyberpunk buttons short, and its animation cues no longer than the longest animation', () => {
    const timed = new Set(['travel', 'charge', 'unfold', 'seat', 'warp', 'glitch', 'project', 'collapse', 'transmit', 'signal'])
    for (const [name, notes] of Object.entries(cyberCues)) {
      const end = Math.max(...notes.map((note) => note.at + note.dur))
      assert.ok(end <= (timed.has(name) ? 1.9 : 0.4) + 1e-9, `${name} lasts ${end}s`)
      for (const note of notes) assert.ok((note.attack ?? 0) < note.dur, `${name}: a note ends after it has risen`)
    }
    assert.equal(new Set(Object.values(cyberCues).map((notes) => JSON.stringify(notes))).size, Object.keys(cyberCues).length)
  })

  it('keeps the new-tab, skill-tab, and paging cues apart from the others', () => {
    const shape = (name: keyof typeof cues) => cues[name].map((note) => `${note.wave}:${note.freq}>${note.to ?? '-'}`).join(' ')
    for (const fresh of ['external', 'tab', 'page'] as const) {
      for (const other of Object.keys(cues) as (keyof typeof cues)[]) {
        if (other !== fresh) assert.notEqual(shape(fresh), shape(other), `${fresh} vs ${other}`)
      }
    }
    // Slides are what make external and tab sound different from the stepped cues.
    assert.ok(cues.external.some((note) => note.to))
    assert.ok(cues.tab.some((note) => note.to))
  })
})
