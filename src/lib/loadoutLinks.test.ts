/**
 * Loadout implant chip link mapping (SR10 sector names, order, and two-way links).
 * Run with `npm test`.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { projects } from '../content/projects.ts'
import { skillGroups } from '../content/skills.ts'
import type { Project, SkillGroup } from '../content/types.ts'
import { loadoutLinks, projectsForSkill, sectorsForProject } from './loadoutLinks.ts'

const SR10_SECTORS = [
  'Optical interface',
  'Neural architecture',
  'Memory core',
  'Diagnostics suite',
  'Visual cortex',
  'Utility implants',
]

describe('loadoutLinks', () => {
  it('returns the six sectors with SR10 names in SR10 order', () => {
    const sectors = loadoutLinks(skillGroups, projects)
    assert.deepEqual(
      sectors.map((s) => s.sector),
      SR10_SECTORS,
    )
    assert.deepEqual(
      sectors.map((s) => s.code),
      ['FE', 'BE', 'DB', 'QA', 'UX', 'AI'],
    )
    assert.deepEqual(
      sectors.map((s) => s.plain),
      ['Frontend', 'Backend', 'Databases', 'Testing & quality', 'UI/UX & responsive', 'Tools & AI'],
    )
  })

  it('keeps SR10 order even when groups arrive in another order', () => {
    const reversed = [...skillGroups].reverse()
    const sectors = loadoutLinks(reversed, projects)
    assert.deepEqual(
      sectors.map((s) => s.sector),
      SR10_SECTORS,
    )
  })

  it('derives sector -> project slugs in projects order without duplicates or unknown slugs', () => {
    const sectors = loadoutLinks(skillGroups, projects)
    const db = sectors.find((s) => s.sector === 'Memory core')
    assert.ok(db)
    // Databases skills reference careertrack and pasa-buy only.
    assert.deepEqual(db.projectSlugs, ['careertrack', 'pasa-buy'])

    const withUnknown: SkillGroup[] = [
      {
        title: 'Databases',
        blurb: 'Schemas.',
        skills: [{ name: 'SQLite', projects: ['pedalya', 'ghost-project', 'careertrack', 'pedalya'] }],
      },
    ]
    const [only] = loadoutLinks(withUnknown, projects)
    assert.deepEqual(only.projectSlugs, ['careertrack', 'pedalya'])
  })

  it('links both ways: skill -> projects and project -> sectors', () => {
    const sectors = loadoutLinks(skillGroups, projects)
    const js = sectors[0].skills.find((k) => k.name === 'JavaScript')
    assert.ok(js)
    assert.deepEqual(projectsForSkill(js, projects), ['pasa-buy', 'pedalya', 'smartfeather'])

    const pedalyaSectors = sectorsForProject(sectors, 'pedalya')
    // Pedalya uses Frontend, Testing & quality (k6), UI/UX & responsive, Tools & AI (Git).
    assert.deepEqual(
      pedalyaSectors.map((entry) => entry.sector.sector),
      ['Optical interface', 'Diagnostics suite', 'Visual cortex', 'Utility implants'],
    )
    const diag = pedalyaSectors.find((entry) => entry.sector.sector === 'Diagnostics suite')
    assert.deepEqual(
      diag?.skills.map((k) => k.name),
      ['k6 load testing'],
    )
  })

  it('scales to extra projects, skills, and unknown groups without hardcoded counts', () => {
    const extraProjects: Project[] = [
      ...projects,
      ...Array.from({ length: 6 }, (_, i) => ({
        ...projects[0],
        slug: `sample-${i + 5}`,
        title: `Sample ${i + 5}`,
      })),
    ]
    const extraGroups: SkillGroup[] = [
      ...skillGroups,
      {
        title: 'Mobile',
        blurb: 'Android apps.',
        skills: [{ name: 'Kotlin', projects: ['sample-5', 'sample-10'] }],
      },
    ]
    const sectors = loadoutLinks(extraGroups, extraProjects)
    assert.equal(sectors.length, 7)
    const mobile = sectors[6]
    assert.equal(mobile.sector, 'Mobile')
    assert.deepEqual(mobile.projectSlugs, ['sample-5', 'sample-10'])
    assert.equal(sectorsForProject(sectors, 'sample-10').length, 1)
  })

  it('sorts each sector by linked-project count (descending, source order on ties)', () => {
    for (const sector of loadoutLinks(skillGroups, projects)) {
      const counts = sector.skills.map((k) => projectsForSkill(k, projects).length)
      assert.deepEqual(counts, [...counts].sort((a, b) => b - a), sector.sector)
    }
    const groups: SkillGroup[] = [
      {
        title: 'Frontend',
        blurb: 'UI.',
        skills: [
          { name: 'A', projects: ['pedalya'] },
          { name: 'B', projects: ['pedalya', 'careertrack', 'ghost-project'] },
          { name: 'C', projects: ['pedalya'] },
          { name: 'D', projects: [] },
        ],
      },
    ]
    const [only] = loadoutLinks(groups, projects)
    // B has 2 real projects (the unknown slug is ignored); A and C tie and keep source order.
    assert.deepEqual(
      only.skills.map((k) => k.name),
      ['B', 'A', 'C', 'D'],
    )
  })
})
