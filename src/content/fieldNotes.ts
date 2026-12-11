/** Field notes: lessons pinned to the project they came from. Clive confirmed this text on 2026-12-11. */
export interface FieldNote { project: string; kind: 'Lesson' | 'Technical' | 'Reflection' | 'Experiment'; title: string; body: string }

export const fieldNotes: FieldNote[] = [
  { project: 'CareerTrack', kind: 'Lesson', title: 'Proxy the API so cookies stay first-party', body: 'Routing /api through the Next.js app on Vercel kept the JWT cookies first-party, so auth and CSRF work without cross-site cookie rules.' },
  { project: 'Pasa-Buy', kind: 'Technical', title: 'Money is an integer', body: 'Storing centavos as integers, with row locks on the wallet, stopped rounding drift and double spends under concurrent payments.' },
  { project: 'Pedalya', kind: 'Lesson', title: 'Don’t trust a webhook on its word', body: 'The payment webhook re-checks the status with Maya’s API before it updates a booking. A forged call changes nothing.' },
  { project: 'SmartFeather', kind: 'Reflection', title: 'Rules first, AI second', body: 'Sensor readings pass a rule engine before any AI summary. The AI explains a finding; it never decides one.' },
  { project: 'Pasa-Buy', kind: 'Lesson', title: 'Keep your history', body: 'I re-created a repository once because I didn’t know how to push updates. The real history now lives in a second repo. I learned Git properly after that.' },
  { project: 'This portfolio', kind: 'Experiment', title: 'A 1.7 KB font broke the launch', body: 'Vite inlined a small font as a data URI and the CSP blocked it. Now fonts are never inlined, and I test the CSP before each deploy.' },
]
