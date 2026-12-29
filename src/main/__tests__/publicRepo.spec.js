// @vitest-environment node
// This repository is public. The website and its demo, the accounts server with its admin
// panel, and tessel-host's Rust source have private repositories (AGENTS.md): none of their
// files come back here.
import { execFileSync } from 'node:child_process'
import { expect, it } from 'vitest'

const PRIVATE = [
  /^(?:site|web-demo|admin|crates|migrations)\//i,
  /(?:^|\/)wrangler\.(?:jsonc?|toml)$/i,
  /(?:^|\/)(?:Cargo\.(?:toml|lock)|[^/]+\.rs)$/,
  /(?:^|\/)adminPages?\.js$/i,
  /(?:^|\/)\.(?:env|dev\.vars)(?:\.|$)/i,
  /\.(?:pem|pfx|p12)$/i
]
const isPrivate = (file) => PRIVATE.some((re) => re.test(file))

it('holds no file of the private repositories', () => {
  const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }).split('\0').filter(Boolean)
  expect(files.length).toBeGreaterThan(100)
  expect(files.filter(isPrivate)).toEqual([])
})
it('knows them, and leaves the app its own', () => {
  for (const file of ['site/public/index.html', 'web-demo/src/main.js', 'src/adminPages.js', 'x/wrangler.jsonc', 'crates/host/src/main.rs', 'Cargo.toml', '.env', '.dev.vars', 'key.pem']) expect(isPrivate(file), file).toBe(true)
  for (const file of ['src/main/host/client.ts', 'resources/host/manifest.json', 'src/main/siteCookies.js']) expect(isPrivate(file), file).toBe(false)
})
