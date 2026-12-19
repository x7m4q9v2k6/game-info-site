import {readFileSync} from 'node:fs'

const SITE_URL = 'https://x7m4q9v2k6.github.io/game-info-site/'
const separator = '\n--------------------'
const platforms = new Set(['PS5', 'PS4', 'Switch 2', 'Switch', 'Xbox Series X|S', 'Xbox One', 'iOS', 'Android'])
const japanese = game => /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(game.title)
const excludedTitle = game => /\p{Script=Han}/u.test(game.title) &&
  !japanese(game) && !/\p{Script=Latin}/u.test(game.title)
const read = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url), 'utf8'))
const shortDate = date => Number(date.slice(5, 7)) + '/' + Number(date.slice(8))
const longDate = date => shortDate(date).replace('/', '月') + '日'

function weight(text) {
  const expanded = text.normalize('NFC').replace(/https?:\/\/\S+/gu, 'x'.repeat(23))
  let total = 0
  for (const c of expanded) {
    total += /[\u0000-\u10ff\u2000-\u200d\u2010-\u201f\u2032-\u2037]/u.test(c) ? 1 : 2
  }
  return total
}

function releases(games, start, last, week) {
  const all = games.filter(g => start <= g.release && g.release <= last && !excludedTitle(g))
  const selected = all.filter(g => g.precision === '確定' &&
    (japanese(g) || (g.cover && g.platforms.some(p => platforms.has(p)))))
    .sort((a, b) => japanese(b) - japanese(a) || a.release.localeCompare(b.release))
    .slice(0, week ? 6 : 4)
  if (!selected.length) return '対象なし'

  while (selected.length) {
    const remaining = all.length - selected.length
    const lines = selected.map(g => {
      const devices = g.platforms.slice(0, 3).join(' / ') + (g.platforms.length > 3 ? 'ほか' : '')
      return (week ? shortDate(g.release) + ' ' : '・') + g.title + (devices ? '（' + devices + '）' : '')
    })
    const post = [
      week ? '【今週の発売予定】' + longDate(start) + '〜' + longDate(last) : '【今日発売】' + longDate(start),
      ...lines,
      week ? '発売スケジュールはこちら' :
        (remaining ? 'ほか' + remaining + '本。' : '') + '発売スケジュールとフォロー機能はこちら',
      SITE_URL + '?tab=1',
      '※発売日は変更される場合があります',
      '#ゲーム発売日'
    ].join('\n')
    if (weight(post) <= 280) {
      const covers = selected.map(g => g.cover).filter(Boolean).slice(0, 4)
      return [post + separator, ...covers].join('\n')
    }
    selected.pop()
  }
  throw Error('1本でも投稿文が加重文字数280を超えます')
}

function reminders(games, start, last) {
  const byId = new Map(games.map(g => [g.id, g]))
  const posts = []
  for (const event of read('events')) {
    if (event.id >= 100000 || event.type !== 'イベント終了') continue
    const date = (event.end || event.start).slice(0, 10)
    if (date < start || date > last) continue
    const entry = byId.get(event.game)
    if (entry && excludedTitle(entry)) continue
    const game = entry?.title || ''
    const name = event.name.replace(/終了(（メンテナンスまで）)?$/, '')
      .replace(/^(?:大型|前哨戦)?イベント『(.+)』$/, '$1')
    const subject = name.includes(game) ? name : game + '「' + name + '」'
    const deadline = event.name.includes('メンテナンスまで') ? 'メンテナンス開始' : ''
    const post = '【終了間近】' + subject + 'は' + longDate(date) + deadline + 'まで。\n取り忘れにご注意ください。'
    if (weight(post) > 280) throw Error('イベントID ' + event.id + ' の投稿文が加重文字数280を超えます')
    posts.push(post)
  }
  return posts.join(separator + '\n') || '対象なし'
}

function main([mode, date = new Date().toLocaleDateString('sv-SE', {timeZone: 'Asia/Tokyo'}), ...extra]) {
  const offsets = new Map([['today', 0], ['week', 6], ['event', 2]])
  if (!offsets.has(mode) || extra.length) throw Error('使い方: node scripts/post-x.mjs today|week|event [YYYY-MM-DD]')
  const day = new Date(date + 'T00:00:00Z')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(day) || !day.toISOString().startsWith(date)) {
    throw Error('日付は実在する YYYY-MM-DD を指定してください')
  }
  day.setUTCDate(day.getUTCDate() + offsets.get(mode))
  const last = day.toISOString().slice(0, 10)
  const games = read('games')
  return mode === 'event' ? reminders(games, date, last) : releases(games, date, last, mode === 'week')
}

try {
  console.log(main(process.argv.slice(2)))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
