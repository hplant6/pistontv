// Posts a release in pistonTV's Discord: .github/workflows/discord-release.yml runs it when one is published.
//   TAG=v2.0.3 DISCORD_WEBHOOK=https://… node scripts/discord-release.mjs
//   TAG=v2.0.3 node scripts/discord-release.mjs --dry-run     (shows the post, sends nothing)
// The webhook's address is a password: anyone who has it can post. It's kept in the repo's Actions secrets.

const REPO = process.env.GITHUB_REPOSITORY || 'hplant6/pistontv'
/** Longer notes than this become one line a point (Discord's own limit is 4,096). */
const LONG = 1200
const MOST = 3500

/** The notes as they are, or only each point's bold opening sentence when they're long. */
export function shorten(notes) {
  const text = notes.replace(/\r/g, '').trim()
  if (text.length <= LONG) return text
  const lines = text.split('\n').flatMap((line) => {
    if (/^#{1,3} /.test(line)) return [line]
    if (!line.startsWith('- ')) return []
    return [line.match(/^- \*\*.+?\*\*/)?.[0] ?? (line.length > 160 ? `${line.slice(0, 157).trimEnd()}…` : line)]
  })
  let out = ''
  for (const line of lines) {
    if (out.length + line.length > MOST) return `${out}…and more`
    out += `${line}\n`
  }
  return out.trim() || `${text.slice(0, LONG).trimEnd()}…`
}

export function message(release) {
  const version = release.tag_name.replace(/^v/, '')
  return {
    username: 'pistonTV',
    // Nothing in the notes may ping anyone.
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: `pistonTV ${version} is out`,
        url: release.html_url,
        color: 0xf5a623,
        description: [
          shorten(release.body ?? ''),
          'Already have pistonTV? Update in **Settings → General → Updates**.',
          `**[Download](https://github.com/${REPO}/releases/download/${release.tag_name}/vaporTV.AppImage)** · **[Full notes](${release.html_url})**`
        ].filter(Boolean).join('\n\n'),
        timestamp: release.published_at
      }
    ]
  }
}

async function post(webhook, body) {
  const url = new URL(webhook)
  url.searchParams.set('wait', 'true')
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (res.ok) return
    // Only when Discord says it didn't take it, so a post is never doubled.
    if (res.status !== 429 || attempt === 3) throw new Error(`Discord answered ${res.status}: ${(await res.text()).slice(0, 300)}`)
    const wait = Number(res.headers.get('retry-after')) || 2
    await new Promise((done) => setTimeout(done, Math.min(wait, 30) * 1000))
  }
}

async function main() {
  const tag = process.env.TAG ?? ''
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) throw new Error('TAG must be a release such as v2.0.3')
  const headers = { Accept: 'application/vnd.github+json', ...(process.env.GH_TOKEN ? { Authorization: `Bearer ${process.env.GH_TOKEN}` } : {}) }
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/tags/${tag}`, { headers })
  if (!res.ok) throw new Error(`GitHub has no release ${tag} (${res.status})`)
  const body = message(await res.json())
  if (process.argv.includes('--dry-run')) return console.log(JSON.stringify(body, null, 2))
  const webhook = process.env.DISCORD_WEBHOOK?.trim()
  if (!webhook) throw new Error("The DISCORD_WEBHOOK secret isn't set (repo Settings → Secrets and variables → Actions)")
  await post(webhook, body)
  console.log(`Posted ${tag} to Discord`)
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
