import { readFileSync, writeFileSync, renameSync, rmSync, linkSync, mkdtempSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const base = 100000
const dir = fileURLToPath(new URL('../data/', import.meta.url))
const genres = new Map([
  ['Role-playing (RPG)', 'RPG'],
  ['Shooter', 'シューティング'],
  ['Fighting', '格闘'],
  ['Adventure', 'アドベンチャー'],
  ['Platform', 'アクション'],
  ['Racing', 'レース'],
  ['Sport', 'スポーツ'],
  ['Strategy', 'ストラテジー'],
  ['Turn-based strategy (TBS)', 'ストラテジー'],
  ['Real Time Strategy (RTS)', 'ストラテジー'],
  ['Puzzle', 'パズル'],
  ['Simulator', 'シミュレーション'],
  ['Indie', 'インディー'],
  ['Arcade', 'アーケード'],
  ['Music', '音楽'],
  ['Point-and-click', 'アドベンチャー'],
  ['Visual Novel', 'アドベンチャー'],
  ['Card & Board Game', 'カード・ボード'],
  ['MOBA', 'MOBA'],
  ['Quiz/Trivia', 'クイズ'],
  ['Tactical', 'ストラテジー'],
  ["Hack and slash/Beat 'em up", 'アクション'],
  ['Pinball', 'ピンボール'],
])
const platforms = new Map([
  ['PlayStation 5', 'PS5'],
  ['PlayStation 4', 'PS4'],
  ['Nintendo Switch 2', 'Switch 2'],
  ['Nintendo Switch', 'Switch'],
  ['PC (Microsoft Windows)', 'PC'],
])

const targetPlatforms = new Set([
  'PS5', 'PS4', 'Switch 2', 'Switch', 'Xbox Series X|S', 'Xbox One', 'iOS', 'Android',
])

async function post(url, body, headers) {
  const res = await fetch(url, { method: 'POST', body, headers, signal: AbortSignal.timeout(30000) })
  if (!res.ok) throw Error(url + ' HTTP ' + res.status)
  return res.json().catch(() => { throw Error('APIのJSONが不正です') })
}

async function fetchDates(today) {
  const { IGDB_CLIENT_ID: client_id, IGDB_CLIENT_SECRET: client_secret } = process.env
  if (!client_id?.trim() || !client_secret?.trim()) throw Error('IGDB_CLIENT_ID / IGDB_CLIENT_SECRET が必要です')
  const token = await post('https://id.twitch.tv/oauth2/token',
    new URLSearchParams({ client_id, client_secret, grant_type: 'client_credentials' }))
  if (!token?.access_token) throw Error('Twitch認証に失敗しました')
  const start = Date.parse(today) / 1000
  const interval = 30 * 86400
  const rows = []
  for (let i = 0; i < 4; i++) {
    const from = start + i * interval
    const batch = await post('https://api.igdb.com/v4/release_dates', `
      fields date, human, date_format.format, region, platform.name, game.id, game.name, game.url, game.game_type, game.hypes, game.cover.image_id,
        game.genres.name, game.platforms.name, game.alternative_names.name, game.alternative_names.comment,
        game.involved_companies.company.name, game.involved_companies.developer, game.involved_companies.publisher;
      where date >= ${from} & date < ${from + interval};
      sort date asc;
      limit 500;`, { 'Client-ID': client_id, Authorization: 'Bearer ' + token.access_token })
    if (!Array.isArray(batch)) throw Error('発売予定の形式が不正です')
    rows.push(...batch)
  }
  return rows
}

const humanDate = /^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (?:0?[1-9]|[12]\d|3[01]), \d{4}$/i
const rank = region => region === 5 ? 0 : region === 8 ? 1 : 2
function convert(rows, checkedAt) {
  const selected = new Map()
  for (const row of rows) {
    const { game, date } = row
    if (!row.date_format?.format?.includes('DD') && !humanDate.test(row.human)) continue
    if (![0, 8, 9].includes(game?.game_type ?? 0)) continue
    if (!Number.isSafeInteger(game?.id) || game.id <= 0 || !Number.isInteger(date)) {
      throw Error('発売予定の必須項目が不正です')
    }
    // 同じ優先度なら日付昇順の先頭を残す
    const prev = selected.get(game.id)
    if (!prev || rank(row.region) < rank(prev.region)) selected.set(game.id, row)
  }
  const results = []
  for (const { game, date } of selected.values()) {
    const names = (game.platforms || []).map(p => platforms.get(p.name) || p.name)
    if (!names.some(name => targetPlatforms.has(name)) && (game.hypes ?? 0) < 5) continue
    const title = game.alternative_names?.find(a => /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(a.name))?.name || game.name
    const imageId = game.cover?.image_id
    const genre = game.genres?.[0]?.name
    const companies = game.involved_companies || []
    const company = role => companies.find(c => c[role] && c.company?.name)?.company.name
    if (!title?.trim() || new URL(game.url).protocol !== 'https:') throw Error('タイトルまたはURLが不正です')
    results.push({
      cover: typeof imageId === 'string' && /^[A-Za-z0-9]+$/.test(imageId)
        ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${imageId}.jpg` : null,
      id: base + game.id, title, genre: genres.get(genre) || genre || 'その他',
      platforms: names,
      maker: company('publisher') || company('developer') || '不明',
      price: null, online: null, official: game.url,
      release: new Date(date * 1000).toISOString().slice(0, 10), precision: '確定',
      checkedAt, addedAt: checkedAt.slice(0, 10),
      shops: { amazon: null, rakuten: null, yahoo: null }
    })
  }
  return { confirmedCount: selected.size, results }
}

function manual(file) {
  const rows = JSON.parse(readFileSync(dir + file, 'utf8'))
  if (rows.some(r => !Number.isSafeInteger(r.id))) throw Error(file + ' のIDが不正です')
  return rows.filter(r => r.id < base)
}

function save(games, events) {
  const tmp = mkdtempSync(dir + '.schedule-')
  try {
    for (const [file, data] of Object.entries({ 'games.json': games, 'events.json': events })) {
      writeFileSync(tmp + '/' + file, JSON.stringify(data, null, 2) + '\n')
    }
    linkSync(dir + 'games.json', tmp + '/original')
    renameSync(tmp + '/games.json', dir + 'games.json')
    try {
      renameSync(tmp + '/events.json', dir + 'events.json')
    } catch (error) {
      renameSync(tmp + '/original', dir + 'games.json')
      throw error
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

const normalize = title => title.normalize('NFKC').replace(/\s/g, '')
try {
  const checkedAt = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 19) + '+09:00'
  const rows = await fetchDates(checkedAt.slice(0, 10))
  const { confirmedCount, results } = convert(rows, checkedAt)
  console.log(`API取得 ${rows.length}件、確定日として採用 ${confirmedCount}件（ゲームID重複排除後）、絞り込み後 ${results.length}件`)
  if (!results.length) throw Error('取得対象が0件のため更新しません')
  const games = manual('games.json')
  const events = manual('events.json')
  const titles = new Set(games.map(g => normalize(g.title)))
  const added = results.filter(g => !titles.has(normalize(g.title)))
  for (const g of added) {
    events.push({ id: g.id, game: g.id, name: g.title + ' 発売', type: '発売',
      start: g.release + 'T00:00:00+09:00', end: null, official: g.official })
  }
  save([...games, ...added], events)
  console.log(`自動取得 ${added.length}件（手動 ${games.length}件と合わせて合計 ${games.length + added.length}件）`)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
