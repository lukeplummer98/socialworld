/**
 * DommeWorld — Authoritative Game Server
 * 
 * Handles: WebSocket connections, room management, state sync,
 * world persistence, chat, emotes, and static file serving.
 */

const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const path = require('path');
const compression = require('compression');
const { RoomManager } = require('./rooms');
const { Database } = require('./database');
const { handleConnection } = require('./network');

// ── Config ────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
const TICK_RATE = 20; // server ticks per second (50ms)
const IS_PROD = process.env.NODE_ENV === 'production';

// ── Database ──────────────────────────────────────────────
const db = new Database(path.join(__dirname, '..', 'data', 'world.db'));
db.init();

// ── Room Manager ──────────────────────────────────────────
const roomManager = new RoomManager(db);

// ── Express + HTTP ────────────────────────────────────────
const app = express();
app.use(compression());

if (IS_PROD) {
  app.use(express.static(path.join(__dirname, '..', 'client', 'dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'client', 'dist', 'index.html'));
  });
}

// Health check
app.get('/api/health', (req, res) => {
  const rooms = roomManager.getRoomList();
  res.json({ status: 'ok', rooms, uptime: process.uptime() });
});

// Room list
app.get('/api/rooms', (req, res) => {
  res.json(roomManager.getRoomList());
});

const server = http.createServer(app);

// ── WebSocket Server ──────────────────────────────────────
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws, req) => {
  handleConnection(ws, req, roomManager);
});

// ── Game Loop ─────────────────────────────────────────────
let lastTick = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = (now - lastTick) / 1000;
  lastTick = now;
  roomManager.tick(dt);
}, 1000 / TICK_RATE);

// ── Start ─────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`\n🌍 DommeWorld server running on http://localhost:${PORT}`);
  console.log(`   WebSocket endpoint: ws://localhost:${PORT}/ws`);
  console.log(`   Tick rate: ${TICK_RATE} Hz`);
  console.log(`   Mode: ${IS_PROD ? 'PRODUCTION' : 'DEVELOPMENT'}\n`);
});
