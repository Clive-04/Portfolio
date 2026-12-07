/**
 * Where each hologram panel floats (shard reader spec V6e). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { panelPose, poseTransform } from './panelLayout.ts'

describe('panelPose', () => {
  it('puts the front panel at zero', () => {
    for (const count of [1, 5, 8]) assert.deepEqual(panelPose(2 % count, 2 % count, count), { x: 0, y: 0, z: 0, rotY: 0, dim: 0, blur: 0 })
  })

  it('pushes every other panel back, dimmer and blurred', () => {
    for (let i = 1; i < 8; i++) {
      const pose = panelPose(i, 0, 8)
      assert.ok(pose.z < 0 && pose.dim > 0 && pose.blur > 0, JSON.stringify({ i, pose }))
    }
  })

  it('wraps around: the next panel sits right, the previous one left, at the same depth', () => {
    const next = panelPose(0, 7, 8)
    const prev = panelPose(6, 7, 8)
    assert.ok(next.x > 0 && prev.x < 0, JSON.stringify({ next, prev }))
    assert.equal(next.z, prev.z)
    assert.equal(next.x, -prev.x)
  })

  it('places the panels farther from the front deeper back', () => {
    const depth = [1, 2, 3, 4].map((d) => panelPose(d, 0, 8).z)
    assert.deepEqual([...depth].sort((a, b) => b - a), depth)
  })

  it('gives every panel its own pose for any count from 1 to 8', () => {
    for (let count = 1; count <= 8; count++) {
      const poses = Array.from({ length: count }, (_, i) => JSON.stringify(panelPose(i, 0, count)))
      assert.equal(new Set(poses).size, count, `count ${count}: ${poses.join(' ')}`)
    }
  })

  it('stacks the cards shallowly on a phone, with the previous one off to the left', () => {
    const next = panelPose(1, 0, 8, true)
    const prev = panelPose(7, 0, 8, true)
    assert.ok(next.z < 0 && next.z > -120 && next.blur === 0, JSON.stringify(next))
    assert.ok(prev.x < -1 && prev.dim === 1, JSON.stringify(prev))
  })
})

describe('poseTransform', () => {
  it('leaves the front panel untransformed', () => {
    assert.equal(poseTransform(panelPose(0, 0, 8), 1000, 600), 'translate3d(0px, 0px, 0px) rotateY(0deg)')
  })

  it('cancels the perspective shrink so a side panel lands at its share of the stage', () => {
    const pose = panelPose(1, 0, 8)
    const m = poseTransform(pose, 1000, 600, 1400).match(/translate3d\(([-\d.]+)px/)
    const x = Number(m?.[1]) * (1400 / (1400 - pose.z))
    assert.ok(Math.abs(x - pose.x * 1000) < 1, String(x))
  })
})
