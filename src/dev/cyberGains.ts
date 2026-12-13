/** Measured by rendering each candidate, so every version of a sound plays equally loud. Generated; not tuned by hand. */
import type { Version } from './cyberVersions'

export const gains: Record<string, Record<Version, number>> = {
  'Dive': { A: 1.03, B: 1.27, C: 1.06 },
  'Open a project': { A: 0.64, B: 1.09, C: 1.69 },
  'Close a project': { A: 2.67, B: 2.32, C: 2.43 },
  'Switch project': { A: 0.64, B: 2.01, C: 1.41 },
  'Section change': { A: 1.29, B: 1.85, C: 1.21 },
  'Skill category': { A: 0.63, B: 1.57, C: 1.36 },
  'Skill': { A: 3.07, B: 4.84, C: 2.33 },
  'Process stage': { A: 0.62, B: 0.87, C: 0.55 },
  'Flip a badge': { A: 1.4, B: 1.56, C: 1.26 },
  'Run a command': { A: 0.97, B: 1.37, C: 0.76 },
  'Copy': { A: 1.63, B: 2.27, C: 1.07 },
  'Section link': { A: 2.43, B: 3.59, C: 2.22 },
  'Open a menu': { A: 1.26, B: 2.01, C: 1.27 },
  'Close a menu': { A: 2.72, B: 2.11, C: 2.96 },
  'Filter': { A: 2.51, B: 3.11, C: 2.33 },
  'Previous / Next': { A: 1.64, B: 2.26, C: 3.3 },
  'Open another site': { A: 0.75, B: 2.63, C: 1.28 },
  'Résumé download': { A: 1.19, B: 1.74, C: 1.11 },
  'Email and confirm': { A: 0.87, B: 1.75, C: 0.66 },
}
