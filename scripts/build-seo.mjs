import {readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync} from 'node:fs'

const SITE_URL = 'https://x7m4q9v2k6.github.io/game-info-site/'
const path = name => new URL('../' + name, import.meta.url)
const read = name => readFileSync(path(name), 'utf8')
const [games, events, news] = ['games', 'events', 'news'].map(name => {
  const rows = JSON.parse(read('data/' + name + '.json'))
  if (!Array.isArray(rows) || !rows.length) throw Error(name + ' のデータが空または不正です')
  return rows
})

const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}
const esc = value => String(value).replace(/[&<>"']/g, c => entities[c])
function external(url, label) {
  if (!/^https?:\/\//i.test(url)) return esc(label)
  return `<a href="${esc(url)}" rel="noopener">${esc(label)}</a>`
}

function metadata(title, description, url, schema) {
  const images = schema.image ? `<meta property="og:image" content="${esc(schema.image)}">
<meta name="twitter:image" content="${esc(schema.image)}">
` : ''
  const json = JSON.stringify({'@context':'https://schema.org', ...schema, url})
    .replaceAll('<', '\\u003c')
  return `<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="${schema['@type'] === 'WebSite' ? 'website' : 'article'}">
<meta property="og:url" content="${esc(url)}">
${images}<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<script type="application/ld+json">${json}</script>`
}

const top = metadata('GamePort | ゲーム発売スケジュール・最新情報',
  '新作ゲームの発売日や対応機種、価格を一覧で確認。気になるゲームをフォローして、イベント予定や最新ニュースをチェックできます。',
  SITE_URL, {'@type':'WebSite', name:'GamePort'})
const index = read('index.html')
const block = /<!-- SEO -->[\s\S]*?<!-- \/SEO -->/
if (!block.test(index)) throw Error('index.html に SEO コメントがありません')

function list(rows, render) {
  return rows.length ? '<ul>' + rows.map(row => '<li>' + render(row) + '</li>').join('\n') + '</ul>'
    : '<p>現在、情報はありません。</p>'
}

const eventDate = e => (e.type === 'イベント終了' ? e.end : e.start).slice(0,10)
function page(g, url) {
  const image = typeof g.cover === 'string' && g.cover.startsWith('https://images.igdb.com/') ? g.cover : undefined
  const release = `${g.release || '未定'}（${g.precision}）`
  const platforms = g.platforms.join('、')
  const head = metadata(`${g.title} 発売日・対応機種 | GamePort`,
    `『${g.title}』の発売日は${release}、対応機種は${platforms}、ジャンルは${g.genre}、メーカーは${g.maker}です。`, url,
    {'@type':'VideoGame', name:g.title, image, genre:g.genre, gamePlatform:g.platforms,
      publisher:{'@type':'Organization', name:g.maker},
      datePublished:g.precision === '確定' && g.release ? g.release : undefined})
  const schedule = events.filter(e => e.game === g.id).sort((a,b) => eventDate(a).localeCompare(eventDate(b)))
  const stories = news.filter(n => n.game === g.id)
  const label = /\/\/(www\.)?igdb\.com\//i.test(g.official) ? 'IGDBで見る' : '公式サイト'
  return `<!doctype html>
<html lang="ja"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${head}
<style>
body{max-width:46rem;margin:auto;padding:1.5rem;font:1rem/1.8 system-ui;color:#25233b;overflow-wrap:anywhere}
a{color:#5438ba} h1,h2{line-height:1.4} h2,footer{border-top:1px solid #ddd;padding-top:1rem}
dl{display:grid;grid-template-columns:6em 1fr;gap:.5rem}dt{font-weight:bold}dd{margin:0}
</style></head><body>
<nav><a href="../">GamePort トップ</a>　<a href="../?game=${g.id}">アプリで詳細を見る</a></nav>
<main><h1>${esc(g.title)}</h1>
${image ? `<img src="${esc(image)}" alt="${esc(g.title)}" width="180" style="max-width:100%">` : ''}<dl>
<dt>発売日</dt><dd>${esc(release)}</dd>
<dt>対応機種</dt><dd>${esc(platforms)}</dd>
<dt>ジャンル</dt><dd>${esc(g.genre)}</dd>
<dt>メーカー</dt><dd>${esc(g.maker)}</dd>
${g.price == null ? '' : '<dt>価格</dt><dd>' + esc(g.price.toLocaleString('ja-JP')) + '円</dd>'}
</dl>
${external(g.official,label)}
<h2>予定</h2>
${list(schedule, e => esc(eventDate(e)) + '　' + esc(e.name))}
<h2>関連ニュース</h2>
${list(stories, n => external(n.url,n.headline) + '（出典 ' + esc(n.source) + '）')}
</main>
<footer>発売予定データ出典　${external('https://www.igdb.com/', 'IGDB')}</footer>
</body></html>
`
}

// 全入力の読み込みとレンダリングを終えてから書き込み、最後に古いページを削除する。
const pages = new Map()
const urls = [`<url><loc>${esc(SITE_URL)}</loc></url>`]
for (const g of games) {
  const file = g.id + '.html'
  if (!Number.isSafeInteger(g.id) || pages.has(file) || !g.title || !/^\d{4}-\d\d-\d\d/.test(g.checkedAt)) {
    throw Error('ゲームデータが不正です: ' + g.id)
  }
  const url = SITE_URL + 'games/' + file
  pages.set(file, page(g,url))
  urls.push(`<url><loc>${esc(url)}</loc><lastmod>${g.checkedAt.slice(0,10)}</lastmod></url>`)
}
mkdirSync(path('games'), {recursive:true})
for (const [file, html] of pages) writeFileSync(path('games/' + file), html)
writeFileSync(path('index.html'), index.replace(block, () => `<!-- SEO -->\n${top}\n<!-- /SEO -->`))
writeFileSync(path('sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`)
writeFileSync(path('robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}sitemap.xml\n`)
for (const file of readdirSync(path('games'), {withFileTypes:true})) {
  if (file.isFile() && file.name.endsWith('.html') && !pages.has(file.name)) unlinkSync(new URL(encodeURIComponent(file.name), path('games/')))
}
console.log(`ゲームページ ${pages.size}件、サイトマップ ${urls.length}件、トップ・robots.txt 各1件`)
