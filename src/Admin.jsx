import { useEffect, useState } from 'react'
import { ask } from './socket'
import { useRoom } from './Host'

const blank = () => ({ text: '', image: null, options: ['', ''], correct: 0, seconds: 20 })
export default function Admin() {
  const [key, setKey] = useState(sessionStorage.adminKey || ''), [games, setGames] = useState(null)
  const [g, setG] = useState(null), [msg, setMsg] = useState(''), [code, setCode] = useState('1234')
  const [callers, setCallers] = useState([]), [cp, setCp] = useState(''), [cn, setCn] = useState('')
  const room = useRoom(code)
  const api = async (url, opt = {}) => {
    const r = await fetch('/api' + url, { ...opt, headers: { 'x-admin-key': key, ...opt.headers } }), d = await r.json()
    if (!r.ok) throw new Error(d.error)
    return d
  }
  const run = fn => async (...a) => { try { setMsg(''); await fn(...a) } catch (e) { setMsg(e.message) } }
  const saveCaller = run(async (phone, name) => {
    await api('/callers', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, name }) })
    setCallers(await api('/callers')); setCp(''); setCn('')
  })
  const removeCaller = run(async phone => { await api('/callers/' + phone, { method: 'DELETE' }); setCallers(await api('/callers')) })
  const load = run(async () => { setGames(await api('/games')); setCallers(await api('/callers')); sessionStorage.adminKey = key })
  useEffect(() => { if (key) load() }, [])
  const save = run(async () => {
    setG(await api('/games', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(g) }))
    await load(); setMsg('Saved')
  })
  const edit = (i, patch) => setG(g => ({ ...g, questions: g.questions.map((q, j) => j === i ? { ...q, ...patch } : q) }))
  const upload = run(async (i, file) => {
    const body = new FormData(); body.append('image', file)
    edit(i, { image: (await api('/upload', { method: 'POST', body })).url })
  })
  const launch = run(async id => {
    const r = await ask('launch', { key, gameId: id })
    setCode(sessionStorage.room = r.code)
  })
  const setWelcome = run(async file => {
    const body = new FormData(); body.append('image', file)
    const { url } = await api('/upload', { method: 'POST', body })
    await api('/welcome', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) })
  })
  const noWelcome = run(() => api('/welcome', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }))
  const all = ['lobby', 'ready', 'question', 'reveal', 'leaderboard', 'final']
  const can = { start: ['lobby', 'ready'], pause: ['question'], resume: ['question'], less: ['question'], more: ['question'], reveal: ['question'], leaderboard: ['reveal'], next: ['question', 'reveal', 'leaderboard'], clear: all }
  const labels = { start: 'Start Question', pause: 'Pause', resume: 'Resume', less: '-10s', more: '+10s', reveal: 'Reveal Answer', leaderboard: 'Show Leaderboard', next: 'Next / Skip Question', clear: 'Reset players' }

  if (!games) return <main className="p-8 flex gap-2"><input type="password" placeholder="Admin password" value={key} onChange={e => setKey(e.target.value)} /><button onClick={load}>Sign in</button><p>{msg}</p></main>
  return <main className="max-w-3xl mx-auto p-6 space-y-5">
    <p role="status" className="text-amber-300">{msg}</p>
    {room && <section className="bg-white/10 rounded-2xl p-4 space-y-3">
      <p>Room {room.code}, {room.phase}, {room.players.length} players. <a className="underline" href={`/host/${room.code}`} target="_blank">Open presentation screen</a></p>
      <div className="flex flex-wrap gap-2">{Object.keys(can).map(a =>
        <button key={a} disabled={!can[a].includes(room.phase) || (a === 'pause' && room.paused) || (a === 'resume' && !room.paused)} onClick={run(() => a !== 'clear' || confirm('Remove all players from the room?') ? ask('control', { key, code, action: a }) : null)}>{labels[a]}</button>)}</div>
      <div className="space-y-1">
        <p className="font-bold">Participants ({room.players.length}). Edit a name and press Enter to rename.</p>
        {room.players.map(p => <div key={p.pid + p.name} className="flex gap-2 items-center">
          <span>{p.online ? (p.phone ? '📞' : '📱') : '⚠️ offline'}</span>
          <input className="grow" defaultValue={p.name} onKeyDown={e => e.key === 'Enter' && e.target.blur()}
            onBlur={e => { const v = e.target.value.trim(); if (v && v !== p.name) run(() => ask('rename', { key, code, pid: p.pid, name: v }))() }} />
          <span>{p.score}</span>
          {p.phone && <button onClick={run(async () => { await ask('savecaller', { key, code, pid: p.pid }); setCallers(await api('/callers')) })}>Save number</button>}
          <button onClick={run(() => ask('kick', { key, code, pid: p.pid }))}>Remove</button>
        </div>)}
      </div>
    </section>}
    <section className="bg-white/10 rounded-2xl p-4 space-y-2">
      <h2 className="font-bold">Welcome screen (shown on the projector before the game starts)</h2>
      <p className="text-sm">Use a portrait image, 8.5 x 11 inches (for example 1700 x 2200 pixels), with the rules written large.</p>
      {room?.welcome && <img src={room.welcome} alt="" className="h-28" />}
      <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={e => e.target.files[0] && setWelcome(e.target.files[0])} />
      {room?.welcome && <button onClick={noWelcome}>Remove welcome image</button>}
    </section>
    <section className="bg-white/10 rounded-2xl p-4 space-y-2">
      <h2 className="font-bold">Saved caller names (a number that calls in gets this name automatically)</h2>
      {callers.map(c => <div key={c.phone} className="flex gap-2 items-center"><span className="grow">{c.phone} is {c.name}</span><button onClick={() => removeCaller(c.phone)}>Remove</button></div>)}
      <div className="flex gap-2 flex-wrap"><input placeholder="Phone number" value={cp} onChange={e => setCp(e.target.value)} /><input placeholder="Name" value={cn} onChange={e => setCn(e.target.value)} /><button onClick={() => saveCaller(cp, cn)}>Save</button></div>
    </section>
    <h1 className="text-3xl font-extrabold">Your games</h1>
    {games.map(x => <div key={x.id} className="flex gap-2 items-center">
      <span className="grow">{x.title}</span>
      <button onClick={() => launch(x.id)}>Launch Game</button>
      <button onClick={run(async () => setG(await api('/games/' + x.id)))}>Edit</button>
      <button onClick={run(async () => { if (confirm('Delete this game?')) { await api('/games/' + x.id, { method: 'DELETE' }); if (g?.id === x.id) setG(null); await load() } })}>Delete</button>
    </div>)}
    <button onClick={() => setG({ title: '', questions: [blank()] })}>New game</button>
    {g && <section className="space-y-4">
      <input className="w-full" placeholder="Game title" value={g.title} onChange={e => setG({ ...g, title: e.target.value })} />
      {g.questions.map((q, i) => <fieldset key={i} className="bg-white/10 rounded-2xl p-4 space-y-2">
        <input className="w-full" placeholder={`Question ${i + 1}`} value={q.text} onChange={e => edit(i, { text: e.target.value })} />
        <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={e => e.target.files[0] && upload(i, e.target.files[0])} />
        {q.image && <div><img src={q.image} alt="" className="h-28" /><button onClick={() => edit(i, { image: null })}>Remove image</button></div>}
        <label className="flex gap-2"><input type="checkbox" checked={q.correct < 0} onChange={e => edit(i, { correct: e.target.checked ? -1 : 0 })} />Vote question (no correct answer)</label>
        {q.options.map((o, j) => <label key={j} className="flex gap-2 items-center">
          <input type="radio" checked={q.correct === j} onChange={() => edit(i, { correct: j })} />{j + 1}
          <input className="grow" value={o} placeholder="Option (select the circle if correct)" onChange={e => edit(i, { options: q.options.map((x, k) => k === j ? e.target.value : x) })} />
        </label>)}
        <div className="flex gap-2 flex-wrap items-center">
          <button disabled={q.options.length > 7} onClick={() => edit(i, { options: [...q.options, ''] })}>Add option</button>
          <button disabled={q.options.length < 3} onClick={() => edit(i, { options: q.options.slice(0, -1), correct: Math.min(q.correct, q.options.length - 2) })}>Remove option</button>
          <input type="number" min={5} max={120} value={q.seconds} onChange={e => edit(i, { seconds: Number(e.target.value) })} /> seconds
          <button onClick={() => setG({ ...g, questions: g.questions.filter((_, j) => j !== i) })}>Delete question</button>
        </div>
      </fieldset>)}
      <div className="flex gap-2"><button onClick={() => setG({ ...g, questions: [...g.questions, blank()] })}>Add question</button><button onClick={save}>Save game</button></div>
    </section>}
  </main>
}
