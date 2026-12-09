// Live state is in memory: one server process, lost on restart.
export const rooms = new Map([['1234', { code: '1234', game: { title: 'Waiting for the host', questions: [] }, i: 0, phase: 'lobby', players: new Map(), endsAt: 0 }]])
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
export function addPlayer(r, id, name, phone = false) {
  if (!r.players.has(id)) {
    if (r.players.size >= 200) throw new Error('Room is full.')
    let n = name, k = 2
    while ([...r.players.values()].some(p => p.name === n)) n = `${name} ${k++}`
    r.players.set(id, { id, name: n, phone, score: 0, choice: null, points: 0, at: 0 })
  }
  push(r)
  return r.players.get(id)
}
export function answer(r, id, choice) {
  const p = r.players.get(id), q = r.game.questions[r.i]
  if (!p || r.phase !== 'question' || p.choice !== null || Date.now() > r.endsAt ||
      !Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return false
  p.choice = choice; p.at = Date.now(); push(r)
  return true
}
function reveal(r) {
  clearTimeout(r.timer)
  const q = r.game.questions[r.i]
  for (const p of r.players.values()) {
    const left = Math.max(0, r.endsAt - p.at) / (q.seconds * 1000)
    p.points = p.choice === q.correct ? Math.round(500 + 500 * left) : 0
    p.score += p.points
  }
  r.phase = 'reveal'
}
function begin(r) {
    const q = r.game.questions[r.i]
    for (const p of r.players.values()) Object.assign(p, { choice: null, points: 0 })
    r.phase = 'question'; r.endsAt = Date.now() + q.seconds * 1000
    r.timer = setTimeout(() => { reveal(r); push(r) }, q.seconds * 1000)
}
export function control(r, action) {
  if (action === 'start' && ['lobby', 'ready'].includes(r.phase) && r.game.questions[r.i]) begin(r)
  else if (action === 'reveal' && r.phase === 'question') reveal(r)
  else if (action === 'leaderboard' && r.phase === 'reveal') r.phase = 'leaderboard'
  else if (action === 'next' && ['reveal', 'leaderboard'].includes(r.phase)) {
    if (r.i + 1 < r.game.questions.length) { r.i++; begin(r) } else r.phase = 'final'
  }
  push(r)
}
export function view(r) {
  const q = r.game.questions[r.i], shown = ['question', 'reveal'].includes(r.phase), open = r.phase === 'reveal'
  const players = [...r.players.values()].sort((a, b) => b.score - a.score)
  return {
    code: r.code, phase: r.phase, index: r.i, total: r.game.questions.length, title: r.game.title,
    number: process.env.CALL_IN_NUMBER, msLeft: Math.max(0, r.endsAt - Date.now()),
    locked: players.filter(p => r.phase === 'question' && p.choice !== null).length,
    question: shown ? { text: q.text, image: q.image, options: q.options, correct: open ? q.correct : null } : null,
    players: players.map(p => ({ name: p.name, score: p.score, choice: open ? p.choice : null, done: r.phase === 'question' && p.choice !== null }))
  }
}
export function you(r, p) {
  const q = r.game.questions[r.i]
  return { name: p.name, score: p.score, points: p.points, phase: r.phase, count: q?.options.length, vote: q?.correct < 0,
    answered: p.choice !== null, right: r.phase === 'reveal' ? p.choice === q.correct : null }
}
export function push(r) {
  io.to(r.code).emit('state', view(r))
  for (const p of r.players.values()) if (!p.phone) io.to(`${r.code}:${p.id}`).emit('you', you(r, p))
}
