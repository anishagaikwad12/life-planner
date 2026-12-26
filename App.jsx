import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, Reorder, useAnimation } from 'framer-motion'
import { Wallet, Sun, ListTodo, CalendarDays, Droplets, Target, Image as ImageIcon, ClipboardCheck, Flower2, Home, Plane, Repeat, StickyNote, Gift, Settings, Menu } from 'lucide-react'
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer } from 'recharts'

const LS = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const put = (k, v) => localStorage.setItem(k, JSON.stringify(v))
const hash = async (pw, salt) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pw)))].map(b => b.toString(16).padStart(2, '0')).join('')
const day = (d = new Date()) => d.toLocaleDateString('en-CA')
const NAV = [['Today', Sun], ['Plans', ListTodo], ['Calendar', CalendarDays], ['Water', Droplets], ['Goals', Target], ['Money', Wallet], ['Vision Board', ImageIcon], ['Review', ClipboardCheck], ['Self-care', Flower2], ['Home', Home], ['Travel', Plane], ['Habit Tracker', Repeat], ['Notes', StickyNote], ['Wishlist & Dreams', Gift], ['Settings', Settings]]

const META = { Today: ['🌤️', 'Tap to log your day'], Plans: ['🗒️', 'Daily, weekly and monthly plans'], Calendar: ['🗓️', 'Your month at a glance'], Water: ['💧', 'Stay hydrated'], Goals: ['🏔️', 'Climb your goals'], Money: ['🐷', 'Track, save and grow'], 'Vision Board': ['🖼️', 'See it, believe it'], Review: ['📖', 'Look back, move forward'], 'Self-care': ['🌸', 'Be kind to yourself'], Home: ['🏡', 'A calm, tidy home'], Travel: ['✈️', 'Plan your next adventure'], 'Habit Tracker': ['🔁', 'Small habits, big change'], Notes: ['📝', 'Thoughts, journal and books'], 'Wishlist & Dreams': ['🌠', 'Wishes to buy, dreams to live'], Settings: ['⚙️', 'Make it yours'] }
const KE = { task: '✅', goal: '🎯', event: '✈️', habit: '🌱', sleep: '🌙', activity: '👟', mood: '😊', money: '💸', jar: '🫙', person: '🎈', supp: '💊', plan: '🗒️', miles: '🚩', review: '📖', selfcare: '🌸', skin: '🧴', hair: '💇', wgoal: '🌟', chore: '🧹', shop: '🛒', maint: '🔧', trip: '🧳', itin: '🗺️', pack: '🎒', place: '📍', note: '📝', wish: '🛍️', dream: '🌠', book: '📖', resource: '🔖', entry: '📝' }
function Ring({ value, text }) {
  const r = 46, c = 2 * Math.PI * r
  return <div className="ring"><svg viewBox="0 0 110 110"><circle cx="55" cy="55" r={r} className="track" /><motion.circle cx="55" cy="55" r={r} className="arc" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value) }} transition={{ duration: 1, ease: 'easeOut' }} /></svg><b>{text ?? Math.round(value * 100) + '%'}</b></div>
}
// fields: name, or name:type, or name:option|option
const LISTS = {
  Today: [['task', 'Tasks', 'title date:date time:time priority:Normal|High']],
  Plans: [['plan', 'Plans and to-dos', 'title period:Daily|Weekly|Monthly date:date']],
  Calendar: [['event', 'Events and reminders', 'title date:date time:time'], ['person', 'Birthdays and anniversaries', 'title date:date occasion:Birthday|Anniversary']],
  Goals: [['goal', 'Goals', 'title term:Short|Long category:Health|Career|Money|Learning|Personal target:date progress:number'], ['miles', 'Milestones', 'title toward']],
  Review: [['review', 'Monthly and yearly reviews', 'month:month achievements:long learned:long improve:long memories:long challenges:long priorities:long']],
  'Self-care': [['selfcare', 'Self-care checklist', 'title'], ['skin', 'Skincare routine', 'title when:Morning|Night'], ['hair', 'Haircare routine', 'title freq:Daily|Weekly'], ['activity', 'Exercise log', 'date:date type:Walk|Run|Yoga|Gym|Other minutes:number'], ['supp', 'Supplements and medicine', 'title time:time'], ['wgoal', 'Wellness goals', 'title target:date']],
  Home: [['chore', 'Cleaning checklist', 'title room:Kitchen|Bedroom|Bathroom|Living room|Other freq:Daily|Weekly'], ['shop', 'Shopping list', 'title qty'], ['maint', 'Home maintenance reminders', 'title date:date']],
  Travel: [['trip', 'Trips', 'title dest date:date end:date budget:number notes:long'], ['itin', 'Itinerary', 'trip day:date plan'], ['pack', 'Packing checklist', 'title trip'], ['place', 'Places to visit', 'title trip']],
  Notes: [['note', 'Notes', 'title body:long'], ['book', 'Bookshelf', 'title page:number pages:number']]
}
const DAILY = new Set(['supp', 'selfcare', 'skin', 'hair', 'chore']), PERSIST = new Set(['task', 'plan', 'miles', 'shop', 'pack', 'maint', 'wish', 'dream', 'place', 'wgoal'])
const shrink = f => new Promise(res => { const r = new FileReader(); r.onload = () => { const i = new Image(); i.onload = () => { const k = Math.min(1, 520 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .7)) }; i.src = r.result }; r.readAsDataURL(f) })
const habitDays = r => r.data.days || (r.data.doneOn ? [r.data.doneOn] : [])
const habitStreak = ds => { let n = 0; for (let i = 0; i < 400; i++) { if (ds.includes(day(new Date(Date.now() - i * 864e5)))) n++; else if (i > 0) break } return n }
const toggleHabit = (r, k, save, celebrate) => { const ds = habitDays(r), on = ds.includes(k); if (!on && k === day()) celebrate?.(); return save('habit', { ...r.data, doneOn: '', days: on ? ds.filter(x => x !== k) : [...ds, k] }, r.id) }
const waterInfo = rows => { const rec = rows.find(r => r.kind === 'water2' && r.data.date === day()), last = [...rows].reverse().find(r => r.kind === 'water2' && r.data.goal); return { rec, goal: +(rec?.data.goal || last?.data.goal) || 2000, ml: +rec?.data.ml || 0 } }
const QUOTES = ['Small steps every day.', 'You are doing better than you think.', 'Bloom at your own pace.', 'Done is better than perfect.', 'Be kind to yourself today.', 'Dream big, start small.', 'Progress, not perfection.', 'Your future self will thank you.']
const sleepHours = d => { const m = t => +t.slice(0, 2) * 60 + +t.slice(3); return d.bedtime && d.wake ? (((m(d.wake) - m(d.bedtime) + 1440) % 1440) / 60).toFixed(1) + ' h' : '' }
const daysUntil = s => { const now = new Date(day()), d = new Date(s); d.setUTCFullYear(now.getUTCFullYear()); if (d < now) d.setUTCFullYear(now.getUTCFullYear() + 1); return Math.round((d - now) / 864e5) }

function List({ kind, title, spec, rows, save, remove, celebrate, filter, fixed }) {
  const fields = spec.split(' ').map(f => f.split(':'))
  const blank = () => Object.fromEntries(fields.map(([n, t = 'text']) => [n, t.includes('|') ? t.split('|')[0] : t === 'date' && n === 'date' ? day() : t === 'month' ? day().slice(0, 7) : '']))
  const [form, setForm] = useState(blank), [id, setId] = useState(null)
  const submit = async e => {
    e.preventDefault(); const data = { ...form, ...fixed }
    if (!id && data.date && data.title && rows.some(r => r.kind === kind && r.data.title === data.title && r.data.date === data.date && String(r.data.amount ?? '') === String(data.amount ?? '')) && !window.confirm('This looks like a duplicate. Add it anyway?')) return
    if (await save(kind, data, id)) { setForm(blank()); setId(null) }
  }
  const mine = rows.filter(r => r.kind === kind && (!filter || filter(r.data)))
  if (kind === 'task') mine.sort((a, b) => (a.data.date + a.data.time).localeCompare(b.data.date + b.data.time))
  if (kind === 'person') mine.sort((a, b) => daysUntil(a.data.date) - daysUntil(b.data.date))
  return <motion.section className="card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}><h2>{KE[kind]} {title}</h2>
    <form onSubmit={submit}>{fields.map(([n, t = 'text']) => <label key={n}>{n}
      {t.includes('|')
        ? <select value={form[n]} onChange={e => setForm({ ...form, [n]: e.target.value })}>{t.split('|').map(o => <option key={o}>{o}</option>)}</select>
        : t === 'image' ? <input type="file" accept="image/*" onChange={async e => { const f = e.target.files[0]; if (f) setForm({ ...form, [n]: await shrink(f) }) }} /> : t === 'long' ? <textarea value={form[n] ?? ''} onChange={e => setForm({ ...form, [n]: e.target.value })} /> : <input type={t} min={t === 'number' ? 0 : undefined} required={n === 'title' || n === 'date' || n === 'amount' || n === 'goal'} value={form[n] ?? ''} onChange={e => setForm({ ...form, [n]: e.target.value })} />}
    </label>)}<button>{id ? 'Save changes' : 'Add'}</button></form>
    {!mine.length && <p className="muted">Nothing here yet. Add your first one above.</p>}
    {mine.map(r => { const d = r.data; return <motion.div layout initial={{ opacity: 0, scale: .95 }} animate={{ opacity: 1, scale: 1 }} className="row" key={r.id}>
      {(DAILY.has(kind) || PERSIST.has(kind)) && <input type="checkbox" aria-label="Done" checked={DAILY.has(kind) ? d.doneOn === day() : !!d.done} onChange={e => { if (e.target.checked) celebrate?.(); save(kind, DAILY.has(kind) ? { ...d, doneOn: e.target.checked ? day() : '' } : { ...d, done: e.target.checked }, r.id) }} />}
      {kind === 'wish' && <motion.button className="ghost heart" whileTap={{ scale: 1.6 }} aria-label="Favourite" onClick={() => save(kind, { ...d, fav: !d.fav }, r.id)}>{d.fav ? '❤️' : '🤍'}</motion.button>}
      <div className="grow">{d.image && <img className="thumb" src={d.image} alt="" />}<b>{d.fav ? '❤️ ' : ''}{d.title || d.mood || d.date}</b>
        <small>{fields.filter(([n, t]) => n !== 'title' && t !== 'image' && d[n]).map(([n]) => `${n}: ${String(d[n]).slice(0, 90)}`).join(', ')} {kind === 'sleep' && sleepHours(d)} {kind === 'person' && `(in ${daysUntil(d.date)} days)`}</small>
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
  const ev = rows.filter(r => r.kind === 'trip').map(r => r.data).sort((a, b) => a.date.localeCompare(b.date))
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
function JarsView({ rows, save, celebrate }) {
  const jars = rows.filter(r => r.kind === 'jar')
  const [sel, setSel] = useState(null), [v, setV] = useState(''), [coins, setCoins] = useState([]), c = useAnimation()
  const r = jars.find(j => j.id === sel) || jars[0]
  if (!r) return <section className="card"><h2>🫙 My savings jars</h2><p className="muted">Create your first jar below, then watch it fill.</p></section>
  const d = r.data, pct = Math.min(100, Math.round((+d.saved / +d.goal) * 100) || 0)
  const add = x => {
    if (!x) return
    save('jar', { ...d, saved: Math.max(0, +d.saved + x) }, r.id)
    if (x > 0 && +d.saved < +d.goal && +d.saved + x >= +d.goal) celebrate?.()
    if (x > 0) { const ks = [0, 1, 2].map(i => Date.now() * 3 + i); setCoins(a => [...a, ...ks]); setTimeout(() => setCoins(a => a.filter(i => !ks.includes(i))), 1800) }
    c.start({ rotate: [0, -5, 5, -2, 0], transition: { duration: .5, delay: x > 0 ? .8 : 0 } })
  }
  return <section className="card"><h2>🫙 My savings jars</h2>
    <div className="chips">{jars.map(j => <button key={j.id} className={j.id === r.id ? 'tab on' : 'tab'} onClick={() => setSel(j.id)}>{+j.data.saved >= +j.data.goal ? '🏆 ' : ''}{j.data.title}</button>)}</div>
    <div className="jarwrap">{coins.map((k, i) => <motion.em key={k} className="coin2" initial={{ y: -70, opacity: 0 }} animate={{ y: [-70, 30, 120], opacity: [0, 1, 1, 0], rotate: 360 }} transition={{ duration: 1, delay: (i % 3) * .2 }}>🪙</motion.em>)}
      <div className="lid" /><motion.div animate={c} className="jar big"><motion.div animate={{ height: pct + '%' }} transition={{ type: 'spring', stiffness: 50 }} /><span>{pct >= 100 ? '🎉' : pct + '%'}</span></motion.div></div>
    <p className="center"><b>{d.title}: ₹{+d.saved || 0} of ₹{+d.goal}, ₹{Math.max(0, d.goal - d.saved)} to go{d.target ? `, by ${d.target}` : ''}</b></p>
    <div className="chips center">{[25, 100, 400].map(n => <button key={n} onClick={() => add(n)}>+₹{n}</button>)}</div>
    <div className="chips center" style={{ marginTop: 8 }}><input type="number" min="1" placeholder="Amount" value={v} onChange={e => setV(e.target.value)} /><button onClick={() => { add(Math.abs(+v)); setV('') }}>Add</button><button onClick={() => { add(-Math.abs(+v)); setV('') }}>Withdraw</button></div></section>
}
function WeekBars({ rows, kind, field, scale = 1, color, unit, calc }) {
  const data = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5), r = rows.find(x => x.kind === kind && x.data.date === day(d)); return { d: d.toLocaleDateString('en-IN', { weekday: 'short' }), v: calc ? calc(rows, day(d)) : +((+r?.data[field] || 0) * scale).toFixed(1) } })
  const avg = data.reduce((t, x) => t + x.v, 0) / 7
  return <div className="wb"><small>{avg ? `Last 7 days: ${avg.toFixed(1)} ${unit} per day on average` : 'Your last 7 days will show here'}</small><ResponsiveContainer width="100%" height={110}><BarChart data={data}><XAxis dataKey="d" fontSize={11} tickLine={false} axisLine={false} /><Tooltip /><Bar dataKey="v" name={unit} fill={color} radius={6} /></BarChart></ResponsiveContainer></div>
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
function SettingsPage({ user, name, setName, saveName, prefs, setPrefs, exportData, importData, logout, rows }) {
  const [saved, setSaved] = useState(false), dark = prefs.dark, n = k => rows.filter(r => r.kind === k).length
  const stats = [['✅', rows.filter(r => r.kind === 'task' && r.data.done).length, 'tasks done'], ['🌷', n('focus'), 'flowers'], ['📔', n('entry'), 'journal pages'], ['🫙', n('jar'), 'jars']]
  const fade = i => ({ initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { delay: i * .08 } })
  return <>
    <motion.section className="card prof" {...fade(0)}><motion.div className="avatar" animate={{ rotate: [0, -8, 8, 0] }} transition={{ repeat: Infinity, duration: 4, repeatDelay: 2 }}>{(name || user)[0].toUpperCase()}</motion.div><div><h2 style={{ margin: 0 }}>{name || user.split('@')[0]}</h2><small>{user}</small></div></motion.section>
    <motion.section className="card" {...fade(1)}><div className="stats">{stats.map(([e, v, l]) => <motion.div key={l} whileHover={{ scale: 1.1 }}><span>{e}</span><b>{v}</b><small>{l}</small></motion.div>)}</div></motion.section>
    <motion.section className="card" {...fade(2)}><h2>✏️ Your name</h2><div className="chips"><input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" /><button onClick={() => { saveName(); setSaved(true); setTimeout(() => setSaved(false), 1500) }}>{saved ? 'Saved ✅' : 'Save'}</button></div></motion.section>
    <motion.section className="card" {...fade(3)}><h2>🎨 Theme</h2>
      <div className="swatches">{[['pink', 'Soft pink', '#ffb3d1'], ['lavender', 'Lavender', '#cdb8f5'], ['cream', 'Cream', '#f6dcae'], ['mint', 'Mint', '#b5ebd0'], ['burgundy', 'Burgundy', '#8c1f45']].map(([k, l, c]) => <motion.button key={k} type="button" whileTap={{ scale: .85 }} className={'swatch' + (prefs.theme === k ? ' on' : '')} style={{ background: c }} onClick={() => setPrefs({ theme: k })} aria-label={l} title={l} />)}</div>
      <div className="row2"><span>{dark ? 'Dark mode' : 'Light mode'}</span><button type="button" className={'sw' + (dark ? ' on' : '')} onClick={() => setPrefs({ dark: !dark })} aria-label="Toggle dark mode"><motion.i layout transition={{ type: 'spring', stiffness: 500, damping: 30 }}>{dark ? '🌙' : '☀️'}</motion.i></button></div>
      <div className="row2"><span>Accent colour</span><span className="chips"><input type="color" value={prefs.accent || '#d6457f'} onChange={e => setPrefs({ accent: e.target.value })} />{prefs.accent && <button className="ghost" onClick={() => setPrefs({ accent: '' })}>Reset</button>}</span></div>
      <div className="row2"><span>Floating background</span><button type="button" className={'sw' + (prefs.bg === 'soft' ? ' on' : '')} onClick={() => setPrefs({ bg: prefs.bg === 'soft' ? 'plain' : 'soft' })} aria-label="Toggle background"><motion.i layout transition={{ type: 'spring', stiffness: 500, damping: 30 }}>{prefs.bg === 'soft' ? '✨' : '○'}</motion.i></button></div></motion.section>
    <motion.section className="card" {...fade(4)}><h2>💾 Your data</h2><small>Saved on this phone only. Back it up now and then.</small><div className="chips" style={{ marginTop: 10 }}><button onClick={exportData}>⬇️ Export backup</button><label className="btnlike">⬆️ Import backup<input type="file" accept=".json" hidden onChange={ev => ev.target.files[0] && importData(ev.target.files[0])} /></label></div></motion.section>
    <motion.section className="card" {...fade(5)}><button className="danger" onClick={logout}>Log out 👋</button></motion.section></>
}
function TodayExtras({ rows, save, celebrate }) {
  const { rec, goal, ml } = waterInfo(rows), hs = rows.filter(r => r.kind === 'habit'), hd = hs.filter(r => habitDays(r).includes(day())).length
  const pri = rows.filter(r => r.kind === 'task' && r.data.date === day() && r.data.priority === 'High' && !r.data.done)
  return <>
    <section className="card quote">“{QUOTES[new Date().getDate() % QUOTES.length]}”</section>
    <section className="card"><h2>📊 Weekly progress</h2><WeekBars rows={rows} color="var(--acc)" unit="tasks done" calc={(rs, k) => rs.filter(r => r.kind === 'task' && r.data.done && r.data.date === k).length} /></section></>
}
function WaterPage({ rows, save }) {
  const { rec, goal, ml } = waterInfo(rows), p = Math.min(1, ml / goal)
  const [custom, setCustom] = useState(''), [drops, setDrops] = useState([]), c = useAnimation()
  const set = (v, g = goal) => { save('water2', { date: day(), ml: Math.max(0, v), goal: g }, rec?.id); if (v > ml) { const k = Date.now() * 3; setDrops(a => [...a, k, k + 1, k + 2]); setTimeout(() => setDrops(a => a.filter(i => i < k)), 1000); c.start({ scale: [1, 1.06, .97, 1], transition: { duration: .5 } }) } }
  return <>
    <section className="card"><h2>💧 Today’s water</h2><div className="center"><motion.div animate={c} className="jar bottle glass"><motion.div animate={{ height: p * 100 + '%' }} transition={{ type: 'spring', stiffness: 50 }} /><span>{Math.round(p * 100)}%</span>{ml > 0 && <em className="fish">🐟</em>}{drops.map(k => <motion.em key={k} className="coin" initial={{ y: -40, x: (k % 3 - 1) * 14, opacity: 1 }} animate={{ y: 150, opacity: [1, 1, 0] }} transition={{ duration: .8 }}>💧</motion.em>)}</motion.div></div>
      <p className="center"><b>{ml} ml</b> of {goal} ml, {Math.max(0, goal - ml)} ml to go{p >= 1 ? ' 🎉' : ''}</p>
      <div className="chips center">{[150, 250, 500].map(v => <button key={v} onClick={() => set(ml + v)}>+{v} ml</button>)}</div>
      <div className="chips center" style={{ marginTop: 8 }}><input type="number" min="1" placeholder="Custom ml" value={custom} onChange={e => setCustom(e.target.value)} /><button onClick={() => { if (+custom > 0) set(ml + +custom); setCustom('') }}>Add</button><button onClick={() => set(0)}>Reset today</button></div></section>
    <section className="card"><h2>🎯 Daily goal</h2><div className="chips"><input type="number" min="500" step="100" defaultValue={goal} key={goal} onBlur={e => +e.target.value >= 500 && set(ml, +e.target.value)} /><small>ml, saved when you tap away</small></div></section>
    <section className="card"><h2>📈 Weekly hydration</h2><WeekBars rows={rows} kind="water2" field="ml" color="#5aaef0" unit="ml" /></section></>
}
function HabitTracker({ rows, save, remove, celebrate }) {
  const [f, setF] = useState({ title: '' }), [open, setOpen] = useState(null)
  const hs = rows.filter(r => r.kind === 'habit'), now = new Date(), mo = day().slice(0, 7), dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const last7 = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * 864e5)), doneToday = hs.filter(r => habitDays(r).includes(day())).length
  const add = async e => { e.preventDefault(); if (await save('habit', { ...f, days: [] })) setF({ ...f, title: '' }) }
  return <>
    <section className="card"><h2>➕ New habit</h2><form onSubmit={add}><label>Habit<input required value={f.title} onChange={e => setF({ ...f, title: e.target.value })} /></label><button>Add habit</button></form></section>
    <section className="card"><h2>🔁 My habits</h2>{hs.length ? <p><span className="tag">{doneToday} of {hs.length} done today</span></p> : <p className="muted">No habits yet. Add one above 🌱</p>}
      {hs.map(r => { const ds = habitDays(r), pct = Math.round(ds.filter(x => x.startsWith(mo)).length / now.getDate() * 100)
        return <motion.div layout key={r.id} className="habit" initial={{ opacity: 0, scale: .95 }} animate={{ opacity: 1, scale: 1 }}>
          <div className="hh"><button className="ghost" onClick={() => setOpen(open === r.id ? null : r.id)}><b>{r.data.title}</b></button><span className="tag">🔥 {habitStreak(ds)}</span><span className="tag">{pct}% this month</span><button className="ghost" onClick={() => remove(r.id)}>Delete</button></div>
          <div className="dots">{last7.map(d => { const k = day(d), on = ds.includes(k); return <motion.button key={k} className={'dot' + (on ? ' on' : '')} whileTap={{ scale: 1.4 }} onClick={() => toggleHabit(r, k, save, celebrate)}><small>{d.toLocaleDateString('en-IN', { weekday: 'narrow' })}</small>{on ? '✓' : ''}</motion.button> })}</div>
          {open === r.id && <div className="dots mo">{Array.from({ length: dim }, (_, i) => { const k = `${mo}-${String(i + 1).padStart(2, '0')}`; return <button key={k} className={'dot' + (ds.includes(k) ? ' on' : '')} onClick={() => toggleHabit(r, k, save, celebrate)}><small>{i + 1}</small></button> })}</div>}</motion.div> })}</section></>
}
function MonthCalendar({ rows }) {
  const [m, setM] = useState(() => new Date()), [sel, setSel] = useState(day())
  const y = m.getFullYear(), mo = m.getMonth(), first = new Date(y, mo, 1).getDay(), dim = new Date(y, mo + 1, 0).getDate()
  const items = k => [...rows.filter(r => ['task', 'event', 'plan', 'trip', 'maint'].includes(r.kind) && r.data.date === k).map(r => r.data.title), ...rows.filter(r => r.kind === 'person' && r.data.date?.slice(5) === k.slice(5)).map(r => '🎂 ' + r.data.title)]
  return <section className="card"><div className="row2"><button className="ghost" onClick={() => setM(new Date(y, mo - 1, 1))}>◀</button><h2 style={{ margin: 0 }}>{m.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h2><button className="ghost" onClick={() => setM(new Date(y, mo + 1, 1))}>▶</button></div>
    <div className="cal">{'SMTWTFS'.split('').map((d, i) => <b key={i}>{d}</b>)}{Array.from({ length: first }, (_, i) => <i key={'b' + i} />)}{Array.from({ length: dim }, (_, i) => { const k = day(new Date(y, mo, i + 1)), n = items(k).length; return <motion.button key={k} whileTap={{ scale: .9 }} className={'cd' + (k === day() ? ' now' : '') + (k === sel ? ' sel' : '')} onClick={() => setSel(k)}>{i + 1}{n > 0 && <span>{'•'.repeat(Math.min(n, 3))}</span>}</motion.button> })}</div>
    <h2 style={{ marginTop: 14 }}>{sel}</h2>{items(sel).length ? items(sel).map((t, i) => <p key={i}>• {t}</p>) : <p className="muted">Nothing planned for this day.</p>}</section>
}
function Vision({ rows, save, remove }) {
  const boards = rows.filter(r => r.kind === 'board'), [sel, setSel] = useState(null), [nb, setNb] = useState(''), [txt, setTxt] = useState(''), [lay, setLay] = useState('collage')
  const b = boards.find(x => x.id === sel) || boards[0], items = b ? rows.filter(r => r.kind === 'vision' && r.data.board === b.id) : []
  const delBoard = async () => { for (const i of items) await remove(i.id); await remove(b.id) }
  return <>
    <section className="card"><h2>🖼️ My boards</h2><form onSubmit={async e => { e.preventDefault(); if (await save('board', { title: nb })) setNb('') }}><label>New board<input required value={nb} onChange={e => setNb(e.target.value)} placeholder="2027 dreams" /></label><button>Create board</button></form><div className="chips" style={{ marginTop: 10 }}>{boards.map(x => <button key={x.id} className={'tab' + (x.id === b?.id ? ' on' : '')} onClick={() => setSel(x.id)}>{x.data.title}</button>)}</div></section>
    {b ? <section className="card"><div className="row2"><h2 style={{ margin: 0 }}>{b.data.title}</h2><button className="ghost" onClick={delBoard}>Delete board</button></div>
      <div className="chips" style={{ margin: '10px 0' }}><label className="btnlike">📷 Add image<input type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files[0]; if (f) save('vision', { board: b.id, image: await shrink(f) }); e.target.value = '' }} /></label><input value={txt} onChange={e => setTxt(e.target.value)} placeholder="Inspiring words…" /><button onClick={() => { if (txt.trim()) { save('vision', { board: b.id, text: txt.trim() }); setTxt('') } }}>Add text</button>{['collage', 'grid', 'list'].map(l => <button key={l} className={'tab' + (lay === l ? ' on' : '')} onClick={() => setLay(l)}>{l}</button>)}</div>
      {!items.length && <p className="muted">Your board is empty. Add a photo or words that inspire you ✨</p>}
      <div className={'vis ' + lay}>{items.map(i => <motion.div layout key={i.id} className="vcard" initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} whileHover={{ rotate: -1.5, scale: 1.02 }}>{i.data.image ? <img src={i.data.image} alt="" /> : <p>{i.data.text}</p>}<div className="vact">{!i.data.image && <button className="ghost" onClick={() => { const t = window.prompt('Edit text', i.data.text); if (t) save('vision', { ...i.data, text: t }, i.id) }}>✎</button>}<button className="ghost" onClick={() => remove(i.id)}>✕</button></div></motion.div>)}</div></section>
      : <section className="card"><p className="muted">Create your first board above 🌸</p></section>}</>
}
function ReviewStats({ rows }) {
  const mo = day().slice(0, 7), done = rows.filter(r => r.kind === 'task' && r.data.done && r.data.date?.startsWith(mo)).length
  const checks = rows.filter(r => r.kind === 'habit').reduce((t, r) => t + habitDays(r).filter(x => x.startsWith(mo)).length, 0)
  const gs = rows.filter(r => r.kind === 'goal'), gp = gs.length ? Math.round(gs.reduce((t, r) => t + Math.min(100, +r.data.progress || 0), 0) / gs.length) : 0
  const mood = {}; rows.forEach(r => { if ((r.kind === 'mood' || r.kind === 'entry') && r.data.mood && r.data.date?.startsWith(mo)) mood[r.data.date] = r.data.mood })
  const ws = rows.filter(r => r.kind === 'water2' && r.data.date?.startsWith(mo)), wa = ws.length ? Math.round(ws.reduce((t, r) => t + (+r.data.ml || 0), 0) / ws.length) : 0
  return <section className="card"><h2>📊 This month at a glance</h2><div className="stats"><div><span>✅</span><b>{done}</b><small>tasks done</small></div><div><span>🔁</span><b>{checks}</b><small>habit check-ins</small></div><div><span>🎯</span><b>{gp}%</b><small>goal progress</small></div><div><span>💧</span><b>{wa}</b><small>avg ml/day</small></div></div>
    <p className="center">{Object.keys(mood).length ? MOODS.map(e => `${e} ${Object.values(mood).filter(x => x === e).length}`).join('   ') : 'No moods logged this month yet.'}</p></section>
}
function SelfCareProgress({ rows }) {
  const it = rows.filter(r => DAILY.has(r.kind) && r.kind !== 'chore'), done = it.filter(r => r.data.doneOn === day()).length
  return <section className="card prof"><Ring value={it.length ? done / it.length : 0} /><div><h2 style={{ margin: 0 }}>🌸 Self-care today</h2><small>{it.length ? `${done} of ${it.length} routine items done` : 'Add checklist, skincare, haircare or supplement items below'}</small></div></section>
}
function WishDreams({ rows, save, remove, celebrate }) {
  const [tab, setTab] = useState('Wishlist')
  const w = rows.filter(r => r.kind === 'wish'), dr = rows.filter(r => r.kind === 'dream')
  const total = w.reduce((t, r) => t + (+r.data.price || 0), 0), pend = w.filter(r => !r.data.done).reduce((t, r) => t + (+r.data.price || 0), 0), bought = w.filter(r => r.data.done).length
  const dd = dr.filter(r => r.data.done).length, pct = dr.length ? dd / dr.length : 0
  const lists = [...new Set(dr.map(r => r.data.list).filter(Boolean))]
  const imgs = (tab === 'Wishlist' ? w : dr).filter(r => r.data.image || r.data.photo)
  return <>
    <div className="chips">{['Wishlist', 'Bucket List'].map(t => <button key={t} className={'tab' + (t === tab ? ' on' : '')} onClick={() => setTab(t)}>{t === 'Wishlist' ? '🛍️ Wishlist' : '🌠 Bucket List'}</button>)}</div>
    <motion.div key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      {tab === 'Wishlist' ? <section className="card"><h2>🛍️ Wishlist</h2><div className="stats"><div><span>💰</span><b>₹{total}</b><small>total value</small></div><div><span>🕒</span><b>{w.length - bought}</b><small>pending (₹{pend})</small></div><div><span>🎁</span><b>{bought}</b><small>purchased</small></div></div></section>
        : <section className="card prof"><Ring value={pct} /><div><h2 style={{ margin: 0 }}>🌠 Dreams</h2><small>{dd} done, {dr.length - dd} to go</small>{lists.map(l => { const a = dr.filter(r => r.data.list === l); return <small key={l}>{l}: {a.filter(r => r.data.done).length}/{a.length}</small> })}</div></section>}
      {tab === 'Wishlist' && <section className="card"><h2>🖼️ Scrapbook</h2>{imgs.length ? <div className="collage">{imgs.map(r => <motion.div key={r.id} whileHover={{ rotate: -2, scale: 1.05 }}><img src={r.data.photo || r.data.image} alt={r.data.title} /><span>{r.data.done ? '✔️' : r.data.fav ? '❤️' : ''}</span></motion.div>)}</div> : <p className="muted">Add an image to an item to start your scrapbook ✨</p>}</section>}
      {tab === 'Wishlist' ? <List kind="wish" title="Wishlist items" spec="title desc category:Fashion|Beauty|Technology|Books|Accessories|Home|Travel|Other price:number url:url priority:Low|Medium|High image:image note:long" rows={rows} save={save} remove={remove} celebrate={celebrate} />
        : <List kind="dream" title="Bucket list (tick when completed)" spec="title" rows={rows} save={save} remove={remove} celebrate={celebrate} />}</motion.div></>
}
const CATS = ['Food', 'Shopping', 'Transport', 'Education', 'Entertainment', 'Health', 'Bills', 'Travel', 'Personal care', 'Other']
const inr = n => '₹' + Math.round(+n || 0).toLocaleString('en-IN')
const Chart = ({ data, x, bars, h = 170 }) => <ResponsiveContainer width="100%" height={h}><BarChart data={data}><XAxis dataKey={x} fontSize={11} tickLine={false} axisLine={false} /><Tooltip />{bars.map(([k, c]) => <Bar key={k} dataKey={k} fill={c} radius={6} />)}</BarChart></ResponsiveContainer>
function CashJar({ rows, save, type, denoms, emoji, title }) {
  const r = rows.find(x => x.kind === 'cash' && x.data.type === type), counts = r?.data.counts || {}
  const put = (v, n) => save('cash', { type, counts: { ...counts, [v]: Math.max(0, Math.round(+n) || 0) } }, r?.id)
  const pieces = denoms.reduce((s, v) => s + (+counts[v] || 0), 0), value = denoms.reduce((s, v) => s + v * (+counts[v] || 0), 0)
  return <section className="card"><h2>{emoji} {title}</h2><div className="center"><div className="jar cash"><p className="pile">{Array.from({ length: Math.min(pieces, 70) }, (_, i) => <motion.i key={i} initial={{ y: -90, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>{emoji}</motion.i>)}</p></div></div>
    <p className="center"><b>{pieces}</b> {type} worth <b>{inr(value)}</b></p>
    {denoms.map(v => { const n = +counts[v] || 0; return <div key={v} className="row2 cashrow"><span>₹{v} × {n} = <b>{inr(v * n)}</b></span><span className="chips"><button onClick={() => put(v, n - 1)}>−</button><input className="cnt" type="number" min="0" defaultValue={n} key={v + '-' + n} onBlur={e => put(v, e.target.value)} aria-label={`Number of ₹${v}`} /><button onClick={() => put(v, n + 1)}>+</button></span></div> })}</section>
}
function MoneyPage({ rows, save, remove, celebrate }) {
  const [sec, setSec] = useState('Overview'), [per, setPer] = useState('Month')
  const t = rows.filter(r => r.kind === 'money').map(r => ({ ...r.data, amount: +r.data.amount || 0, income: r.data.type === 'Income' }))
  const mo = day().slice(0, 7), now = new Date(), sum = a => a.reduce((s, x) => s + x.amount, 0), inM = x => (x.date || '').startsWith(mo)
  const inc = sum(t.filter(x => x.income)), exp = sum(t.filter(x => !x.income)), mInc = sum(t.filter(x => x.income && inM(x))), mExp = sum(t.filter(x => !x.income && inM(x)))
  const saved = rows.filter(r => r.kind === 'jar').reduce((s, r) => s + (+r.data.saved || 0), 0)
  const cash = rows.filter(r => r.kind === 'cash').reduce((s, r) => s + Object.entries(r.data.counts || {}).reduce((a, [v, n]) => a + +v * (+n || 0), 0), 0)
  const bud = c => +rows.find(r => r.kind === 'budget' && r.data.category === c)?.data.amount || 0, budT = bud('Total')
  const setBud = (c, v) => { const r = rows.find(x => x.kind === 'budget' && x.data.category === c); if ((+v || 0) !== bud(c)) save('budget', { category: c, amount: +v || 0 }, r?.id) }
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1), k = day(d).slice(0, 7); return { m: d.toLocaleDateString('en-IN', { month: 'short' }), Income: sum(t.filter(x => x.income && (x.date || '').startsWith(k))), Expenses: sum(t.filter(x => !x.income && (x.date || '').startsWith(k))) } })
  const weeks = Array.from({ length: 8 }, (_, i) => { const e = Date.now() - (7 - i) * 7 * 864e5, a = day(new Date(e - 6 * 864e5)), b = day(new Date(e)); return { w: 'W' + (i + 1), Spent: sum(t.filter(x => !x.income && x.date >= a && x.date <= b)) } })
  const inPer = d => { d = d || ''; if (per === 'All') return true; if (per === 'Day') return d === day(); if (per === 'Week') return d >= day(new Date(Date.now() - 6 * 864e5)) && d <= day(); return d.startsWith(mo) }
  const pe = t.filter(x => !x.income && inPer(x.date)), catP = CATS.map(c => ({ c, Spent: sum(pe.filter(x => x.category === c)) })), catM = CATS.map(c => ({ c, Spent: sum(t.filter(x => !x.income && x.category === c && inM(x))) }))
  const recent = [...t].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 5), upcoming = t.filter(x => !x.income && x.date > day()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5)
  const SEC = ['Overview', 'Expenses', 'Income', 'Budgets', 'Savings Jars', 'Cash', 'Reports']
  return <>
    <div className="chips">{SEC.map(s => <button key={s} className={'tab' + (s === sec ? ' on' : '')} onClick={() => setSec(s)}>{s}</button>)}</div>
    <motion.div key={sec} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      {sec === 'Overview' && <>
        <section className="card"><h2>💰 Overview</h2><div className="stats" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}><div><span>🏦</span><b>{inr(inc - exp)}</b><small>available balance</small></div><div><span>⬇️</span><b>{inr(mInc)}</b><small>income this month</small></div><div><span>⬆️</span><b>{inr(mExp)}</b><small>spent this month</small></div></div>
          <div className="stats" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginTop: 12 }}><div><span>🫙</span><b>{inr(saved)}</b><small>in savings jars</small></div><div><span>🎯</span><b>{budT ? inr(budT - mExp) : '—'}</b><small>budget left</small></div><div><span>👛</span><b>{inr(cash)}</b><small>cash in hand</small></div></div>
          {budT > 0 && <progress value={Math.min(mExp, budT)} max={budT} className={mExp > budT ? 'over' : ''} />}</section>
        <section className="card"><h2>📊 Income vs expenses</h2><Chart data={months} x="m" bars={[['Income', '#4fae8f'], ['Expenses', '#f48fb1']]} /><small>Green is income, pink is expenses (last 6 months).</small></section>
        <section className="card"><h2>🕒 Recent transactions</h2>{recent.length ? recent.map((x, i) => <div key={i} className="row2"><span>{x.title} <small>{x.date}</small></span><b>{x.income ? '+' : '−'}{inr(x.amount)}</b></div>) : <p className="muted">No transactions yet. Add one in Expenses or Income.</p>}</section>
        <section className="card"><h2>🔔 Upcoming bills</h2>{upcoming.length ? upcoming.map((x, i) => <div key={i} className="row2"><span>{x.title} <small>{x.date}</small></span><b>{inr(x.amount)}</b></div>) : <p className="muted">Expenses dated in the future will show here.</p>}</section>
        <section className="card"><button className="danger" onClick={async () => { if (window.confirm('Delete ALL money records (transactions, budgets, jars and cash)? This cannot be undone.')) for (const r of rows.filter(x => ['money', 'budget', 'jar', 'cash'].includes(x.kind))) await remove(r.id) }}>Reset money data</button></section></>}
      {sec === 'Expenses' && <>
        <div className="chips">{['Day', 'Week', 'Month', 'All'].map(p => <button key={p} className={'tab' + (p === per ? ' on' : '')} onClick={() => setPer(p)}>{p}</button>)}</div>
        <section className="card"><h2>🧾 Spent: {inr(sum(pe))}</h2><Chart data={catP} x="c" bars={[['Spent', 'var(--acc)']]} h={150} /></section>
        <List kind="money" title="Expenses" spec="title amount:number category:Food|Shopping|Transport|Education|Entertainment|Health|Bills|Travel|Personal care|Other date:date" filter={d => d.type !== 'Income' && inPer(d.date)} fixed={{ type: 'Expense' }} rows={rows} save={save} remove={remove} celebrate={celebrate} /></>}
      {sec === 'Income' && <>
        <section className="card"><h2>⬇️ This month: {inr(mInc)}</h2><p>Last month: {inr(months[4].Income)}. {mInc >= months[4].Income ? 'Same or more 🎉' : 'Less than last month'}</p><Chart data={months} x="m" bars={[['Income', '#4fae8f']]} h={140} /></section>
        <List kind="money" title="Income" spec="title amount:number source date:date" filter={d => d.type === 'Income'} fixed={{ type: 'Income' }} rows={rows} save={save} remove={remove} celebrate={celebrate} /></>}
      {sec === 'Budgets' && <section className="card"><h2>🎯 Monthly budgets</h2><small>Type an amount, then tap away to save.</small>
        {['Total', ...CATS].map(c => { const b = bud(c), sp = c === 'Total' ? mExp : catM.find(x => x.c === c).Spent, over = b > 0 && sp > b
          return <div key={c} className="bud"><div className="row2"><b>{c === 'Total' ? 'Whole month' : c}</b><input type="number" min="0" placeholder="Budget ₹" defaultValue={b || ''} key={c + b} onBlur={e => setBud(c, e.target.value)} /></div>
            {b > 0 && <><progress value={Math.min(sp, b)} max={b} className={over ? 'over' : ''} /><small>{over ? `⚠️ Over budget by ${inr(sp - b)}` : `${inr(b - sp)} left of ${inr(b)}`} (spent {inr(sp)})</small></>}</div> })}</section>}
      {sec === 'Savings Jars' && <><JarsView rows={rows} save={save} celebrate={celebrate} /><List kind="jar" title="Create or edit jars and goals" spec="title goal:number saved:number target:date" rows={rows} save={save} remove={remove} celebrate={celebrate} /></>}
      {sec === 'Cash' && <><CashJar rows={rows} save={save} type="coins" denoms={[1, 2, 5, 10]} emoji="🪙" title="Coin jar" /><CashJar rows={rows} save={save} type="notes" denoms={[10, 20, 50, 100, 200, 500]} emoji="💵" title="Notes jar" /></>}
      {sec === 'Reports' && <>
        <section className="card"><h2>📈 Income vs expenses</h2><Chart data={months} x="m" bars={[['Income', '#4fae8f'], ['Expenses', '#f48fb1']]} /></section>
        <section className="card"><h2>🧁 Spending by category (this month)</h2><Chart data={catM} x="c" bars={[['Spent', 'var(--acc)']]} /></section>
        <section className="card"><h2>📅 Weekly spending (W8 is this week)</h2><Chart data={weeks} x="w" bars={[['Spent', '#9b8cf0']]} /></section>
        {CATS.some(c => bud(c) > 0) && <section className="card"><h2>🎯 Budget vs spent</h2><Chart data={CATS.filter(c => bud(c) > 0).map(c => ({ c, Budget: bud(c), Spent: catM.find(x => x.c === c).Spent }))} x="c" bars={[['Budget', '#b9d4f5'], ['Spent', '#f48fb1']]} /></section>}</>}
    </motion.div></>
}
function MoodYear({ rows, save, remove }) {
  const [m, setM] = useState(() => new Date()), [pick, setPick] = useState(day())
  const y = m.getFullYear(), mo = m.getMonth(), first = new Date(y, mo, 1).getDay(), dim = new Date(y, mo + 1, 0).getDate()
  const mm = {}, ids = {}
  rows.forEach(r => { if (r.kind === 'entry' && r.data.mood) mm[r.data.date] = r.data.mood })
  rows.forEach(r => { if (r.kind === 'mood') { mm[r.data.date] = r.data.mood; ids[r.data.date] = r.id } })
  const clear = k => { if (ids[k]) remove(ids[k]); const er = rows.find(r => r.kind === 'entry' && r.data.date === k && r.data.mood); if (er) save('entry', { ...er.data, mood: '' }, er.id) }
  const picker = k => <div className="chips center">{MOODS.map(e => <motion.button key={e} className="moodb" whileTap={{ scale: 1.35, rotate: 12 }} style={{ fontSize: 28, outline: mm[k] === e ? '3px solid var(--acc)' : 'none' }} onClick={() => save('mood', { date: k, mood: e }, ids[k])}>{e}</motion.button>)}{mm[k] && <button className="ghost" onClick={() => clear(k)}>✕ Remove mood</button>}</div>
  const ym = `${y}-${String(mo + 1).padStart(2, '0')}`, count = (pre, e) => Object.entries(mm).filter(([k, v]) => k.startsWith(pre) && v === e).length
  return <section className="card"><h2>😊 How do you feel today?</h2>{picker(day())}
    <div className="row2" style={{ marginTop: 18 }}><button className="ghost" onClick={() => setM(new Date(y, mo - 1, 1))}>◀</button><h2 style={{ margin: 0 }}>{m.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</h2><button className="ghost" onClick={() => setM(new Date(y, mo + 1, 1))}>▶</button></div>
    <div className="cal">{'SMTWTFS'.split('').map((d, i) => <b key={i}>{d}</b>)}{Array.from({ length: first }, (_, i) => <i key={'b' + i} />)}{Array.from({ length: dim }, (_, i) => { const k = day(new Date(y, mo, i + 1)); return <motion.button key={k} whileTap={{ scale: 1.3 }} className={'cd' + (k === day() ? ' now' : '') + (k === pick ? ' sel' : '')} onClick={() => setPick(k)}><small>{i + 1}</small>{mm[k] && <em className="mj">{mm[k]}</em>}</motion.button> })}</div>
    <p><small>Mood for {pick} (tap an emoji to set, or remove it):</small></p>{picker(pick)}
    <p className="center">This month: {MOODS.map(e => `${e} ${count(ym, e)}`).join('  ')}</p><p className="center">This year: {MOODS.map(e => `${e} ${count(String(y), e)}`).join('  ')}</p></section>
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
  return <section className="card"><h2>🗓️ My week</h2><div className="scroll"><div className="week">{ds.map(d => { const k = day(d), t = rows.filter(r => ['task', 'event', 'plan', 'trip'].includes(r.kind) && r.data.date === k); return <div key={k} className="wd"><b>{d.toLocaleDateString('en-IN', { weekday: 'short' })}</b><small>{d.getDate()}</small>{t.map(r => <span key={r.id} className={r.data.done ? 'chip done' : 'chip'}>{r.data.title}</span>)}</div> })}</div></div></section>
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
  const [mode, setMode] = useState('Log in'), [email, setEmail] = useState(''), [password, setPw] = useState(''), [nm, setNm] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [show, setShow] = useState(false), [keep, setKeep] = useState(false)
  const go = async ev => {
    ev.preventDefault(); setBusy(true); setMsg('')
    const id = email.trim().toLowerCase(), users = LS('lp:users') || {}
    if (mode === 'Forgot password') setMsg('Passwords cannot be emailed without a server. Create a new account, then use Settings → Import backup.')
    else if (mode === 'Sign up') {
      if (users[id]) setMsg('That email already has an account on this device. Try logging in.')
      else { const salt = crypto.randomUUID(); users[id] = { salt, hash: await hash(password, salt), name: nm.trim() }; put('lp:users', users); onLogin(id, keep) }
    } else if (!users[id] || users[id].hash !== await hash(password, users[id].salt)) setMsg('Wrong email or password.')
    else onLogin(id, keep)
    setBusy(false)
  }
  const fl = [['🌸', 8, 10, 0], ['✨', 82, 8, 1], ['💧', 12, 78, 2], ['🌷', 86, 70, .5], ['📔', 70, 88, 1.5], ['☁️', 20, 28, 2.5], ['🌼', 90, 38, 3]]
  return <div className="authwrap">
    {fl.map(([e, x, y, d], i) => <span key={i} className="fl" style={{ left: x + '%', top: y + '%', animationDelay: d + 's' }}>{e}</span>)}
    <motion.form className="authcard" onSubmit={go} initial={{ opacity: 0, y: 30, scale: .96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 16 }}>
      <motion.div className="logo" animate={{ y: [0, -8, 0], rotate: [0, 6, -6, 0] }} transition={{ repeat: Infinity, duration: 3.5 }}>🌸</motion.div>
      <h1>Life Planner</h1><p className="tagline">{mode === 'Sign up' ? 'Create your private planner' : mode === 'Forgot password' ? 'Forgot your password?' : 'Welcome back! Plan, track and bloom ✨'}</p>
      {mode !== 'Forgot password' && <div className="segs">{['Log in', 'Sign up'].map(x => <button type="button" key={x} className={'seg' + (mode === x ? ' on' : '')} onClick={() => { setMode(x); setMsg('') }}>{mode === x && <motion.span layoutId="seg" className="segpill" />}<em>{x}</em></button>)}</div>}
      {mode === 'Sign up' && <label>Your name<input required value={nm} onChange={e => setNm(e.target.value)} placeholder="Anisha" autoComplete="name" /></label>}
      <label>Email<input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" /></label>
      {mode !== 'Forgot password' && <label>Password<span className="pw"><input type={show ? 'text' : 'password'} required minLength="6" value={password} onChange={e => setPw(e.target.value)} placeholder="At least 6 characters" autoComplete={mode === 'Sign up' ? 'new-password' : 'current-password'} /><button type="button" className="ghost" onClick={() => setShow(!show)} aria-label="Show or hide password">{show ? '🙈' : '👁️'}</button></span></label>}
      {mode !== 'Forgot password' && <label className="keep"><input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)} /> Keep me signed in on this phone</label>}
      <motion.button whileTap={{ scale: .96 }} className="go" disabled={busy}>{busy ? 'Please wait…' : mode === 'Forgot password' ? 'Show help' : mode === 'Sign up' ? 'Create my planner 🌷' : 'Log in 🌸'}</motion.button>
      {msg && <motion.p role="status" className="amsg" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>{msg}</motion.p>}
      <button type="button" className="ghost" onClick={() => { setMode(mode === 'Forgot password' ? 'Log in' : 'Forgot password'); setMsg('') }}>{mode === 'Forgot password' ? '← Back to log in' : 'Forgot password?'}</button>
    </motion.form></div>
}

export default function App() {
  const [user, setUser] = useState(() => { try { return JSON.parse(sessionStorage.getItem('lp:session')) || (localStorage.getItem('lp:keep') ? LS('lp:session') : null) } catch { return null } })
  const [boom, setBoom] = useState(0), [rows, setRows] = useState([]), [tab, setTab] = useState('Today'), [error, setError] = useState(''), [name, setName] = useState('')
  const [menu, setMenu] = useState(false)
  const [prefs, setPrefsRaw] = useState(() => ({ theme: 'pink', dark: false, accent: '', bg: 'soft', ...(LS('lp:prefs') || {}) }))
  const setPrefs = p => setPrefsRaw(o => { const n = { ...o, ...p }; put('lp:prefs', n); return n })
  const ref = useRef([])
  useEffect(() => { const e = document.documentElement; e.dataset.theme = prefs.theme; e.dataset.mode = prefs.dark ? 'dark' : 'light'; e.dataset.bg = prefs.bg; if (prefs.accent) e.style.setProperty('--acc', prefs.accent); else e.style.removeProperty('--acc') }, [prefs])
  useEffect(() => { ref.current = (user && LS('lp:data:' + user)) || []; setRows(ref.current); setName(user ? (LS('lp:users') || {})[user]?.name || '' : '') }, [user])
  const commit = fn => { ref.current = fn(ref.current); setRows(ref.current); try { put('lp:data:' + user, ref.current); setError('') } catch { setError('Browser storage is full or blocked.') } }
  const save = async (kind, data, id) => {
    commit(r => id ? r.map(x => x.id === id ? { ...x, data } : x) : [...r, { id: crypto.randomUUID(), kind, data }]); return true
  }
  const remove = async id => commit(r => r.filter(x => x.id !== id))
  const celebrate = () => setBoom(b => b + 1)
  const login = (id, keep) => { sessionStorage.setItem('lp:session', JSON.stringify(id)); if (keep) { put('lp:session', id); localStorage.setItem('lp:keep', '1') } else { localStorage.removeItem('lp:session'); localStorage.removeItem('lp:keep') } setUser(id) }
  const logout = () => { sessionStorage.removeItem('lp:session'); localStorage.removeItem('lp:session'); localStorage.removeItem('lp:keep'); setUser(null) }
  const saveName = () => { const u = LS('lp:users'); u[user].name = name; put('lp:users', u) }
  const exportData = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(ref.current)])); a.download = 'life-planner-backup.json'; a.click() }
  const importData = async f => { try { const d = JSON.parse(await f.text()); if (!Array.isArray(d)) throw 0; commit(() => d) } catch { setError('That file is not a Life Planner backup.') } }
  const loading = false
  if (!user) return <Auth onLogin={login} />
  const today = rows.filter(r => r.kind === 'task' && r.data.date === day()), done = today.filter(r => r.data.done).length
  const h = new Date().getHours()
  return <>
    <Confetti n={boom} />
    <button className="burger" onClick={() => setMenu(true)} aria-label="Open menu"><Menu size={22} /></button>
    {menu && <div className="scrim" onClick={() => setMenu(false)} />}
    <nav className={menu ? 'open' : ''} aria-label="Main"><div className="brand">🌸 Life Planner</div>{NAV.map(([t, I]) => <button key={t} aria-current={t === tab} onClick={() => { setTab(t); setMenu(false) }}>{t === tab && <motion.span layoutId="pill" className="pill" />}<I size={18} /><em>{t}</em></button>)}</nav>
    <main>
      <div className="me" onClick={() => setTab('Settings')}><span>{(name || user)[0].toUpperCase()}</span>{name || user.split('@')[0]}</div>
      <motion.div key={tab} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .3 }}>
      {error && <p className="card" role="alert">{error}</p>}{loading && <p>Loading your planner…</p>}
      {tab === 'Today' ? <motion.header className="hero today" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}><div><h1>{h < 12 ? '🌅' : h < 17 ? '☀️' : '🌙'} Good {h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}{`, ${name || user.split('@')[0]}`}</h1><p>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p><p className="tag">{done} of {today.length} tasks done{today.length > 0 && done === today.length ? ' 🎉' : ''}</p></div><Ring value={today.length ? done / today.length : 0} /></motion.header>
        : <motion.header key={tab} className="hero" style={{ background: 'linear-gradient(135deg,var(--a),var(--b))' }} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}><span className="bob">{META[tab][0]}</span><div><h1>{tab}</h1><p>{META[tab][1]}</p></div></motion.header>}
      {tab === 'Today' && <><Scene done={done} total={today.length} /><TodayExtras rows={rows} save={save} celebrate={celebrate} /><Timeline rows={rows} save={save} /></>}
      {tab === 'Plans' && <Week rows={rows} />}
      {tab === 'Calendar' && <><MonthCalendar rows={rows} /><Cakes rows={rows} /></>}
      {tab === 'Water' && <WaterPage rows={rows} save={save} />}
      {tab === 'Goals' && <Mountain rows={rows} />}
      {tab === 'Money' && <MoneyPage rows={rows} save={save} remove={remove} celebrate={celebrate} />}
      {tab === 'Vision Board' && <Vision rows={rows} save={save} remove={remove} />}
      {tab === 'Review' && <ReviewStats rows={rows} />}
      {tab === 'Self-care' && <><SelfCareProgress rows={rows} /><SleepDial rows={rows} save={save} /><MoodYear rows={rows} save={save} remove={remove} /><StepsHill rows={rows} save={save} /></>}
      {tab === 'Travel' && <Postcards rows={rows} />}
      {tab === 'Habit Tracker' && <HabitTracker rows={rows} save={save} remove={remove} celebrate={celebrate} />}
      {tab === 'Notes' && <><TodayJournal rows={rows} save={save} /><Reading rows={rows} save={save} /><Shelf rows={rows} /></>}
      {tab === 'Wishlist & Dreams' && <WishDreams rows={rows} save={save} remove={remove} celebrate={celebrate} />}
      {(LISTS[tab] || []).map(([k, t, sp]) => <List key={k} kind={k} title={t} spec={sp} rows={rows} save={save} remove={remove} celebrate={celebrate} />)}
      {tab === 'Settings' && <SettingsPage user={user} name={name} setName={setName} saveName={saveName} prefs={prefs} setPrefs={setPrefs} exportData={exportData} importData={importData} logout={logout} rows={rows} />}
      </motion.div>
      <div hidden={tab !== 'Notes'}><Focus rows={rows} save={save} /></div>
    </main></>
}
