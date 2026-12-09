# Trivia Night

## Structure
    server/  index.js (API, sockets)  game.js (state, scoring)  voice.js (Twilio)  db.js  schema.sql
    src/     Admin.jsx  Host.jsx  Join.jsx  socket.js  main.jsx  index.css
    data/ and uploads/ are created at runtime

## Run locally (Node 22.13+)
    npm install
    cp .env.example .env     # set ADMIN_PASSWORD
    npm run dev
Open http://localhost:5173/admin. Players use http://YOUR-LAN-IP:5173/join.
Open the presentation screen with that same LAN address so the join text is right.

## Phone dial-in
1. `npm run build && npm start` (serves everything on port 3001).
2. `ngrok http 3001`; put the https URL in PUBLIC_URL, then restart.
3. In .env set TWILIO_AUTH_TOKEN (Twilio console) and CALL_IN_NUMBER.
4. Twilio number > Voice > "A call comes in": Webhook, POST, PUBLIC_URL/voice/incoming
Requests are signature-checked. For local curl tests only, set SKIP_TWILIO_CHECK=1.
Trial accounts only accept limited callers and play a notice first.

## Socket.io events
Client to server: watch {code}, join {code,name,token}, answer {choice},
launch {key,gameId}, control {key,code,action: start|reveal|leaderboard|next}
Server to client: state (public room view), you (one player's view)

## Limits
Room codes are 4 digits so they can be typed on a phone keypad.
Live games are held in memory (a restart ends them); run a single instance.
Games and images are on local disk, so host somewhere with a persistent volume.
Callers hear updates up to about 3 seconds late.
