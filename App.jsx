import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Sun, Target, Heart, Wallet, Users, BookOpen, Feather, Settings } from 'lucide-react'
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer } from 'recharts'

const LS = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const put = (k, v) => localStorage.setItem(k, JSON.stringify(v))
const hash = async (pw, salt) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pw)))].map(b => b.toString(16).padStart(2, '0')).join('')
const day = (d = new Date()) => d.toLocaleDateString('en-CA')
const ICONS = { Today: Sun, Plans: Target, Health: Heart, Money: Wallet, Family: Users, Library: BookOpen, Journal: Feather, Settings }

const META = { Today: ['🌤️', 'Tap to log your day', '#fbe8a6'], Plans: ['🏔️', 'Climb your goals', '#d9e8fb'], Health: ['🍃', 'Feel your best', '#cdeedd'], Money: ['🐷', 'Fill your jars', '#fbe0d6'], Family: ['🎂', 'Love your people', '#f7d9ec'], Library: ['📚', 'Reading now', '#e4dcf8'], Journal: ['🌸', 'Grow a little every day', '#fff1c9'], Settings: ['⚙️', 'Make it yours', '#e6e6e6'] }
const KE = { task: '✅', goal: '🎯', event: '✈️', habit: '🌱', sleep: '🌙', activity: '👟', mood: '😊', money: '💸', jar: '🫙', person: '🎈', book: '📖', resource: '🔖', entry: '📝' }
function Ring({ value }) {
  const r = 46, c = 2 * Math.PI * r
  return <div className="ring"><svg viewBox="0 0 110 110"><circle cx="55" cy="55" r={r} className="track" /><motion.circle cx="55" cy="55" r={r} className="arc" strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value) }} transition={{ duration: 1, ease: 'easeOut' }} /></svg><b>{Math.round(value * 100)}%</b></div>
}
// fields: name, or name:type, or name:option|option
const LISTS = {
  Today: [['task', 'Tasks and timeline', 'title date:date time:time priority:Normal|High']],
  Plans: [['goal', 'Goals', 'title term:Short|Long progress:number'], ['event', 'Trips and events', 'title date:date'], ['habit', 'Habits', 'title']],
  Health: [['sleep', 'Sleep', 'date:date bedtime:time wake:time quality:Good|Okay|Poor'], ['activity', 'Steps and exercise', 'date:date steps:number minutes:number'], ['mood', 'Mood', 'date:date mood:😊|🙂|😐|😔|😤']],
  Money: [['money', 'Transactions', 'title amount:number type:Expense|Income category:Food|Travel|Bills|Shopping|Other date:date'], ['jar', 'Savings jars', 'title goal:number saved:number target:date']],
  Family: [['person', 'Birthdays and anniversaries', 'title date:date occasion:Birthday|Anniversary']],
  Library: [['book', 'Bookshelf', 'title page:number pages:number'], ['resource', 'Saved resources', 'title link:url']],
  Journal: [['entry', 'Journal', 'date:date title mood:😊|🙂|😐|😔|😤 reflection gratitude']]
}
const sleepHours = d => { const m = t => +t.slice(0, 2) * 60 + +t.slice(3); return d.bedtime && d.wake ? (((m(d.wake) - m(d.bedtime) + 1440) % 1440) / 60).toFixed(1) + ' h' : '' }
const daysUntil = s => { const now = new Date(day()), d = new Date(s); d.setUTCFullYear(now.getUTCFullYear()); if (d < now) d.setUTCFullYear(now.getUTCFullYear() + 1); return Math.round((d - now) / 864e5) }

function List({ kind, title, spec, rows, save, remove }) {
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
      {(kind === 'task' || kind === 'habit') && <input type="checkbox" aria-label="Done" checked={kind === 'habit' ? d.doneOn === day() : !!d.done}
        onChange={e => save(kind, kind === 'habit' ? { ...d, doneOn: e.target.checked ? day() : '' } : { ...d, done: e.target.checked }, r.id)} />}
      <div className="grow"><b>{d.title || d.mood || d.date}</b>
        <small>{fields.filter(([n]) => n !== 'title' && d[n]).map(([n]) => `${n}: ${d[n]}`).join(', ')} {kind === 'sleep' && sleepHours(d)} {kind === 'person' && `(in ${daysUntil(d.date)} days)`}</small>
        {(kind === 'goal' || kind === 'book') && <progress value={kind === 'goal' ? +d.progress : +d.page} max={kind === 'goal' ? 100 : +d.pages || 1} />}
        {kind === 'jar' && <Jar d={d} add={v => save(kind, { ...d, saved: Math.max(0, +d.saved + v) }, r.id)} />}
      </div>
      <button className="ghost" onClick={() => { setForm({ ...blank(), ...d }); setId(r.id) }}>Edit</button>
      <button className="ghost" onClick={() => remove(r.id)}>Delete</button>
    </motion.div> })}
  </motion.section>
}

function Jar({ d, add }) {
  const [v, setV] = useState('')
  const pct = Math.min(100, Math.round((+d.saved / +d.goal) * 100) || 0)
  return <div><div className="jar"><motion.div animate={{ height: pct + '%' }} transition={{ type: 'spring', stiffness: 50 }} /><span>{pct >= 100 ? '🎉' : pct + '%'}</span></div>
    <p>₹{+d.saved || 0} saved, ₹{Math.max(0, d.goal - d.saved)} to go</p>
    <div className="chips">{[25, 100, 400].map(n => <button key={n} onClick={() => add(n)}>+₹{n}</button>)}
      <input type="number" min="1" placeholder="Amount" value={v} onChange={e => setV(e.target.value)} />
      <button onClick={() => { add(Math.abs(+v)); setV('') }}>Add</button>
      <button onClick={() => { add(-Math.abs(+v)); setV('') }}>Withdraw</button></div></div>
}

function Water({ rows, save }) {
  const row = rows.find(r => r.kind === 'water' && r.data.date === day())
  const n = row?.data.glasses || 0, goal = 8
  const set = g => save('water', { date: day(), glasses: Math.max(0, g) }, row?.id)
  return <section className="card"><h2>💧 Water</h2><div className="jar bottle"><motion.div animate={{ height: Math.min(100, n / goal * 100) + '%' }} transition={{ type: 'spring', stiffness: 50 }} /><span>{n}/{goal}</span></div>
    <p>{Math.max(0, goal - n)} glasses to go</p><div className="chips"><button onClick={() => set(n + 1)}>Add glass</button><button onClick={() => set(n - 1)}>Remove glass</button></div></section>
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
    <div className="garden">{all.map((r, i) => <motion.span key={r.id} className="sway" initial={{ scale: 0 }} animate={{ scale: 1 }}>{['🌷', '🌸', '🌼', '🌻'][i % 4]}</motion.span>)}</div>
    <p>{week.length * 25} focus minutes in the last 7 days</p></section>
}

function Auth({ onLogin }) {
  const [mode, setMode] = useState('Log in'), [email, setEmail] = useState(''), [password, setPw] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false)
  const go = async ev => {
    ev.preventDefault(); setBusy(true); setMsg('')
    const id = email.trim().toLowerCase(), users = LS('lp:users') || {}
    if (mode === 'Forgot password') setMsg('Passwords cannot be emailed without a server. Create a new account, then use Settings → Import backup.')
    else if (mode === 'Sign up') {
      if (users[id]) setMsg('That email already has an account on this device.')
      else { const salt = crypto.randomUUID(); users[id] = { salt, hash: await hash(password, salt), name: '' }; put('lp:users', users); onLogin(id) }
    } else if (!users[id] || users[id].hash !== await hash(password, users[id].salt)) setMsg('Wrong email or password.')
    else onLogin(id)
    setBusy(false)
  }
  return <main><form className="card auth" onSubmit={go}><h1>Life Planner</h1>
    <input type="email" required placeholder="Email" value={email} onChange={ev => setEmail(ev.target.value)} />
    {mode !== 'Forgot password' && <input type="password" required minLength="6" placeholder="Password" value={password} onChange={ev => setPw(ev.target.value)} />}
    <button disabled={busy}>{busy ? 'Please wait…' : mode}</button><p role="status">{msg}</p>
    {['Log in', 'Sign up', 'Forgot password'].filter(x => x !== mode).map(x => <button type="button" className="ghost" key={x} onClick={() => setMode(x)}>{x}</button>)}
  </form></main>
}

export default function App() {
  const [user, setUser] = useState(LS('lp:session'))
  const [rows, setRows] = useState([]), [tab, setTab] = useState('Today'), [error, setError] = useState(''), [name, setName] = useState('')
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light')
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
    <nav>{Object.entries(ICONS).map(([t, I]) => <button key={t} aria-current={t === tab} onClick={() => setTab(t)}>{t === tab && <motion.span layoutId="pill" className="pill" />}<motion.i whileTap={{ scale: .8 }} animate={{ y: t === tab ? -3 : 0 }}><I size={20} /></motion.i><em>{t}</em></button>)}</nav>
    <main>
      {error && <p className="card" role="alert">{error}</p>}{loading && <p>Loading your planner…</p>}
      {tab === 'Today' ? <motion.header className="hero today" initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}><div><h1>{h < 12 ? '🌅' : h < 17 ? '☀️' : '🌙'} Good {h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'}{name && `, ${name}`}</h1><p>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p><p className="tag">{done} of {today.length} tasks done{today.length > 0 && done === today.length ? ' 🎉' : ''}</p></div><Ring value={today.length ? done / today.length : 0} /></motion.header>
        : <motion.header key={tab} className="hero" style={{ background: META[tab][2] }} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}><span className="bob">{META[tab][0]}</span><div><h1>{tab}</h1><p>{META[tab][1]}</p></div></motion.header>}
      {tab === 'Health' && <Water rows={rows} save={save} />}
      {tab === 'Money' && <Money rows={rows} />}
      <div hidden={tab !== 'Journal'}><Focus rows={rows} save={save} /></div>
      {(LISTS[tab] || []).map(([k, t, s]) => <List key={k} kind={k} title={t} spec={s} rows={rows} save={save} remove={remove} />)}
      {tab === 'Settings' && <section className="card"><h2>Settings</h2><p>{user}</p>
        <label>Your name<input value={name} onChange={e => setName(e.target.value)} /></label>
        <div className="chips"><button onClick={async () => { saveName() }}>Save name</button>
          <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>Use {theme === 'light' ? 'dark' : 'light'} mode</button>
          <button onClick={exportData}>Export backup</button><label className="ghost">Import backup<input type="file" accept=".json" hidden onChange={ev => ev.target.files[0] && importData(ev.target.files[0])} /></label><button onClick={logout}>Log out</button></div></section>}
    </main></>
}
