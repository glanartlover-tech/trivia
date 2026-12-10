import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync } from 'node:fs'
const DIR = process.env.DATA_DIR || 'data'
mkdirSync(DIR, { recursive: true })
const db = new DatabaseSync(DIR + '/trivia.db')
db.exec('PRAGMA foreign_keys=ON;' + readFileSync(new URL('schema.sql', import.meta.url), 'utf8'))

export const list = () => db.prepare('SELECT * FROM games ORDER BY id DESC').all()
export const remove = id => db.prepare('DELETE FROM games WHERE id=?').run(id)
export function get(id) {
  const g = db.prepare('SELECT * FROM games WHERE id=?').get(id)
  return g && { ...g, questions: db.prepare('SELECT * FROM questions WHERE game_id=? ORDER BY position').all(id)
    .map(q => ({ ...q, options: JSON.parse(q.options) })) }
}
export function save({ id, title, questions }) {
  const valid = title?.trim() && Array.isArray(questions) && questions.every(q => q.text?.trim() &&
    q.options?.length >= 2 && q.options.length <= 8 && q.options.every(o => o.trim()) &&
    q.correct >= -1 && q.correct < q.options.length && q.seconds >= 5 && q.seconds <= 120)
  if (!valid) throw new Error('Add a title, fill every question and option, and use 5-120 seconds.')
  db.exec('BEGIN')
  try {
    if (id) db.prepare('UPDATE games SET title=? WHERE id=?').run(title, id)
    else id = Number(db.prepare('INSERT INTO games (title) VALUES (?)').run(title).lastInsertRowid)
    db.prepare('DELETE FROM questions WHERE game_id=?').run(id)
    const add = db.prepare('INSERT INTO questions (game_id,position,text,image,options,correct,seconds) VALUES (?,?,?,?,?,?,?)')
    questions.forEach((q, i) => add.run(id, i, q.text, q.image || null, JSON.stringify(q.options), q.correct, q.seconds))
    db.exec('COMMIT')
  } catch (e) { db.exec('ROLLBACK'); throw e }
  return get(id)
}
export const getSetting = k => db.prepare('SELECT value FROM settings WHERE key=?').get(k)?.value ?? null
export const setSetting = (k, v) => db.prepare('INSERT INTO settings (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, v)
const norm = p => String(p || '').replace(/\D/g, '').slice(-10)
export const callers = () => db.prepare('SELECT phone, name FROM callers ORDER BY name').all()
export function saveCaller(phone, name) {
  const n = norm(phone), nm = String(name || '').trim().slice(0, 20)
  if (n.length < 10 || !nm) throw new Error('Enter a 10 digit phone number and a name.')
  db.prepare('INSERT INTO callers (phone,name) VALUES (?,?) ON CONFLICT(phone) DO UPDATE SET name=excluded.name').run(n, nm)
}
export const removeCaller = p => db.prepare('DELETE FROM callers WHERE phone=?').run(norm(p))
export const callerName = p => db.prepare('SELECT name FROM callers WHERE phone=?').get(norm(p))?.name ?? null
