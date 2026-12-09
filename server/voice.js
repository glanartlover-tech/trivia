import express from 'express'
import twilio from 'twilio'
import { rooms, addPlayer, answer } from './game.js'

const router = express.Router()
router.use(express.urlencoded({ extended: false }),
  twilio.webhook({ validate: process.env.SKIP_TWILIO_CHECK !== '1', url: undefined,
    host: new URL(process.env.PUBLIC_URL || 'http://localhost').host, protocol: 'https' }))
const send = (res, v) => res.type('text/xml').send(v.toString().replace(/(["'>])\/voice\//g, `$1${process.env.PUBLIC_URL}/voice/`))
router.use((req, res, next) => { console.log('VOICE', req.method, req.originalUrl, JSON.stringify(req.body)); next() })

router.post('/incoming', (req, res) => {
  const v = new twilio.twiml.VoiceResponse()
  v.gather({ numDigits: 4, action: '/voice/join-room', timeout: 10 }).say('Welcome to trivia. Enter the four digit room code.')
  v.redirect('/voice/incoming')
  send(res, v)
})
router.post('/join-room', (req, res) => {
  const v = new twilio.twiml.VoiceResponse(), r = rooms.get(req.body.Digits)
  if (!r) { v.say('Room not found.'); v.redirect('/voice/incoming'); return send(res, v) }
  const p = addPlayer(r, req.body.CallSid, `Caller ${(req.body.From || '').slice(-4) || '????'}`, true)
  v.say(`You are in, ${p.name}. Watch the main screen.`)
  v.redirect(`/voice/submit-answer?code=${r.code}`)
  send(res, v)
})
// Long-polling loop: each keypress or 3 second timeout comes back here.
router.post('/submit-answer', (req, res) => {
  const v = new twilio.twiml.VoiceResponse(), r = rooms.get(req.query.code), p = r?.players.get(req.body.CallSid)
  if (!p) { v.say('This game has ended. Goodbye.'); v.hangup(); return send(res, v) }
  let msg = ''
  if (req.body.Digits && answer(r, p.id, Number(req.body.Digits) - 1)) msg = 'Answer locked in. '
  const key = `${r.i}-${r.phase}`
  if (key !== req.query.said) {
    if (r.phase === 'question' && p.choice === null) msg += `Question ${r.i + 1}. Press 1 to ${r.game.questions[r.i].options.length}.`
    if (r.phase === 'reveal') msg += `${r.game.questions[r.i].correct < 0 ? 'Votes are in.' : p.choice === r.game.questions[r.i].correct ? 'Correct!' : 'Wrong.'} You have ${p.score} points.`
    if (r.phase === 'final') msg += `Game over. You scored ${p.score}. Goodbye.`
  }
  const url = `/voice/submit-answer?code=${r.code}&said=${key}`
  const g = v.gather({ numDigits: 1, timeout: 3, action: url, actionOnEmptyResult: true })
  if (msg) g.say(msg)
  if (r.phase === 'final') v.hangup()
  send(res, v)
})
export default router
