# Abyssal Sync

A clinic queue that moves in real time on every screen.

[![Abyssal Sync reception console](docs/preview.jpg)](https://abyssal-sync.vercel.app)

**Live:** https://abyssal-sync.vercel.app

Open the [reception console](https://abyssal-sync.vercel.app/receptionist.html) and the [waiting room](https://abyssal-sync.vercel.app/waiting-room.html) side by side, add a patient, and watch both change together.

## What it does
- The receptionist adds patients, calls the next token and sets the average consultation time.
- The waiting room shows the token being served and the estimated wait, without a refresh.
- If MongoDB is not running, the queue carries on in memory.

## How it works
Every screen joins a clinic room over Socket.IO. A change goes to the server, the server updates the queue, and the new state is sent to everyone in that room.

| Part | Built with |
|---|---|
| Server | Node.js, Express, Socket.IO |
| Storage | MongoDB through Mongoose, or memory |
| Screens | HTML, CSS and JavaScript in `public/` |

## Run it
```bash
npm install
npm start
```
Open http://localhost:5000. MongoDB is optional. To use one that is not on your computer, set `MONGODB_URI`.

## Good to know
The live demo has no database, so everyone shares one queue and it clears when the server restarts. There is no login.
