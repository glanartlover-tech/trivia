import { useEffect, useState } from 'react'
import { socket, ask, colors } from './socket'

const token = localStorage.token ||= Math.random().toString(36).slice(2) + Date.now().toString(36)
export default function Join() {
  const [name, setName] = useState(localStorage.name || ''), [me, setMe] = useState(null), [error, setError] = useState('')
  const join = n => ask('join', { code: '1234', name: n, token })
    .then(r => { localStorage.name = n; setMe(r.you); setError('') }).catch(e => setError(e.message))
  useEffect(() => {
    const back = () => localStorage.name && join(localStorage.name)
    const gone = () => { delete localStorage.name; setMe(null); setName('') }
    socket.on('you', setMe); socket.on('connect', back); socket.on('reset', gone); back()
    return () => { socket.off('you', setMe); socket.off('connect', back); socket.off('reset', gone) }
  }, [])
  const pick = i => ask('answer', { choice: i }).catch(e => setError(e.message))
  const big = t => <h1 className="text-4xl font-extrabold text-center">{t}</h1>
  return <main className="min-h-dvh max-w-md mx-auto p-5 flex flex-col justify-center gap-4">
    {!me ? <>
      {big('Join the game')}
      <input maxLength={20} placeholder="Your name" value={name} onChange={e => setName(e.target.value)} />
      <button onClick={() => join(name)}>Join game</button></>
    : me.phase === 'question' && !me.answered && !me.paused ?
      <div className="grid grid-cols-2 gap-3 h-[80dvh]">{Array.from({ length: me.count }, (_, i) =>
        <button key={i} onClick={() => pick(i)} className={`${colors[i]} !text-white text-7xl`}>{i + 1}</button>)}</div>
    : <>
      {big(me.phase === 'question' ? (me.answered ? 'Answer Submitted! Look at the main screen' : 'Paused, hang tight')
        : me.phase === 'reveal' ? (me.vote ? 'Votes are in!' : me.right ? `Correct! +${me.points}` : 'Wrong!')
        : me.phase === 'final' ? 'That’s the game!' : 'Look at the main screen')}
      <p className="text-center text-xl">{me.name}, {me.score} points</p></>}
    <p className="text-center text-rose-300">{error}</p>
  </main>
}
