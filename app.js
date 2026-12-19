const main = document.querySelector('main')
const tabs = ['ホーム','スケジュール','カレンダー','最新情報','フォロー中']
const types = ['発売','予約開始','体験版','アップデート','イベント終了']
const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date())
const days = date => (Date.parse(date.slice(0,10))-Date.parse(today))/86400000
const stamp = s => s.slice(0,16).replace('T',' ')
const dateLabel = g => g.release ? g.release.replace('-','年').replace('-','月')+
  ({確定:'日',年月:'月',年内:'年内'})[g.precision] : '発売日未定'
const money = g => g.price===null?'価格未定':g.price.toLocaleString('ja-JP')+'円'
const list = (items,fn) => items.map(fn).join('') || '<p>該当する情報はありません</p>'
const section = (title,body) => '<section><h2>'+title+'</h2>'+body+'</section>'
const storageKeys = {follow:'gp-follow-v2',read:'gp-read'}
const follows = new Set(JSON.parse(localStorage.getItem(storageKeys.follow) || '[]'))
const reads = new Set(JSON.parse(localStorage.getItem(storageKeys.read) || '[]'))
let games,events,news,q,page
const game = id => games.find(g=>g.id===id)
const link = id => `<a href="?game=${id}">${escapeHTML(game(id).title)}</a>`
const button = id => `<button data-follow="${id}" aria-pressed="${follows.has(id)}">${follows.has(id)?'★ フォロー中':'☆ フォロー'}</button>`
const unread = id => news.filter(n=>n.game===id&&!reads.has(n.id)).length
const next = id => events.find(e=>e.game===id&&days(e.date)>=0)
const badge = t => `<span class="tag c${types.indexOf(t)}">${t}</span>`
function eventRow(e){
  const d=days(e.date)
  const end=e.type==='イベント終了'&&d>=0
  return `<article><div><small>${stamp(e.date).slice(5)}　</small>${badge(e.type)}
    <h3>${escapeHTML(e.name)}</h3>${link(e.game)} · <a href="${escapeHTML(e.official)}">公式 ↗</a></div>
    ${end?`<b class="urgent">${d?'あと'+d+'日':'本日終了'}</b>`:''}</article>`
}
function card(g){
  const d=g.precision==='確定'?days(g.release):-1
  const upcoming=next(g.id)
  const image=typeof g.cover==='string' && g.cover.startsWith('https://images.igdb.com/')
    ? `<img src="${escapeHTML(g.cover)}" loading="lazy" alt="${escapeHTML(g.title)}" onerror="this.remove()">` : ''
  return `<article class="game-card">
    <div class="cover"><span aria-hidden="true">${escapeHTML([...g.title.trim()][0] || '?')}</span>${image}</div>
    <div><small>${dateLabel(g)}　${d>=0?d?'あと'+d+'日':'本日発売':''}</small>
    <h3>${link(g.id)}</h3>${escapeHTML(g.platforms.join(' / '))} · ${money(g)}
    ${page===4?`<p>未読 ${unread(g.id)}件 · ${upcoming?stamp(upcoming.date).slice(0,10)+' '+upcoming.type:'予定なし'}</p>`:''}</div>${button(g.id)}</article>`
}
const escapeHTML = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function story(n){
  return `<article><div>${badge(n.type)} ${game(n.game)?link(n.game):''}
    <h3>${escapeHTML(n.headline)}</h3><p>${escapeHTML(n.summary)}</p>
    <small>${stamp(n.published)} · <a href="${escapeHTML(n.url)}">${n.source} ↗</a></small></div>
    <button data-read="${n.id}" aria-pressed="${reads.has(n.id)}">${reads.has(n.id)?'既読':'既読にする'}</button></article>`
}
function home(){
  const sunday = (7-new Date(today).getUTCDay())%7
  const week=events.filter(e=>days(e.date)>=0&&days(e.date)<=sunday)
  const feed=news.filter(n=>(n.game!==null&&follows.has(n.game))&&!reads.has(n.id))
  return `<div class="banner"><small>MY GAME LOG　 /　 ${today.replaceAll('-','.')}</small>
    <h1>ゲームダッシュボード</h1>フォロー中 ${follows.size} 件　 ·　 未読ニュース ${feed.length} 件</div>
    <div class="columns"><div>${section('今日の予定',list(week.filter(e=>!days(e.date)),eventRow))}
    ${section('今週の予定（明日以降）',list(week.filter(e=>days(e.date)),eventRow))}</div>
    <div>${section('直近の発売',list(games.filter(g=>g.precision==='確定'&&days(g.release)>=0).sort(byRelease).slice(0,4),card))}
    ${section('フォロー中の未読ニュース',feed.length?list(feed,story):'<p>未読ニュースはありません</p>')}</div></div>`
}
const check=(k,label)=>`<label><input type="checkbox" name="${k}" ${q.has(k)?'checked':''}>${label}</label>`
const only=()=>check('only','フォロー中のみ')
const select=(k,label,values)=>`<select aria-label="${label}" name="${k}"><option value="">${label}</option>${[...new Set(values)].map(v=>`<option ${v===q.get(k)?'selected':''}>${escapeHTML(v)}</option>`).join('')}</select>`
const match=(k,v)=>!q.get(k)||q.get(k)===v
const byRelease=(a,b)=>(a.release||'z').localeCompare(b.release||'z')
const bucket=g=>g.price===null?'価格未定':g.price<3000?'3,000円未満':'3,000円以上'
function schedule(){
  const groups={}
  const sort=q.get('sort')
  const items=games.filter(g=>
    (!q.has('only')||follows.has(g.id))&&match('genre',g.genre)&&match('maker',g.maker)&&
    (!q.get('platform')||g.platforms.includes(q.get('platform')))&&match('price',bucket(g))&&(match('period',g.precision)||q.get('period')===g.release?.slice(0,7))&&
    [g.title,g.genre,g.maker,...g.platforms].join(' ').toLowerCase().includes((q.get('keyword')||'').trim().toLowerCase()))
  items.sort(sort==='価格順'?(a,b)=>(a.price??Infinity)-(b.price??Infinity):
    sort==='新着順'?(a,b)=>b.addedAt.localeCompare(a.addedAt):byRelease)
  for(const g of items){
    const key=g.precision==='確定'&&days(g.release)<0?'発売済み・運営中':
      g.precision==='確定'?dateLabel(g).replace(/月.*/,'月'):dateLabel(g)
    ;(groups[key]??=[]).push(g)
  }
  const lastGroups=['発売日未定','発売済み・運営中']
  const keys=Object.keys(groups).sort((a,b)=>lastGroups.indexOf(a)-lastGroups.indexOf(b))
  return `<form><input type="search" name="keyword" placeholder="タイトル・メーカーを検索">
    ${select('genre','ジャンル',games.map(g=>g.genre))}
    ${select('platform','機種',games.flatMap(g=>g.platforms))}
    ${select('maker','メーカー',games.map(g=>g.maker))}
    ${select('price','価格帯',games.map(bucket))}
    ${select('period','発売時期',[...games.filter(g=>g.release).map(g=>g.release.slice(0,7)).sort(),'確定','年月','年内','未定'])}
    ${select('sort','発売日順',['新着順','価格順'])}${only()}
    <button>検索</button><a href="?tab=1">リセット</a></form>
    ${items.length}件 · 月別に表示 ${list(keys,k=>section(k,list(groups[k],card)))}`
}
function calendar(){
  const offset=Number(q.get('month'))||0
  const start=new Date(today)
  start.setUTCDate(1)
  start.setUTCMonth(start.getUTCMonth()+offset)
  const month=start.toISOString().slice(0,7)
  const entries=events.filter(e=>e.date.startsWith(month))
  let grid=[...'日月火水木金土'].map(d=>'<center>'+d+'</center>').join('')+'<div></div>'.repeat(start.getUTCDay())
  while(start.toISOString().startsWith(month)){
    const day=start.toISOString().slice(0,10)
    const matches=entries.filter(e=>e.date.startsWith(day))
    grid+=`<div class="${day===today?'today':''}">${start.getUTCDate()}${matches.map(e=>`<a href="#ev${e.id}">${badge(e.type)}<small>${escapeHTML(e.name)}</small></a>`).join('')}</div>`
    start.setUTCDate(start.getUTCDate()+1)
  }
  return `<article><a href="?tab=2&month=${offset-1}">← 前月</a><b>${month}</b><a href="?tab=2&month=${offset+1}">次月 →</a></article>
    ${types.map(badge).join(' ')}<section class="grid">${grid}</section>
    ${section('月間予定',list(entries,e=>`<div id="ev${e.id}">${eventRow(e)}</div>`))}`
}
function latest(){
  return `<form>${select('type','すべての種類',news.map(n=>n.type))}${only()}${check('unread','未読のみ')}</form>
    <section>${list(news.filter(n=>match('type',n.type)&&(!q.has('only')||(n.game!==null&&follows.has(n.game)))&&(!q.has('unread')||!reads.has(n.id))),story)}</section>`
}
function detail(g){
  const shops=Object.entries(g.shops).filter(([,url])=>url).map(([k,url])=>
    `<a href="${url}" rel="sponsored noopener noreferrer" target="_blank">${{amazon:'Amazon',rakuten:'楽天',yahoo:'Yahoo!ショッピング'}[k]} ↗</a>`).join('　')
  return `<h1>${escapeHTML(g.title)}</h1><section>${card(g)}<p>${escapeHTML(g.genre)} · ${escapeHTML(g.maker)} · オンライン${g.online===null?'不明':g.online?'対応':'非対応'}</p>
    <a href="${escapeHTML(g.official)}">公式サイト ↗</a>　<a href="games/${g.id}.html">発売日・対応機種</a>　最終確認 ${stamp(g.checkedAt)}</section>
    ${section('購入リンク（PR）',shops||'購入リンクは準備中')}
    ${section('予定',list(events.filter(e=>e.game===g.id),eventRow))}
    ${section('最新情報',list(news.filter(n=>n.game===g.id),story))}`
}
function following(){
  return section('近い予定順',list(games.filter(g=>follows.has(g.id)).sort((a,b)=>
    (next(a.id)?.date||'z').localeCompare(next(b.id)?.date||'z')),card))
}
function render(){
  q=new URLSearchParams(location.search)
  page=Number(q.get('tab'))||0
  const g=game(Number(q.get('game')))
  document.querySelector('nav').innerHTML=tabs.map((t,i)=>`<a class="${!g&&page===i?'active':''}" href="?tab=${i}">${t}</a>`).join('')
  main.innerHTML=g?detail(g):(page?`<h1>${tabs[page]}</h1>`:'')+([home,schedule,calendar,latest,following][page]||home)()
  const search=main.querySelector('[name=keyword]')
  if(search)search.value=q.get('keyword')||''
}
function filter(form){
  const params=new URLSearchParams({tab:page})
  for(const [k,v] of new FormData(form))if(v)params.set(k,v)
  history.replaceState(null,'','?'+params)
  render()
}
main.onchange=e=>{if(e.target.name!=='keyword')filter(e.target.form)}
main.onsubmit=e=>{e.preventDefault();filter(e.target)}
main.onclick=e=>{
  for(const [key,set] of [['follow',follows],['read',reads]]){
    const value=e.target.dataset[key]
    const id=key==='read'&&value?.startsWith('rss-')?value:Number(value)
    if(!id)continue
    if(set.has(id))set.delete(id)
    else set.add(id)
    localStorage.setItem(storageKeys[key],JSON.stringify([...set]))
    render()
  }
}
Promise.all(['games','events','news'].map(name=>fetch('data/'+name+'.json').then(r=>r.json())))
.then(data=>{
  ;[games,events,news]=data
  for(const e of events)e.date=e.type==='イベント終了'?e.end:e.start
  events.sort((a,b)=>a.date.localeCompare(b.date))
  news.sort((a,b)=>b.published.localeCompare(a.published))
  render()
}).catch(error=>{
  main.textContent='読み込めませんでした。README の手順で HTTP サーバーを起動してください。'
  console.error(error)
})
document.querySelector('#clock').textContent='今日 '+today.replaceAll('-','/')
