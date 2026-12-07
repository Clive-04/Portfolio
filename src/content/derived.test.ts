/**
 * Values derived from the content files (counts, ticker items). Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { certifications } from './certifications.ts'
import { courseBadges, email, examCertifications, marqueeItems, published, stats } from './derived.ts'
import { profile } from './profile.ts'
import { projects } from './projects.ts'
import { skillGroups } from './skills.ts'

describe('derived content', () => {
  it('counts match the content files', () => {
    const liveCount = projects.filter((project) => project.links.live).length
    assert.equal(stats.length, 3)
    assert.equal(stats[0].value, projects.length)
    assert.equal(stats[1].value, certifications.filter((item) => item.published).length)
    assert.equal(stats[2].value, liveCount)
    assert.equal(published.length, stats[1].value)
  })

  it('splits published credentials into exams and course badges', () => {
    assert.equal(examCertifications.length + courseBadges.length, published.length)
    assert.ok(examCertifications.every((item) => item.kind === 'certification'))
    assert.ok(courseBadges.every((item) => item.kind === 'course-badge'))
  })

  it('assembles the email only when the profile has one', () => {
    if (profile.email) assert.equal(email, `${profile.email.user}@${profile.email.domain}`)
    else assert.equal(email, undefined)
  })

  it('lists each technology once, in skills order', () => {
    assert.equal(new Set(marqueeItems).size, marqueeItems.length)
    assert.equal(marqueeItems[0], skillGroups[0].skills[0].name)
  })
})
