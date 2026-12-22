import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, Reorder, useAnimation } from 'framer-motion'
import { Sun, Target, Heart, Wallet, Users, BookOpen, Feather, Settings } from 'lucide-react'
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer } from 'recharts'

const LS = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const put = (k, v) => localStorage.setItem(k, JSON.stringify(v))
const hash = async (pw, salt) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pw)))].map(b => b.toString(16).padStart(2, '0')).join('')
const day = (d = new Date()) => d.toLocaleDateString('en-CA')
const ICONS = { Today: Sun, Plans: Target, Health: Heart, Money: Wallet, Family: Users, Library: BookOpen, Journal: Feather, Settings }

const META = { Today: ['🌤️', 'Tap to log your day', '#fbe8a6'], Plans: ['🏔️', 'Climb your goals', '#d9e8fb'], Health: ['🍃', 'Feel your best', '#cdeedd'], Money: ['🐷', 'Fill your jars', '#fbe0d6'], Family: ['🎂', 'Love your people', '#f7d9ec'], Library: ['📚', 'Reading now', '#e4dcf8'], Journal: ['🌸', 'Grow a little every day', '#fff1c9'], Settings: ['⚙️', 'Make it yours', '#e6e6e6'] }
const KE = { task: '✅', goal: '🎯', event: '✈️', habit: '🌱', sleep: '🌙', activity: '👟', mood: '😊', money: '💸', jar: '🫙', person: '🎈', supp: '💊', book: '📖', resource: '🔖', entry: '📝' }
function Ring({ value, text }) {
  const r = 46, c = 2 * Math.PI * r
  return <div className="ring"><svg viewBox="0 0 110 110"><circle cx="55" cy="55" r={r} className="track" /><motion.circle cx="55" cy="55" r={r} className="arc" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value) }} transition={{ duration: 1, ease: 'easeOut' }} /></svg><b>{text ?? Math.round(value * 100) + '%'}</b></div>
}
// fields: name, or name:type, or name:option|option
const LISTS = {
  Today: [['task', 'Tasks and timeline', 'title date:date time:time priority:Normal|High']],
  Plans: [['goal', 'Goals', 'title term:Short|Long progress:number'], ['event', 'Trips and events', 'title date:date'], ['habit', 'Habits', 'title']],
  Health: [['activity', 'Exercise log', 'date:date type:Walk|Run|Yoga|Gym|Other minutes:number'], ['supp', 'Supplements and medicine', 'title time:time']],
  Money: [['money', 'Transactions', 'title amount:number type:Expense|Income category:Food|Travel|Bills|Shopping|Other date:date'], ['jar', 'Create or edit jars', 'title goal:number saved:number target:date']],
  Family: [['person', 'Birthdays and anniversaries', 'title date:date occasion:Birthday|Anniversary']],
  Library: [['book', 'Bookshelf', 'title page:number pages:number'], ['resource', 'Saved resources', 'title link:url']],
  Journal: [['entry', 'Journal', 'date:date title mood:😊|🙂|😐|😔|😤 reflection gratitude']]
}
const sleepHours = d => { const m = t => +t.slice(0, 2) * 60 + +t.slice(3); return d.bedtime && d.wake ? (((m(d.wake) - m(d.bedtime) + 1440) % 1440) / 60).toFixed(1) + ' h' : '' }
const daysUntil = s => { const now = new Date(day()), d = new Date(s); d.setUTCFullYear(now.getUTCFullYear()); if (d < now) d.setUTCFullYear(now.getUTCFullYear() + 1); return Math.round((d - now) / 864e5) }

function List({ kind, title, spec, rows, save, remove, celebrate }) {
  const fields = spec.split(' ').map(f => f.split(':'))
  const blank = () => Object.fromEntries(fields.map(([n, t = 'text']) => [n, t.includes('|') ? t.split('|')[0] : t === 'date' && n === 'date' ? day() : '']))
  const [form, setForm] = useState(blank), [id, setId] = useState(null)
  const submit = async e => { e.preventDefault(); if (await save(kind, form, id)) { setForm(blank()); setId(null) } }
  const mine = rows.filter(r => r.kind === kind)
  if (kind === 'task') mine.sort((a, b) => (a.data.date + a.data.time).localeCompare(b.data.date + b.data.time))
  if (kind === 'person') mine.sort((a, b) => daysUntil(a.data.date) - daysUntil(b.data.date))
  return <motion.section className="card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}><h2>{KE[kind]} {title}</h2>
    <form onSubmit={submit}>{fields.map(([n, t = 'text']) => <label key={n}>{n}
      {t.includes('|')
        ? <select value={form[n]} onChange={e => setForm({ ...form, [n]: e.target.value })}>{t.split('|').map(o => <option key={o}>{o}</option>)}</select>
        : <input type={t} min={t === 'number' ? 0 : undefined} required={n === 'title' || n === 'date' || n === 'amount' || n === 'goal'} value={form[n] ?? ''} onChange={e => setForm({ ...form, [n]: e.target.value })} />}
    </label>)}<button>{id ? 'Save changes' : 'Add'}</button></form>
    {!mine.length && <p className="muted">Nothing here yet. Add your first one above.</p>}
    {mine.map(r => { const d = r.data; return <motion.div layout initial={{ opacity: 0, scale: .95 }} animate={{ opacity: 1, scale: 1 }} className="row" key={r.id}>
      {(kind === 'task' || kind === 'habit' || kind === 'supp') && <input type="checkbox" aria-label="Done" checked={kind !== 'task' ? d.doneOn === day() : !!d.done}
        onChange={e => { if (e.target.checked) celebrate?.(); save(kind, kind !== 'task' ? { ...d, doneOn: e.target.checked ? day() : '' } : { ...d, done: e.target.checked }, r.id) }} />}
      <div className="grow"><b>{d.title || d.mood || d.date}</b>
        <small>{fields.filter(([n]) => n !== 'title' && d[n]).map(([n]) => `${n}: ${d[n]}`).join(', ')} {kind === 'sleep' && sleepHours(d)} {kind === 'person' && `(in ${daysUntil(d.date)} days)`}</small>
        {(kind === 'goal' || kind === 'book') && <progress value={kind === 'goal' ? +d.progress : +d.page} max={kind === 'goal' ? 100 : +d.pages || 1} />}
        
      </div>
      <button className="ghost" onClick={() => { setForm({ ...blank(), ...d }); setId(r.id) }}>Edit</button>
      <button className="ghost" onClick={() => remove(r.id)}>Delete</button>
    </motion.div> })}
  </motion.section>
}

function Jar({ d, add: addTo }) {
  const [v, setV] = useState(''), [coins, setCoins] = useState([]), c = useAnimation()
  const pct = Math.min(100, Math.round((+d.saved / +d.goal) * 100) || 0)
  const add = x => {
    if (!x) return
    addTo(x); c.start({ rotate: [0, -6, 6, -3, 0], transition: { duration: .5 } })
    if (x > 0) { const k = Date.now(); setCoins(a => [...a, k]); setTimeout(() => setCoins(a => a.filter(i => i !== k)), 900) }
  }
  return <div><motion.div animate={c} className="jar"><motion.div animate={{ height: pct + '%' }} transition={{ type: 'spring', stiffness: 50 }} />{coins.map(k => <motion.em key={k} className="coin" initial={{ y: -40, opacity: 1 }} animate={{ y: 90, opacity: [1, 1, 0] }} transition={{ duration: .8 }}>🪙</motion.em>)}<span>{pct >= 100 ? '🎉' : pct + '%'}</span></motion.div>
    <p>₹{+d.saved || 0} saved, ₹{Math.max(0, d.goal - d.saved)} to go</p>
    <div className="chips">{[25, 100, 400].map(n => <button key={n} onClick={() => add(n)}>+₹{n}</button>)}
      <input type="number" min="1" placeholder="Amount" value={v} onChange={e => setV(e.target.value)} />
      <button onClick={() => { add(Math.abs(+v)); setV('') }}>Add</button>
      <button onClick={() => { add(-Math.abs(+v)); setV('') }}>Withdraw</button></div></div>
}

function Water({ rows, save }) {
  const row = rows.find(r => r.kind === 'water' && r.data.date === day())
  const n = row?.data.glasses || 0, goal = 8
  const [drops, setDrops] = useState([]), c = useAnimation()
  const set = g => {
    save('water', { date: day(), glasses: Math.max(0, g) }, row?.id)
    if (g > n) { const k = Date.now() * 3; setDrops(a => [...a, k, k + 1, k + 2]); setTimeout(() => setDrops(a => a.filter(i => i < k)), 1000); c.start({ scale: [1, 1.1, .95, 1], transition: { duration: .5 } }) }
  }
  return <section className="card"><h2>💧 Water</h2><motion.div animate={c} className="jar bottle"><motion.div animate={{ height: Math.min(100, n / goal * 100) + '%' }} transition={{ type: 'spring', stiffness: 50 }} /><span>{n >= goal ? '😄' : n ? '🙂' : '😴'} {n}/{goal}</span>{n > 0 && <em className="fish">🐟</em>}{drops.map(k => <motion.em key={k} className="coin" initial={{ y: -40, x: (k % 3 - 1) * 14, opacity: 1 }} animate={{ y: 130, opacity: [1, 1, 0] }} transition={{ duration: .8 }}>💧</motion.em>)}</motion.div>
    <p>{Math.max(0, goal - n)} glasses to go</p><div className="chips"><button onClick={() => set(n + 1)}>Add glass</button><button onClick={() => set(n + 2)}>Add bottle</button><button onClick={() => set(n - 1)}>Remove glass</button></div><WeekBars rows={rows} kind="water" field="glasses" color="#5aaef0" unit="glasses" /></section>
}

function Money({ rows }) {
  const tx = rows.filter(r => r.kind === 'money').map(r => r.data)
  const sum = a => a.reduce((s, d) => s + +d.amount, 0)
  const out = tx.filter(d => d.type === 'Expense'), week = day(new Date(Date.now() - 6 * 864e5))
  const month = out.filter(d => d.date?.startsWith(day().slice(0, 7)))
  const chart = ['Food', 'Travel', 'Bills', 'Shopping', 'Other'].map(c => ({ c, amount: sum(month.filter(d => d.category === c)) }))
  return <section className="card"><h2>🐷 This month ₹{sum(month)}</h2>
    <p>Last 7 days ₹{sum(out.filter(d => d.date >= week && d.date <= day()))}. All-time income ₹{sum(tx.filter(d => d.type === 'Income'))}, expenses ₹{sum(out)}, balance ₹{sum(tx.filter(d => d.type === 'Income')) - sum(out)}.</p>
    <ResponsiveContainer width="100%" height={180}><BarChart data={chart}><XAxis dataKey="c" fontSize={11} /><Tooltip /><Bar dataKey="amount" fill="#4fae8f" radius={8} /></BarChart></ResponsiveContainer></section>
}

function Focus({ rows, save }) {
  const [left, setLeft] = useState(1500), [end, setEnd] = useState(null)
  useEffect(() => {
    if (!end) return
    const t = setInterval(() => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000)); setLeft(s)
      if (!s) { clearInterval(t); setEnd(null); setLeft(1500); save('focus', { date: day(), minutes: 25 }) }
    }, 500)
    return () => clearInterval(t)
  }, [end])
  const all = rows.filter(r => r.kind === 'focus'), week = all.filter(r => r.data.date >= day(new Date(Date.now() - 6 * 864e5)))
  return <section className="card"><h2>🌻 Focus garden</h2><p className="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</p>
    <button onClick={() => setEnd(end ? null : Date.now() + left * 1000)}>{end ? 'Pause' : left < 1500 ? 'Resume' : 'Start focus'}</button>
    <div className="garden">{!all.length && <small>Finish a 25 minute session to plant your first flower 🌱</small>}{all.map((r, i) => <motion.span key={r.id} className="sway" initial={{ scale: 0 }} animate={{ scale: 1 }}>{['🌷', '🌸', '🌼', '🌻'][i % 4]}</motion.span>)}</div>
    <p>{week.length * 25} focus minutes in the last 7 days</p></section>
}

function Confetti({ n }) {
  const bits = useMemo(() => Array.from({ length: 16 }, () => [(Math.random() - .5) * 320, -120 - Math.random() * 260, Math.random() * 360]), [n])
  if (!n) return null
  return <div className="confetti" key={n}>{bits.map((b, i) => <motion.span key={i} initial={{ x: 0, y: 0, opacity: 1, scale: .5 }} animate={{ x: b[0], y: b[1], opacity: 0, scale: 1.3, rotate: b[2] }} transition={{ duration: 1.3 }}>{['🎉', '⭐', '💖', '✨', '🌸'][i % 5]}</motion.span>)}</div>
}
function Scene({ done, total }) {
  const all = total > 0 && done === total
  const msg = !total ? "Add a task and I'll cheer you on!" : all ? 'All done! You are amazing! 🎉' : `${total - done} to go, you can do it!`
  return <section className="card scene"><div className="sun">☀️</div><div className="cloud c1">☁️</div><div className="cloud c2">☁️</div><div className="bubble">{msg}</div>
    <motion.svg viewBox="0 0 80 80" className="buddy" animate={{ y: [0, -12, 0], rotate: all ? [-6, 6, -6] : 0 }} transition={{ repeat: Infinity, duration: all ? .6 : 1.3 }}>
      <ellipse cx="40" cy="48" rx="28" ry="26" fill="#ffe27a" /><circle cx="30" cy="42" r="4" className="eye" /><circle cx="50" cy="42" r="4" className="eye" />
      <path d={all ? 'M28 53q12 16 24 0z' : 'M30 54q10 8 20 0'} fill={all ? '#ff8aa8' : 'none'} stroke="#1f2a52" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /><circle cx="21" cy="52" r="4" fill="#ff9ed0" opacity=".6" /><circle cx="59" cy="52" r="4" fill="#ff9ed0" opacity=".6" /></motion.svg><div className="grass" /></section>
}
function Timeline({ rows, save }) {
  const ts = rows.filter(r => r.kind === 'task' && r.data.date === day()).sort((a, b) => (a.data.pos ?? 999) - (b.data.pos ?? 999) || (a.data.time || '').localeCompare(b.data.time || ''))
  const [ids, setIds] = useState([]), ref = useRef([]), sig = ts.map(t => t.id + t.data.pos).join()
  useEffect(() => { ref.current = ts.map(t => t.id); setIds(ref.current) }, [sig])
  const persist = () => ref.current.forEach((id, i) => { const t = ts.find(x => x.id === id); if (t && t.data.pos !== i) save('task', { ...t.data, pos: i }, id) })
  if (!ts.length) return null
  return <section className="card"><h2>🧩 Timeline (drag to reorder)</h2><Reorder.Group axis="y" values={ids} onReorder={v => { ref.current = v; setIds(v) }} className="tl">
    {ids.map(id => { const t = ts.find(x => x.id === id); return t && <Reorder.Item key={id} value={id} onDragEnd={persist} whileDrag={{ scale: 1.05, rotate: 2 }} className={'blk' + (t.data.done ? ' done' : '')}><span>⠿</span><b>{t.data.time || '--:--'}</b> {t.data.title}</Reorder.Item> })}</Reorder.Group></section>
}
function Postcards({ rows }) {
  const ev = rows.filter(r => r.kind === 'event').map(r => r.data).sort((a, b) => a.date.localeCompare(b.date))
  if (!ev.length) return null
  const diff = d => Math.round((new Date(d) - new Date(day())) / 864e5)
  return <section className="card"><h2>🏝️ Trips and postcards</h2><div className="scroll"><div className="posts">{ev.map((e, i) => <motion.div key={i} className="post" style={{ background: ['#ffe1b8', '#c9f0dc', '#d9e8fb', '#f3d9ff'][i % 4] }} whileHover={{ rotate: 2, scale: 1.04 }}><span className="plane">✈️</span><div className="stamp">📮</div><b>{e.title}</b><small>{e.date}</small><strong>{diff(e.date) < 0 ? 'Done ✔️' : diff(e.date) === 0 ? 'Today!' : 'in ' + diff(e.date) + ' days'}</strong></motion.div>)}</div></div></section>
}
function Shelf({ rows }) {
  const bs = rows.filter(r => r.kind === 'book')
  if (!bs.length) return null
  const col = ['#ffb3b3', '#b3d9ff', '#b8f0cf', '#e0c8ff', '#ffe3a3']
  return <section className="card"><h2>🗄️ Bookshelf</h2><div className="shelf">{bs.map((r, i) => <motion.div key={r.id} className="spine" style={{ background: col[i % 5], height: 90 + Math.min(60, (+r.data.pages || 100) / 10) }} whileHover={{ y: -12, rotate: -4 }} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * .08 }}><span>{r.data.title}</span><i style={{ height: Math.round(+r.data.page / (+r.data.pages || 1) * 100) + '%' }} /></motion.div>)}</div></section>
}
const MOODS = ['😊', '🙂', '😐', '😔', '😤']
function JarsView({ rows, save }) {
  const jars = rows.filter(r => r.kind === 'jar')
  const [sel, setSel] = useState(null), [v, setV] = useState(''), [coins, setCoins] = useState([]), c = useAnimation()
  const r = jars.find(j => j.id === sel) || jars[0]
  if (!r) return <section className="card"><h2>🫙 My savings jars</h2><p className="muted">Create your first jar below, then watch it fill.</p></section>
  const d = r.data, pct = Math.min(100, Math.round((+d.saved / +d.goal) * 100) || 0)
  const add = x => {
    if (!x) return
    save('jar', { ...d, saved: Math.max(0, +d.saved + x) }, r.id)
    if (x > 0) { const ks = [0, 1, 2].map(i => Date.now() * 3 + i); setCoins(a => [...a, ...ks]); setTimeout(() => setCoins(a => a.filter(i => !ks.includes(i))), 1800) }
    c.start({ rotate: [0, -5, 5, -2, 0], transition: { duration: .5, delay: x > 0 ? .8 : 0 } })
  }
  return <section className="card"><h2>🫙 My savings jars</h2>
    <div className="chips">{jars.map(j => <button key={j.id} className={j.id === r.id ? 'tab on' : 'tab'} onClick={() => setSel(j.id)}>{j.data.title}</button>)}</div>
    <div className="jarwrap">{coins.map((k, i) => <motion.em key={k} className="coin2" initial={{ y: -70, opacity: 0 }} animate={{ y: [-70, 30, 120], opacity: [0, 1, 1, 0], rotate: 360 }} transition={{ duration: 1, delay: (i % 3) * .2 }}>🪙</motion.em>)}
      <div className="lid" /><motion.div animate={c} className="jar big"><motion.div animate={{ height: pct + '%' }} transition={{ type: 'spring', stiffness: 50 }} /><span>{pct >= 100 ? '🎉' : pct + '%'}</span></motion.div></div>
    <p className="center"><b>{d.title}: ₹{+d.saved || 0} of ₹{+d.goal}, ₹{Math.max(0, d.goal - d.saved)} to go{d.target ? `, by ${d.target}` : ''}</b></p>
    <div className="chips center">{[25, 100, 400].map(n => <button key={n} onClick={() => add(n)}>+₹{n}</button>)}</div>
    <div className="chips center" style={{ marginTop: 8 }}><input type="number" min="1" placeholder="Amount" value={v} onChange={e => setV(e.target.value)} /><button onClick={() => { add(Math.abs(+v)); setV('') }}>Add</button><button onClick={() => { add(-Math.abs(+v)); setV('') }}>Withdraw</button></div></section>
}
function WeekBars({ rows, kind, field, scale = 1, color, unit }) {
  const data = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5), r = rows.find(x => x.kind === kind && x.data.date === day(d)); return { d: d.toLocaleDateString('en-IN', { weekday: 'short' }), v: +((+r?.data[field] || 0) * scale).toFixed(1) } })
  const avg = data.reduce((t, x) => t + x.v, 0) / 7
  return <div className="wb"><small>{avg ? `Last 7 days: ${avg.toFixed(1)} ${unit} per day on average` : 'Your last 7 days will show here'}</small><ResponsiveContainer width="100%" height={110}><BarChart data={data}><XAxis dataKey="d" fontSize={11} tickLine={false} axisLine={false} /><Tooltip /><Bar dataKey="v" name={unit} fill={color} radius={6} /></BarChart></ResponsiveContainer></div>
}
function MoodYear({ rows, save }) {
  const [pick, setPick] = useState(null)
  const y = new Date().getFullYear(), m = {}, ids = {}
  rows.forEach(r => { if (r.kind === 'entry' && r.data.mood) m[r.data.date] = r.data.mood })
  rows.forEach(r => { if (r.kind === 'mood') { m[r.data.date] = r.data.mood; ids[r.data.date] = r.id } })
  const setM = (k, e) => save('mood', { date: k, mood: e }, ids[k])
  const Row = ({ k, after }) => <div className="chips center">{MOODS.map(e => <motion.button key={e} className="moodb" whileTap={{ scale: 1.35, rotate: 12 }} style={{ fontSize: 28, outline: m[k] === e ? '3px solid #4fae8f' : 'none' }} onClick={() => { setM(k, e); after?.() }}>{e}</motion.button>)}</div>
  return <section className="card"><h2>😊 How do you feel today?</h2><Row k={day()} />
    <h2 style={{ marginTop: 18 }}>🗓️ {y} mood calendar</h2><small>Tap any day to set its mood.</small>
    <div className="scroll"><div>{Array.from({ length: 12 }, (_, mo) => <div className="myrow" key={mo}><b>{new Date(y, mo, 1).toLocaleDateString('en-IN', { month: 'short' })}</b>{Array.from({ length: 31 }, (_, di) => { const dt = new Date(y, mo, di + 1); if (dt.getMonth() !== mo) return <i key={di} className="empty" />; const k = day(dt); return <motion.button key={di} className={'px' + (k === day() ? ' now' : '')} whileTap={{ scale: 1.5 }} onClick={() => setPick(k)} title={k}>{m[k] || <small>{di + 1}</small>}</motion.button> })}</div>)}</div></div>
    {pick && <div><small>Mood for {pick}:</small><Row k={pick} after={() => setPick(null)} /></div>}
    <p className="center">{MOODS.map(e => `${e} ${Object.values(m).filter(x => x === e).length}`).join('   ')}</p></section>
}
function TodayJournal({ rows, save }) {
  const r = rows.find(x => x.kind === 'entry' && x.data.date === day())
  const [f, setF] = useState({ mood: '', gratitude: '', reflection: '' }), [ok, setOk] = useState(false)
  useEffect(() => { if (r) setF({ mood: r.data.mood || '', gratitude: r.data.gratitude || '', reflection: r.data.reflection || '' }) }, [r?.id])
  let streak = 0
  for (let i = 0; i < 365; i++) { if (rows.some(x => x.kind === 'entry' && x.data.date === day(new Date(Date.now() - i * 864e5)))) streak++; else if (i > 0) break }
  return <section className="card"><h2>📔 Today's journal</h2><p><span className="tag">🔥 {streak}-day streak</span></p>
    <div className="chips">{MOODS.map(e => <motion.button type="button" key={e} className="moodb" whileTap={{ scale: 1.3 }} style={{ fontSize: 26, outline: f.mood === e ? '3px solid #4fae8f' : 'none' }} onClick={() => setF({ ...f, mood: e })}>{e}</motion.button>)}</div>
    <label>Gratitude<textarea value={f.gratitude} onChange={ev => setF({ ...f, gratitude: ev.target.value })} placeholder="3 things I am grateful for…" /></label>
    <label>Reflection<textarea value={f.reflection} onChange={ev => setF({ ...f, reflection: ev.target.value })} placeholder="How was my day?" /></label>
    <div className="chips" style={{ marginTop: 10 }}><button onClick={async () => { await save('entry', { ...(r?.data || {}), date: day(), title: 'Daily journal', ...f }, r?.id); setOk(true); setTimeout(() => setOk(false), 1800) }}>Save today's page</button>{ok && <motion.b initial={{ scale: 0 }} animate={{ scale: 1 }}>✅ Saved!</motion.b>}</div></section>
}
function SettingsPage({ user, name, setName, saveName, theme, setTheme, exportData, importData, logout, rows }) {
  const [saved, setSaved] = useState(false), dark = theme === 'dark', n = k => rows.filter(r => r.kind === k).length
  const stats = [['✅', rows.filter(r => r.kind === 'task' && r.data.done).length, 'tasks done'], ['🌷', n('focus'), 'flowers'], ['📔', n('entry'), 'journal pages'], ['🫙', n('jar'), 'jars']]
  const fade = i => ({ initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { delay: i * .08 } })
  return <>
    <motion.section className="card prof" {...fade(0)}><motion.div className="avatar" animate={{ rotate: [0, -8, 8, 0] }} transition={{ repeat: Infinity, duration: 4, repeatDelay: 2 }}>{(name || user)[0].toUpperCase()}</motion.div><div><h2 style={{ margin: 0 }}>{name || user.split('@')[0]}</h2><small>{user}</small></div></motion.section>
    <motion.section className="card" {...fade(1)}><div className="stats">{stats.map(([e, v, l]) => <motion.div key={l} whileHover={{ scale: 1.1 }}><span>{e}</span><b>{v}</b><small>{l}</small></motion.div>)}</div></motion.section>
    <motion.section className="card" {...fade(2)}><h2>✏️ Your name</h2><div className="chips"><input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" /><button onClick={() => { saveName(); setSaved(true); setTimeout(() => setSaved(false), 1500) }}>{saved ? 'Saved ✅' : 'Save'}</button></div></motion.section>
    <motion.section className="card" {...fade(3)}><h2>🎨 Look</h2><div className="row2"><span>{dark ? 'Dark mode' : 'Light mode'}</span><button type="button" className={'sw' + (dark ? ' on' : '')} onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label="Toggle dark mode"><motion.i layout transition={{ type: 'spring', stiffness: 500, damping: 30 }}>{dark ? '🌙' : '☀️'}</motion.i></button></div></motion.section>
    <motion.section className="card" {...fade(4)}><h2>💾 Your data</h2><small>Saved on this phone only. Back it up now and then.</small><div className="chips" style={{ marginTop: 10 }}><button onClick={exportData}>⬇️ Export backup</button><label className="btnlike">⬆️ Import backup<input type="file" accept=".json" hidden onChange={ev => ev.target.files[0] && importData(ev.target.files[0])} /></label></div></motion.section>
    <motion.section className="card" {...fade(5)}><button className="danger" onClick={logout}>Log out 👋</button></motion.section></>
}
function Cakes({ rows }) {
  const ps = rows.filter(r => r.kind === 'person').map(r => r.data).sort((a, b) => daysUntil(a.date) - daysUntil(b.date))
  if (!ps.length) return null
  return <section className="card"><h2>🎂 Cake countdown</h2><div className="cakes">{ps.map((p, i) => <motion.div key={i} className="cake" whileHover={{ scale: 1.1, rotate: -4 }} whileTap={{ scale: .9 }}>
    <svg viewBox="0 0 80 90">{[26, 40, 54].map(x => <g key={x}><rect x={x - 2} y="22" width="4" height="14" rx="2" fill="#6fb8f0" /><ellipse cx={x} cy="15" rx="3.5" ry="6" className="flame" style={{ animationDelay: x / 100 + 's' }} /></g>)}
      <rect x="10" y="36" width="60" height="18" rx="9" fill="#ff9ed0" /><path d="M10 45q10 10 20 0t20 0t20 0v9H10z" fill="#fff" opacity=".8" /><rect x="6" y="54" width="68" height="26" rx="10" fill="#ffd9a0" /><rect x="2" y="78" width="76" height="8" rx="4" fill="#c9a0e8" /></svg>
    <b>{p.title}</b><small>{p.occasion}</small><strong>{daysUntil(p.date) === 0 ? 'Today! 🎉' : daysUntil(p.date) + ' days'}</strong></motion.div>)}</div></section>
}
function Reading({ rows, save }) {
  const [flip, setFlip] = useState(0)
  const r = rows.find(x => x.kind === 'book' && +x.data.page < +x.data.pages)
  if (!r) return null
  const d = r.data, set = p => { setFlip(f => f + 1); save('book', { ...d, page: Math.min(+d.pages, p) }, r.id) }
  return <section className="card"><h2>📚 Reading now</h2><div className="reading"><motion.div className="cover" animate={{ rotate: [-3, 3, -3] }} transition={{ repeat: Infinity, duration: 4 }}>📖<span>{d.title}</span>{flip > 0 && <motion.b key={flip} className="page" initial={{ rotateY: 0, opacity: 1 }} animate={{ rotateY: -150, opacity: 0 }} transition={{ duration: .8 }} />}</motion.div>
    <div className="grow"><b>Page {d.page} of {d.pages}</b><progress value={+d.page} max={+d.pages} /><p>{Math.round(+d.page / +d.pages * 100)}%, {d.pages - d.page} pages left</p>
      <div className="chips"><button onClick={() => set(+d.page + 10)}>+10 pages</button><button onClick={() => set(+d.page + 25)}>+25 pages</button><button onClick={() => set(+d.pages)}>I finished it 🎉</button></div></div></div></section>
}
function Pixels({ rows }) {
  const C = { '😊': '#ffd966', '🙂': '#8fdcc0', '😐': '#b9d4f5', '😔': '#b6a6e8', '😤': '#ff9aa2' }
  const m = {}; rows.forEach(r => { if ((r.kind === 'mood' || r.kind === 'entry') && r.data.mood) m[r.data.date] = r.data.mood })
  const y = new Date().getFullYear(), first = new Date(y, 0, 1).getDay()
  const days = Array.from({ length: 366 }, (_, i) => new Date(y, 0, 1 + i)).filter(d => d.getFullYear() === y)
  return <section className="card"><h2>🎨 {y} in pixels</h2><div className="scroll"><div className="pix">{days.map((d, i) => { const k = day(d); return <motion.i key={k} title={k} style={{ background: C[m[k]] || '#8882', gridRowStart: i === 0 ? first + 1 : undefined }} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: i * .002 }} /> })}</div></div><small>{Object.keys(m).length} days logged. Add moods in Health or Journal to colour your year.</small></section>
}
function Mountain({ rows }) {
  const g = rows.filter(r => r.kind === 'goal'), p = g.length ? g.reduce((s, r) => s + Math.min(100, +r.data.progress || 0), 0) / g.length / 100 : 0
  return <section className="card"><h2>🏔️ Climb your goals</h2><div className="rel"><svg viewBox="0 0 300 150"><path d="M0 150L90 45L130 80L190 20L300 150z" fill="#b9d4f5" /><path d="M190 20L170 48L190 40L205 52z" fill="#fff" /><text x="186" y="14" fontSize="14">🚩</text></svg>
    <motion.div className="hiker" animate={{ left: 13 + p * 47 + '%', top: 78 - p * 62 + '%' }} transition={{ type: 'spring', stiffness: 40 }}>🧗</motion.div></div>
    <p>{g.length ? `${Math.round(p * 100)}% of the way up, across ${g.length} goal${g.length > 1 ? 's' : ''}` : 'Add a goal below and watch your climber move.'}</p></section>
}
function Week({ rows }) {
  const ds = Array.from({ length: 7 }, (_, i) => new Date(Date.now() + i * 864e5))
  return <section className="card"><h2>🗓️ My week</h2><div className="scroll"><div className="week">{ds.map(d => { const k = day(d), t = rows.filter(r => (r.kind === 'task' || r.kind === 'event') && r.data.date === k); return <div key={k} className="wd"><b>{d.toLocaleDateString('en-IN', { weekday: 'short' })}</b><small>{d.getDate()}</small>{t.map(r => <span key={r.id} className={r.data.done ? 'chip done' : 'chip'}>{r.data.title}</span>)}</div> })}</div></div></section>
}
function StepsHill({ rows, save }) {
  const r = rows.find(x => x.kind === 'steps' && x.data.date === day()), n = +r?.data.steps || 0, goal = 8000, p = Math.min(1, n / goal)
  const add = v => save('steps', { date: day(), steps: Math.max(0, n + v) }, r?.id)
  return <section className="card"><h2>👟 Steps today</h2><div className="rel"><svg viewBox="0 0 300 110"><path d="M0 95Q75 20 150 60T300 25V110H0z" fill="#cdeedd" /></svg><span className="goalflag">🏁</span><motion.div className="walker" animate={{ left: 6 + p * 80 + '%', top: 62 - p * 40 + '%' }} transition={{ type: 'spring', stiffness: 40 }}>🚶</motion.div></div>
    <p><b>{n}</b> of {goal} steps{p >= 1 ? ' 🎉 goal reached!' : ''}</p><div className="chips">{[500, 1000, 2000].map(v => <button key={v} onClick={() => add(v)}>+{v}</button>)}<button onClick={() => add(-500)}>-500</button></div><WeekBars rows={rows} kind="steps" field="steps" color="#4fae8f" unit="steps" /></section>
}
function SleepDial({ rows, save }) {
  const r = rows.find(x => x.kind === 'dial' && x.data.date === day()), m = +r?.data.minutes || 0
  const add = v => save('dial', { date: day(), minutes: Math.max(0, Math.min(1440, m + v)) }, r?.id)
  return <section className="card"><h2>🌙 Last night's sleep</h2><div className="moonbox"><span className="moon">🌙</span><i className="star s1">⭐</i><i className="star s2">✨</i><i className="star s3">⭐</i><b className="zzz">{m >= 480 ? '😊' : 'z Z z'}</b></div><div className="center"><Ring value={Math.min(1, m / 480)} text={`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`} /></div><p className="center">Goal 8 hours. Set last night's sleep.</p><div className="chips center"><button onClick={() => add(-30)}>-30 min</button><button onClick={() => add(30)}>+30 min</button><button onClick={() => add(60)}>+1 h</button></div><WeekBars rows={rows} kind="dial" field="minutes" scale={1 / 60} color="#9b8cf0" unit="hours" /></section>
}

function Auth({ onLogin }) {
  const [mode, setMode] = useState('Log in'), [email, setEmail] = useState(''), [password, setPw] = useState(''), [nm, setNm] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const go = async ev => {
    ev.preventDefault(); setBusy(true); setMsg('')
    const id = email.trim().toLowerCase(), users = LS('lp:users') || {}
    if (mode === 'Forgot password') setMsg('Passwords cannot be emailed without a server. Create a new account, then use Settings → Import backup.')
    else if (mode === 'Sign up') {
      if (users[id]) setMsg('That email already has an account on this device.')
      else { const salt = crypto.randomUUID(); users[id] = { salt, hash: await hash(password, salt), name: nm.trim() }; put('lp:users', users); onLogin(id) }
    } else if (!users[id] || users[id].hash !== await hash(password, users[id].salt)) setMsg('Wrong email or password.')
    else onLogin(id)
    setBusy(false)
  }
  return <main><form className="card auth" onSubmit={go}><h1>Life Planner</h1>
    <input type="email" required placeholder="Email" value={email} onChange={ev => setEmail(ev.target.value)} />
    {mode === 'Sign up' && <input required placeholder="Your name" value={nm} onChange={ev => setNm(ev.target.value)} />}
    {mode !== 'Forgot password' && <input type="password" required minLength="6" placeholder="Password" value={password} onChange={ev => setPw(ev.target.value)} />}
    <button disabled={busy}>{busy ? 'Please wait…' : mode}</button><p role="status">{msg}</p>
    {['Log in', 'Sign up', 'Forgot password'].filter(x => x !== mode).map(x => <button type="button" className="ghost" key={x} onClick={() => setMode(x)}>{x}</button>)}
  </form></main>
}

export default function App() {
  const [user, setUser] = useState(LS('lp:session'))
  const [boom, setBoom] = useState(0), [rows, setRows] = useState([]), [tab, setTab] = useState('Today'), [error, setError] = useState(''), [name, setName] = useState('')
  const [theme, setTheme] = useState(localStorage.getItem('theme') === 'dark' ? 'dark' : 'light')
  const ref = useRef([])
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('theme', theme) }, [theme])
  useEffect(() => { ref.current = (user && LS('lp:data:' + user)) || []; setRows(ref.current); setName(user ? (LS('lp:users') || {})[user]?.name || '' : '') }, [user])
  const commit = fn => { ref.current = fn(ref.current); setRows(ref.current); try { put('lp:data:' + user, ref.current); setError('') } catch { setError('Browser storage is full or blocked.') } }
  const save = async (kind, data, id) => {
    commit(r => id ? r.map(x => x.id === id ? { ...x, data } : x) : [...r, { id: crypto.randomUUID(), kind, data }]); return true
  }
  const remove = async id => commit(r => r.filter(x => x.id !== id))
  const login = id => { put('lp:session', id); setUser(id) }
  const logout = () => { localStorage.removeItem('lp:session'); setUser(null) }
  const saveName = () => { const u = LS('lp:users'); u[user].name = name; put('lp:users', u) }
  const exportData = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(ref.current)])); a.download = 'life-planner-backup.json'; a.click() }
  const importData = async f => { try { const d = JSON.parse(await f.text()); if (!Array.isArray(d)) throw 0; commit(() => d) } catch { setError('That file is not a Life Planner backup.') } }
  const loading = false
  if (!user) return <Auth onLogin={login} />
  const today = rows.filter(r => r.kind === 'task' && r.data.date === day()), done = today.filter(r => r.data.done).length
  const h = new Date().getHours()
  return <>
    <Confetti n={boom} />
    <nav>{Object.entries(ICONS).map(([t, I]) => <button key={t} aria-current={t === tab} onClick={() => setTab(t)}>{t === tab && <motion.span layoutId="pill" className="pill" />}<motion.i whileTap={{ scale: .8 }} animate={{ y: t === tab ? -3 : 0 }}><I size={20} /></motion.i><em>{t}</em></button>)}</nav>
    <main>
      <div className="me" onClick={() => setTab('Settings')}><span>{(name || user)[0].toUpperCase()}</span>{name || user.split('@')[0]}</div>
      {error && <p className="card" role="alert">{error}</p>}{loading && <p>Loading your planner…</p>}
      {tab === 'Today' ? <motion.header className="hero today" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}><div><h1>{h < 12 ? '🌅' : h < 17 ? '☀️' : '🌙'} Good {h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}{`, ${name || user.split('@')[0]}`}</h1><p>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p><p className="tag">{done} of {today.length} tasks done{today.length > 0 && done === today.length ? ' 🎉' : ''}</p></div><Ring value={today.length ? done / today.length : 0} /></motion.header>
        : <motion.header key={tab} className="hero" style={{ background: META[tab][2] }} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}><span className="bob">{META[tab][0]}</span><div><h1>{tab}</h1><p>{META[tab][1]}</p></div></motion.header>}
      {tab === 'Health' && <><Water rows={rows} save={save} /><StepsHill rows={rows} save={save} /><SleepDial rows={rows} save={save} /><MoodYear rows={rows} save={save} /></>}
      {tab === 'Today' && <><Scene done={done} total={today.length} /><Timeline rows={rows} save={save} /></>}
      {tab === 'Plans' && <><Mountain rows={rows} /><Postcards rows={rows} /><Week rows={rows} /></>}
      {tab === 'Family' && <Cakes rows={rows} />}
      {tab === 'Library' && <><Reading rows={rows} save={save} /><Shelf rows={rows} /></>}
      {tab === 'Journal' && <TodayJournal rows={rows} save={save} />}
      {tab === 'Money' && <><Money rows={rows} /><JarsView rows={rows} save={save} /></>}
      <div hidden={tab !== 'Journal'}><Focus rows={rows} save={save} /></div>
      {(LISTS[tab] || []).map(([k, t, s]) => <List key={k} kind={k} title={t} spec={s} rows={rows} save={save} remove={remove} celebrate={() => setBoom(b => b + 1)} />)}
      {tab === 'Settings' && <SettingsPage user={user} name={name} setName={setName} saveName={saveName} theme={theme} setTheme={setTheme} exportData={exportData} importData={importData} logout={logout} rows={rows} />}
    </main></>
}
