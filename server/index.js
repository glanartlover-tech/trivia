import express from 'express'
import { createServer } from 'node:http'
import { Server } from 'socket.io'
import multer from 'multer'
import { mkdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import * as db from './db.js'
import * as game from './game.js'
import voice from './voice.js'

const DIR = (process.env.DATA_DIR || 'data') + '/uploads'
const KEY = process.env.ADMIN_PASSWORD
if (!KEY) throw new Error('Set ADMIN_PASSWORD in .env')
mkdirSync(DIR, { recursive: true })
const app = express(), http = createServer(app), io = new Server(http)
game.init(io)
app.use('/voice', voice)
app.use('/uploads', express.static(DIR))

const api = express.Router()
api.use((req, res, next) => req.get('x-admin-key') === KEY ? next() : res.status(401).json({ error: 'Wrong password' }), express.json())
api.get('/games', (q, res) => res.json(db.list()))
api.get('/games/:id', (req, res) => res.json(db.get(req.params.id) ?? null))
api.post('/games', (req, res) => res.json(db.save(req.body)))
api.delete('/games/:id', (req, res) => { db.remove(req.params.id); res.json({}) })
const types = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif', 'image/webp': '.webp' }
const upload = multer({ limits: { fileSize: 5e6 }, fileFilter: (r, f, cb) => cb(null, f.mimetype in types),
  storage: multer.diskStorage({ destination: DIR, filename: (r, f, cb) => cb(null, randomUUID() + types[f.mimetype]) }) })
api.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) throw new Error('Use a PNG, JPG, GIF or WebP under 5 MB.')
  res.json({ url: `/uploads/${req.file.filename}` })
})
api.get('/callers', (q, res) => res.json(db.callers()))
api.post('/callers', (req, res) => { db.saveCaller(req.body.phone, req.body.name); res.json({}) })
api.delete('/callers/:phone', (req, res) => { db.removeCaller(req.params.phone); res.json({}) })
api.post('/welcome', (req, res) => {
  const url = req.body.url || null
  if (url && !/^\/uploads\/[\w.-]+$/.test(url)) throw new Error('Bad image')
  db.setSetting('welcome', url); game.setWelcome(url); res.json({})
})
api.use((err, req, res, next) => res.status(400).json({ error: err.message }))
app.use('/api', api)
app.use(express.static('dist'))
app.get('/{*any}', (q, res) => res.sendFile(path.resolve('dist/index.html')))

io.on('connection', s => {
  s.on('disconnect', () => {
    const r = game.rooms.get(s.data.code)
    if (r && !io.sockets.adapter.rooms.get(`${r.code}:${s.data.id}`)?.size) game.setOnline(r, s.data.id, false)
  })
  const on = (name, fn) => s.on(name, (data, cb) => {
    const reply = typeof cb === 'function' ? cb : () => {}
    try { reply(fn(data ?? {}) ?? {}) } catch (e) { reply({ error: e.message }) }
  })
  const room = code => { const r = game.rooms.get(String(code)); if (!r) throw new Error('Room not found.'); return r }
  const admin = key => { if (key !== KEY) throw new Error('Wrong password') }
  on('watch', ({ code }) => { const r = room(code); s.join(r.code); return { state: game.view(r) } })
  on('join', ({ code, name, token }) => {
    const r = room(code), clean = String(name ?? '').trim().slice(0, 20)
    if (!clean || !/^[\w-]{8,60}$/.test(token)) throw new Error('Enter your name.')
    Object.assign(s.data, { code: r.code, id: token })
    s.join(`${r.code}:${token}`)
    const p = game.addPlayer(r, token, clean)
    return { you: game.you(r, p) }
  })
  on('answer', ({ choice }) => { if (!game.answer(room(s.data.code), s.data.id, choice)) throw new Error('Too late.') })
  on('launch', ({ key, gameId }) => { admin(key); return { code: game.launch(db.get(gameId)) } })
  on('control', ({ key, code, action }) => { admin(key); game.control(room(code), action) })
  on('rename', ({ key, code, pid, name }) => { admin(key); if (!game.rename(room(code), pid, name)) throw new Error('Could not rename') })
  on('savecaller', ({ key, code, pid }) => {
    admin(key)
    const p = [...room(code).players.values()].find(x => x.pid === pid)
    if (!p?.from) throw new Error('Only callers can be saved.')
    db.saveCaller(p.from, p.name)
  })
  on('kick', ({ key, code, pid }) => { admin(key); game.kick(room(code), pid) })
})
http.listen(process.env.PORT || 3001, () => console.log('Server ready'))
