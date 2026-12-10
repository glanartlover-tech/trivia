import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { socket, ask, colors } from './socket'

export function useRoom(code) {
  const [s, set] = useState(null)
  useEffect(() => {
    if (!code) return
    const got = x => x.code === code && set({ ...x, deadline: Date.now() + x.msLeft })
    const watch = () => ask('watch', { code }).then(r => got(r.state)).catch(() => set(null))
    socket.on('state', got); socket.on('connect', watch); watch()
    return () => { socket.off('state', got); socket.off('connect', watch) }
  }, [code])
  return s?.code === code ? s : null
}
export default function Host() {
  const { roomCode } = useParams(), s = useRoom(roomCode)
  const [now, tick] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => tick(Date.now()), 200); return () => clearInterval(t) }, [])
  if (!s) return <p className="p-10 text-3xl">Waiting for room {roomCode}</p>
  const q = s.question, reveal = s.phase === 'reveal'
  const names = list => list.map(p => <span key={p.name} className={`rounded-full px-4 py-1 text-xl ${p.online ? 'bg-white/15' : 'bg-rose-600'}`}>{p.online ? '' : '⚠ '}{p.name}</span>)
  return <main className="min-h-screen p-8 pb-24 text-center space-y-6">
    {s.phase === 'lobby' && <div className={s.welcome ? 'flex items-center justify-center gap-10' : 'space-y-6'}>
      {s.welcome && <img src={s.welcome} alt="" className="h-[86vh] aspect-[8.5/11] object-contain bg-white rounded-xl shrink-0" />}
      <div className="space-y-6 max-w-xl">
        <h1 className="text-4xl">{s.title}</h1>
        <p className="text-2xl">Join at {location.host}/join{s.number ? `, or call ${s.number}` : ''}</p>
        <p className={`${s.welcome ? 'text-8xl' : 'text-[12vw]'} font-extrabold text-amber-300 leading-none`}>{s.code}</p>
        <div className="flex flex-wrap justify-center gap-3">{names(s.players)}</div>
      </div></div>}
    {s.phase === 'ready' && <h1 className="text-7xl font-extrabold pt-40">Get ready for question {s.index + 1}</h1>}
    {q && <>
      <div className="flex justify-between text-2xl"><span>Room {s.code}{s.number ? `, call ${s.number}` : ''}</span><span>Question {s.index + 1} of {s.total}</span></div>
      <h1 className="text-5xl font-extrabold">{q.text}</h1>
      {q.image && <img src={q.image} alt="" className="mx-auto max-h-[35vh] rounded-2xl" />}
      {!reveal && <p className="text-4xl"><b className="text-7xl text-amber-300">{s.paused ? Math.ceil(s.msLeft / 1000) : Math.max(0, Math.ceil((s.deadline - now) / 1000))}</b>{s.paused && ' ⏸ Paused'} {s.locked} of {s.players.length} locked in</p>}
      <div className="grid grid-cols-2 gap-4">{q.options.map((o, i) =>
        <div key={i} className={`${colors[i]} rounded-2xl p-5 text-3xl font-bold ${reveal && q.correct >= 0 && i !== q.correct ? 'opacity-50' : ''} ${reveal && i === q.correct ? 'ring-8 ring-white' : ''}`}>
          {i + 1}. {o} {reveal && i === q.correct && '✓'}{reveal && q.correct < 0 && `(${s.players.filter(p => p.choice === i).length} votes)`}
          {reveal && <div className="mt-3 flex flex-wrap justify-center gap-2">{names(s.players.filter(p => p.choice === i))}</div>}
        </div>)}</div>
            {reveal && s.players.some(p => p.choice === null) && <div className="flex flex-wrap justify-center gap-2 text-rose-300">✗ No answer: {names(s.players.filter(p => p.choice === null))}</div>}</>}
    {s.phase === 'leaderboard' && <><h1 className="text-6xl font-extrabold">Leaderboard</h1>
      <ol className="max-w-2xl mx-auto text-3xl space-y-2">{s.players.slice(0, 10).map((p, i) =>
        <li key={p.name} className="flex justify-between bg-white/10 rounded-xl px-6 py-3"><span>{i + 1}. {p.name}</span><b>{p.score}</b></li>)}</ol></>}
    {s.phase === 'final' && <><h1 className="text-6xl font-extrabold">Final podium</h1>
      <div className="flex justify-center items-end gap-4 pt-10">{[1, 0, 2].map(i => s.players[i] &&
        <div key={i} className={`w-64 rounded-t-2xl bg-amber-300 text-slate-900 p-4 text-2xl ${['h-80', 'h-60', 'h-44'][i]}`}>
          <b className="text-5xl">{i + 1}</b><p>{s.players[i].name}</p><p>{s.players[i].score}</p></div>)}</div></>}
    {s.phase !== 'lobby' && <footer className="fixed bottom-0 inset-x-0 flex flex-wrap justify-center gap-2 p-2 bg-black/40 text-sm">{s.players.map(p =>
      <span key={p.pid} className={`rounded-full px-3 py-0.5 ${p.online ? 'bg-white/10' : 'bg-rose-600 font-bold'}`}>{p.online ? '' : '⚠ disconnected: '}{p.done ? '✓ ' : ''}{p.name}</span>)}</footer>}
  </main>
}
