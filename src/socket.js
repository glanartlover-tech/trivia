import { io } from 'socket.io-client'
export const socket = io()
export const ask = (event, data) => new Promise((ok, no) =>
  socket.timeout(5000).emit(event, data, (err, r) => err || r.error ? no(new Error(r?.error || 'No connection')) : ok(r)))
export const colors = ['bg-rose-500', 'bg-sky-500', 'bg-amber-500', 'bg-emerald-500', 'bg-violet-500', 'bg-orange-500', 'bg-teal-500', 'bg-pink-500']
