import type { SkillGroup } from './types.ts'

/**
 * Skills grouped by capability, each mapped to the projects whose
 * repositories show it (checked 2026-11-21/22; Pasa-Buy additions 2026-11-25). Technologies without
 * project evidence are left out. Project slugs match projects.ts.
 * Pasa-Buy's later hardening pass was carried out with AI coding agents under
 * Clive's direction and review; skills from that pass list Pasa-Buy under
 * ssisted, which the matrix shows as a hollow ring rather than a filled dot.
 */
export const skillGroups: SkillGroup[] = [
  {
    title: 'Frontend',
    blurb: 'Interfaces, layouts, and component code.',
    skills: [
      { name: 'React', projects: ['careertrack'] },
      { name: 'Next.js', projects: ['careertrack'] },
      { name: 'TypeScript', projects: ['careertrack'] },
      { name: 'JavaScript', projects: ['pasa-buy', 'pedalya', 'smartfeather'] },
      { name: 'HTML & CSS', projects: ['careertrack', 'pasa-buy', 'pedalya', 'smartfeather'] },
      { name: 'Blade templates', projects: ['pedalya', 'smartfeather'] },
      { name: 'Tailwind CSS', projects: ['careertrack'] },
    ],
  },
  {
    title: 'Backend',
    blurb: 'APIs, server logic, and authentication.',
    skills: [
      { name: 'Python · FastAPI', projects: ['careertrack'] },
      { name: 'PHP · CodeIgniter 4', projects: ['pasa-buy'] },
      { name: 'PHP · Laravel', projects: ['smartfeather'] },
      { name: 'REST APIs', projects: ['careertrack'] },
      { name: 'Payment integration (test mode)', projects: ['pasa-buy'], assisted: ['pasa-buy'] },
      { name: 'Real-time chat', projects: ['pasa-buy'], assisted: ['pasa-buy'] },
      { name: 'JWT authentication', projects: ['careertrack'] },
    ],
  },
  {
    title: 'Databases',
    blurb: 'Schemas, queries, and migrations.',
    skills: [
      { name: 'PostgreSQL', projects: ['careertrack'] },
      // CareerTrack's production database and private résumé storage (DEPLOYMENT.md; checked 2026-11-25).
      // SmartFeather also uses Supabase Storage, but that code is by teammates, so it is not listed here.
      { name: 'Supabase (Postgres & storage)', projects: ['careertrack'] },
      { name: 'MySQL', projects: ['pasa-buy'] },
      { name: 'SQLAlchemy', projects: ['careertrack'] },
      { name: 'Alembic migrations', projects: ['careertrack'] },
      { name: 'Transactions & row locking', projects: ['pasa-buy'], assisted: ['pasa-buy'] },
    ],
  },
  {
    title: 'Testing & quality',
    blurb: 'Automated tests, load tests, and hardening.',
    skills: [
      { name: 'Vitest', projects: ['careertrack'] },
      { name: 'Playwright', projects: ['careertrack'] },
      { name: 'PHPUnit', projects: ['pasa-buy'], assisted: ['pasa-buy'] },
      { name: 'k6 load testing', projects: ['pedalya'] },
      { name: 'Security hardening', projects: ['careertrack', 'pasa-buy'], assisted: ['pasa-buy'] },
      { name: 'CI with GitHub Actions', projects: ['pasa-buy'], assisted: ['pasa-buy'] },
    ],
  },
  {
    title: 'UI/UX & responsive',
    blurb: 'Layouts and flows that work on any screen.',
    skills: [
      { name: 'Responsive layouts', projects: ['careertrack', 'pasa-buy', 'pedalya', 'smartfeather'], assisted: ['pasa-buy'] },
      { name: 'Responsive navigation', projects: ['pedalya', 'smartfeather'] },
      { name: 'Form validation', projects: ['careertrack', 'pasa-buy', 'pedalya'], assisted: ['pasa-buy'] },
      { name: 'Dashboard interfaces', projects: ['careertrack', 'pasa-buy', 'pedalya', 'smartfeather'], assisted: ['pasa-buy'] },
    ],
  },
  {
    title: 'Tools & AI',
    blurb: 'Version control, deployment, and AI APIs.',
    skills: [
      { name: 'Git & GitHub', projects: ['careertrack', 'pasa-buy', 'pedalya', 'smartfeather'] },
      { name: 'Docker', projects: ['careertrack'] },
      { name: 'Vercel & Render', projects: ['careertrack'] },
      { name: 'Gemini API', projects: ['careertrack'] },
      { name: 'AI coding agents (Claude Code, Codex)', projects: ['pasa-buy'] },
    ],
  },
]
