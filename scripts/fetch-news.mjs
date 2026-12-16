import { readFile, writeFile, rename, rm } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const feed = 'https://www.4gamer.net/rss/index.xml'
const games = JSON.parse(await readFile(new URL('../data/games.json', import.meta.url)))
const output = new URL('../data/news.json', import.meta.url)
const aliases = {
  'ストリートファイター6': 'スト6',
  'アズールレーン': 'アズレン',
  'アズールプロミリア': 'アズプロ'
}
const rules = [
  ['セール', /セール|割引|%OFF|半額/i],
  ['大会', /大会|トーナメント|選手権|リーグ戦/],
  ['アップデート', /アップデート|アプデ|更新|パッチ|新機能/],
  ['イベント・ガチャ', /イベント|ガチャ|コラボ|キャンペーン|ピックアップ/],
  ['発売', /発売|リリース|配信開始|サービス開始/]
]
const normalize = s => s.normalize('NFKC').replace(/\s/g, '')
const entities = new Map(Object.entries({
  amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:' ', hellip:'…',
  copy:'©', reg:'®', trade:'™', ndash:'–', mdash:'—', ldquo:'“', rdquo:'”'
}))
function decode(s) {
  return s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (raw, key) => {
    if (!key.startsWith('#')) return entities.get(key) ?? raw
    return String.fromCodePoint(Number(key.slice(1).replace(/^x/i,'0x')))
  })
}
function clean(s) {
  return decode(s).replace(/<\/?[a-z][^>]*>/gi,' ').replace(/\s+/g,' ').trim()
}

// Parse only the RSS 1.0 structure used by 4Gamer. Reject unmatched markup.
function parseItems(xml) {
  const items = []
  const stack = []
  let item, root
  const tokens = /<\?[^?]*\?>|<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\/([\w:.-]+)\s*>|<([\w:.-]+)(?:\s+[\w:.-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*\s*(\/?)>|[^<]+/gy
  let pos = 0
  while (pos < xml.length) {
    const match = tokens.exec(xml)
    if (!match) throw Error('XMLを解析できません')
    pos = tokens.lastIndex
    const [raw, end, start, empty] = match
    if (raw.startsWith('<?') || raw.startsWith('<!--')) continue
    if (start) {
      if (!stack.length) {
        if (root || start !== 'rdf:RDF') throw Error('RDF形式ではありません')
        root = true
      }
      if (empty) continue
      if (start === 'item' && stack.length === 1) item = Object.create(null)
      stack.push(start)
    } else if (end) {
      if (stack.pop() !== end) throw Error('XMLタグが一致しません')
      if (item && end === 'item' && stack.length === 1) {
        items.push(item)
        item = null
      }
    } else {
      if (!stack.length && raw.trim()) throw Error('XMLの外に文字があります')
      if (item && stack.length >= 3) {
        const field = stack[2]
        item[field] = (item[field] ?? '') + (raw.startsWith('<!') ? raw.slice(9,-3) : decode(raw))
      }
    }
  }
  if (stack.length || !items.length) throw Error('RSSが不完全または空です')
  return items
}

function story(item) {
  const headline = clean(item.title)
  const chars = Array.from(clean(item.description ?? ''))
  const summary = chars.length > 120 ? chars.slice(0,119).join('') + '…' : chars.join('')
  const link = new URL(item.link.trim())
  const published = item['dc:date']?.trim()
  if (!headline || link.origin !== new URL(feed).origin || link.username || link.password ||
      !Number.isFinite(Date.parse(published))) throw Error('記事の形式が不正です')
  const url = link.href
  const id = 'rss-' + createHash('sha256').update(url).digest('hex')
  const text = normalize(headline + ' ' + summary)
  const game = games.find(g => text.includes(normalize(g.title)) ||
    (aliases[g.title] && text.includes(aliases[g.title])))?.id ?? null
  const classify = s => rules.find(([, pattern]) => pattern.test(s))?.[0]
  const type = classify(normalize(headline)) ?? classify(normalize(summary)) ?? 'その他'
  return {id, game, type, headline, summary, source:'4Gamer.net', url, published}
}

const response = await fetch(feed, {signal: AbortSignal.timeout(30000)})
if (!response.ok) throw Error('RSS HTTP ' + response.status)
const xml = new TextDecoder('utf-8', {fatal:true}).decode(await response.arrayBuffer())
const stories = parseItems(xml).map(story).sort((a,b) => Date.parse(b.published) - Date.parse(a.published))
const unique = new Map()
for (const n of stories) if (!unique.has(n.id)) unique.set(n.id,n)
const news = [...unique.values()].slice(0,60)
const temp = new URL('news.json.' + process.pid + '.tmp', output)
try {
  await writeFile(temp, JSON.stringify(news,null,2) + '\n')
  await rename(temp,output)
} finally {
  await rm(temp,{force:true})
}
console.log(`ニュース ${news.length}件、関連付け ${news.filter(n=>n.game !== null).length}件`)
