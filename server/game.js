// Live state is in memory: one server process, lost on restart.
import { getSetting } from './db.js'
let seq = 0
export const rooms = new Map([['1234', { code: '1234', welcome: getSetting('welcome'), game: { title: 'Waiting for the host', questions: [] }, i: 0, phase: 'lobby', players: new Map(), endsAt: 0 }]])
let io
export const init = x => { io = x }

export function launch(game) {
  if (!game?.questions.length) throw new Error('This game has no questions.')
  const r = rooms.get('1234')
  clearTimeout(r.timer)
  Object.assign(r, { game, i: 0, phase: 'lobby' })
  for (const p of r.players.values()) Object.assign(p, { score: 0, points: 0, choice: null })
  push(r)
  return r.code
}
export function addPlayer(r, id, name, phone = false, from = null) {
  const old = phone && from && [...r.players.values()].find(x => x.from === from && x.id !== id)
  if (old) { r.players.delete(old.id); old.id = id; r.players.set(id, old) }
  if (!r.players.has(id)) {
    if (r.players.size >= 200) throw new Error('Room is full.')
    let n = name, k = 2
    while ([...r.players.values()].some(p => p.name === n)) n = `${name} ${k++}`
    r.players.set(id, { id, pid: ++seq, seen: Date.now(), online: true, name: n, phone, from, score: 0, choice: null, points: 0, at: 0 })
  }
  Object.assign(r.players.get(id), { online: true, seen: Date.now() })
  push(r)
  return r.players.get(id)
}
export function answer(r, id, choice) {
  const p = r.players.get(id), q = r.game.questions[r.i]
  if (!p || r.phase !== 'question' || p.choice !== null || r.paused || Date.now() > r.endsAt ||
      !Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return false
  p.choice = choice; p.left = Math.min(1, (r.endsAt - Date.now()) / (q.seconds * 1000)); push(r)
  return true
}
function reveal(r) {
  clearTimeout(r.timer); r.paused = false
  const q = r.game.questions[r.i]
  for (const p of r.players.values()) {
    const left = Math.max(0, p.left || 0)
    p.points = p.choice === q.correct ? Math.round(500 + 500 * left) : 0
    p.score += p.points
  }
  r.phase = 'reveal'
}
function begin(r) {
    const q = r.game.questions[r.i]
    for (const p of r.players.values()) Object.assign(p, { choice: null, points: 0 })
    r.paused = false; r.phase = 'question'; r.endsAt = Date.now() + q.seconds * 1000
    r.timer = setTimeout(() => { reveal(r); push(r) }, q.seconds * 1000)
}
export function control(r, action) {
  if (action === 'clear') {
    clearTimeout(r.timer)
    for (const p of r.players.values()) io.to(`${r.code}:${p.id}`).emit('reset')
    r.players.clear(); r.phase = 'lobby'; r.i = 0
  } else if (action === 'start' && ['lobby', 'ready'].includes(r.phase) && r.game.questions[r.i]) begin(r)
  else if (action === 'reveal' && r.phase === 'question') reveal(r)
  else if (action === 'pause' && r.phase === 'question' && !r.paused) { clearTimeout(r.timer); r.paused = true; r.left = Math.max(0, r.endsAt - Date.now()) }
  else if (action === 'resume' && r.paused) { r.paused = false; r.endsAt = Date.now() + r.left; r.timer = setTimeout(() => { reveal(r); push(r) }, r.left) }
  else if ((action === 'more' || action === 'less') && r.phase === 'question') {
    const left = Math.max(1000, (r.paused ? r.left : r.endsAt - Date.now()) + (action === 'more' ? 10000 : -10000))
    if (r.paused) r.left = left
    else { clearTimeout(r.timer); r.endsAt = Date.now() + left; r.timer = setTimeout(() => { reveal(r); push(r) }, left) }
  }
  else if (action === 'leaderboard' && r.phase === 'reveal') r.phase = 'leaderboard'
  else if (action === 'next' && ['question', 'reveal', 'leaderboard'].includes(r.phase)) {
    clearTimeout(r.timer); r.paused = false
    if (r.i + 1 < r.game.questions.length) { r.i++; begin(r) } else r.phase = 'final'
  }
  push(r)
}
export function view(r) {
  const q = r.game.questions[r.i], shown = ['question', 'reveal'].includes(r.phase), open = r.phase === 'reveal'
  const players = [...r.players.values()].sort((a, b) => b.score - a.score)
  return {
    code: r.code, welcome: r.welcome, phase: r.phase, index: r.i, total: r.game.questions.length, title: r.game.title,
    number: process.env.CALL_IN_NUMBER, msLeft: r.paused ? r.left : Math.max(0, r.endsAt - Date.now()), paused: !!r.paused,
    locked: players.filter(p => r.phase === 'question' && p.choice !== null).length,
    question: shown ? { text: q.text, image: q.image, options: q.options, correct: open ? q.correct : null } : null,
    players: players.map(p => ({ pid: p.pid, phone: p.phone, online: p.phone ? Date.now() - p.seen < 20000 : p.online !== false, name: p.name, score: p.score, choice: open ? p.choice : null, done: r.phase === 'question' && p.choice !== null }))
  }
}
export function you(r, p) {
  const q = r.game.questions[r.i]
  return { name: p.name, score: p.score, points: p.points, phase: r.phase, count: q?.options.length, vote: q?.correct < 0,
    answered: p.choice !== null, paused: !!r.paused, right: r.phase === 'reveal' ? p.choice === q.correct : null }
}
export function push(r) {
  io.to(r.code).emit('state', view(r))
  for (const p of r.players.values()) if (!p.phone) io.to(`${r.code}:${p.id}`).emit('you', you(r, p))
}
export function setWelcome(url) { const r = rooms.get('1234'); r.welcome = url; push(r) }
export function rename(r, pid, name) {
  const p = [...r.players.values()].find(x => x.pid === pid), clean = String(name ?? '').trim().slice(0, 20)
  if (!p || !clean) return false
  let n = clean, k = 2
  while ([...r.players.values()].some(o => o !== p && o.name === n)) n = `${clean} ${k++}`
  p.name = n; push(r)
  return true
}
export function kick(r, pid) {
  const p = [...r.players.values()].find(x => x.pid === pid)
  if (!p) return
  io.to(`${r.code}:${p.id}`).emit('reset')
  r.players.delete(p.id); push(r)
}
export function setOnline(r, id, on) { const p = r.players.get(id); if (p) { p.online = on; push(r) } }
setInterval(() => { if (io) for (const r of rooms.values()) push(r) }, 5000)
