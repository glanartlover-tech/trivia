import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom'
import Admin from './Admin'
import Host from './Host'
import Join from './Join'
import './index.css'

function Screen() {
  const [code, setCode] = useState('')
  const go = useNavigate()
  return <main className="min-h-screen flex flex-col items-center justify-center gap-4">
    <h1 className="text-4xl font-extrabold">Projector screen</h1>
    <input inputMode="numeric" maxLength={4} placeholder="Room code" value={code} onChange={e => setCode(e.target.value.trim())} />
    <button disabled={code.length !== 4} onClick={() => go('/host/' + code)}>Show game</button>
  </main>
}

createRoot(document.getElementById('root')).render(<BrowserRouter><Routes>
  <Route path="/admin" element={<Admin />} />
  <Route path="/screen" element={<Screen />} />
  <Route path="/host/:roomCode" element={<Host />} />
  <Route path="*" element={<Join />} />
</Routes></BrowserRouter>)
