// Writes the latest release's version and date into the home page (site/public/index.html), when
// it is about to be put online (.github/workflows/site.yml). The page then says what its download
// button gives, not what main holds. GitHub not answering stops the deploy: the page online,
// with its version, stays as it is.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export function stamp(html, release) {
  const version = /^v(\d+\.\d+\.\d+)$/.exec(release?.tag_name || '')?.[1]
  const at = new Date(release?.published_at || NaN)
  if (!version || Number.isNaN(at.getTime())) throw new Error('No usable release')
  const date = (lang) => new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'America/Toronto' }).format(at)
  const line = (lang, text) => `<p class="cta-note" lang="${lang}">${text}</p>`
  let found = 0
  const out = html.replace(/<!-- release:start -->[\s\S]*?<!-- release:end -->/g, () => {
    found++
    return `<!-- release:start -->${line('en', `Version ${version}, ${date('en-US')}.`)}${line('fr', `Version ${version}, ${date('fr-CA')}.`)}<!-- release:end -->`
  })
  if (found !== 1) throw new Error(`The home page has ${found} places for the release, not 1`)
  return out
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const token = process.env.GITHUB_TOKEN
  const res = await fetch('https://api.github.com/repos/mindkind1337/tessel/releases/latest', {
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'tessel-site', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(20000)
  })
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`)
  const file = join(import.meta.dirname, '..', 'site', 'public', 'index.html')
  const release = await res.json()
  writeFileSync(file, stamp(readFileSync(file, 'utf8'), release))
  console.log(`Home page: ${release.tag_name}`)
}
