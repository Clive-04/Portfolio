/** The evolution route: education, credentials and quests in order, ending at the next open checkpoint. Clive confirmed these entries and dates on 2026-12-11. */
export interface JourneyStop { kind: 'edu' | 'cert' | 'quest' | 'next'; when: string; title: string; detail: string }

export const journey: JourneyStop[] = [
  { kind: 'edu', when: '2023', title: 'Started BS IT at FEU Tech', detail: 'Web and Mobile Applications track.' },
  { kind: 'cert', when: 'Nov 2024', title: 'IT Specialist – Databases', detail: 'Certiport.' },
  { kind: 'cert', when: 'Feb 2025', title: 'CCST Networking and IT Specialist – Python', detail: 'My first Cisco certification, plus Python.' },
  { kind: 'edu', when: '2025', title: 'Joined AITS', detail: 'Member, Alliance of Information Technology Students.' },
  { kind: 'quest', when: 'Mar – Apr 2026', title: 'Pasa-Buy for a client', detail: 'Frontend and most backend features, with one collaborator.' },
  { kind: 'cert', when: 'Mar 2026', title: 'PMI Project Management Ready', detail: 'Planning and delivery basics.' },
  { kind: 'quest', when: '2026', title: 'SmartFeather capstone', detail: 'Manager and admin frontend for MJBJ Corporation, team of four.' },
  { kind: 'quest', when: 'Oct – Nov 2026', title: 'CareerTrack, solo', detail: 'Interface, API, AI features, tests, and deployment.' },
  { kind: 'cert', when: 'Nov 2026', title: 'Portfolio launched, Azure Data Fundamentals', detail: 'Scored 100 on all four PageSpeed categories at launch.' },
  { kind: 'next', when: 'Next', title: 'My first internship', detail: 'Full-stack or front-end. This checkpoint is still open.' },
]
