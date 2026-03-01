# Socialworld

Multiplayer 3D social world — Roblox-style browser game.

## Quick Start

```bash
# Install dependencies
npm install

# Run in development (server + client)
npm run dev

# Server runs on :3000, client dev server on :5173 (proxies to server)
```

## Share with Friends (ngrok)

```bash
# In a separate terminal, expose your server:
npx ngrok http 3000

# Share the generated URL — your friend opens it in their browser
```

## Production Build

```bash
npm run build   # builds client to client/dist/
npm start       # serves everything from :3000
```

## Controls

### Mobile
- **Left side**: Virtual joystick for movement
- **Right side**: Drag to rotate camera
- **Chat**: Type in the chat bar at bottom-left
- **Emotes**: Tap emoji buttons on the right
- **Build**: Tap hammer icon → tap ground to place blocks

### Desktop
- **WASD**: Move
- **Right-click drag**: Rotate camera
- **Scroll**: Zoom
- **Q/E**: Rotate camera left/right
- **Chat**: Click input, type, Enter to send

## Architecture

```
server/
  index.js        — Express + WebSocket server entry
  database.js     — SQLite persistence (rooms, blocks, props, profiles)
  rooms.js        — Room manager, player state, game tick loop
  network.js      — WebSocket message routing & validation

client/
  index.html      — Entry HTML + all CSS
  vite.config.js  — Vite dev server config
  src/
    main.js       — Game boot, main loop
    engine/
      Engine.js   — Three.js scene, rendering, camera, world objects
    avatar/
      AvatarFactory.js — Roblox-style blocky avatar builder
    network/
      NetworkClient.js — WebSocket client, reconnection, message handling
    input/
      InputManager.js  — Touch joystick + camera drag + keyboard
    ui/
      UIManager.js     — Chat, emotes, HUD, build toolbar
    world/
      WorldBuilder.js  — Block placement, deletion, ghost preview
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| 3D Rendering | Three.js |
| Server | Node.js + Express |
| Networking | WebSockets (ws) |
| Database | SQLite (better-sqlite3) |
| Build Tool | Vite |
| Tunnel | ngrok |
