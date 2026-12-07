// Post-build check: the full email address must never be one string in dist/ (it is assembled
// at render time). Also catches the URL-encoded (%40) and HTML-entity (&#64;, &commat;) forms,
// and scans source maps. Run after a build: `npm run build && npm run test:dist`.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { profile } from '../../src/content/profile.ts'

const DIST = process.env.DIST_DIR ?? 'dist'
if (!profile.email) {
  console.log('Passed  no email in the profile, nothing to hide')
  process.exit(0)
}
const { user, domain } = profile.email
const forms = [`${user}@${domain}`, `${user}%40${domain}`, `${user}&#64;${domain}`, `${user}&commat;${domain}`, `${user}&#x40;${domain}`]

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) yield* files(path)
    else yield path
  }
}

let scanned = 0
const found = []
try {
  for (const path of files(DIST)) {
    if (!/\.(html|js|css|json|txt|xml|svg|webmanifest|map)$/.test(path)) continue
    scanned++
    const text = readFileSync(path, 'utf8')
    for (const form of forms) if (text.toLowerCase().includes(form.toLowerCase())) found.push(`${path}: ${form}`)
  }
} catch (error) {
  console.error(`Failed  cannot read ${DIST}/ (run npm run build first): ${error.message}`)
  process.exit(1)
}
if (scanned === 0 || found.length) {
  console.error(`Failed  ${scanned === 0 ? 'no files scanned' : 'the full address appears in the build'}: ${found.join(', ')}`)
  process.exit(1)
}
console.log(`Passed  the full email address appears nowhere in ${scanned} files of ${DIST}/`)
