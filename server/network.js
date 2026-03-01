/**
 * Network handler — WebSocket connection management
 * Handles: authentication, room join/leave, input processing,
 * chat, emotes, world editing commands
 */

const { v4: uuidv4 } = require('uuid');
const { PlayerState } = require('./rooms');

// Message types the client can send
const MSG = {
  JOIN: 'join',
  LEAVE: 'leave',
  INPUT: 'input',
  CHAT: 'chat',
  EMOTE: 'emote',
  PLACE_BLOCK: 'place_block',
  REMOVE_BLOCK: 'remove_block',
  PLACE_PROP: 'place_prop',
  REMOVE_PROP: 'remove_prop',
  AVATAR_UPDATE: 'avatar_update',
  PING: 'ping'
};

function handleConnection(ws, req, roomManager) {
  let playerId = null;
  let currentRoom = null;
  let playerState = null;

  // Rate limiting
  let messageCount = 0;
  const rateLimitInterval = setInterval(() => { messageCount = 0; }, 1000);
  const MAX_MESSAGES_PER_SEC = 30;

  ws.on('message', (raw) => {
    messageCount++;
    if (messageCount > MAX_MESSAGES_PER_SEC) return; // drop excess messages

    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      return; // invalid JSON, ignore
    }

    switch (data.type) {
      case MSG.JOIN:
        handleJoin(data);
        break;
      case MSG.INPUT:
        handleInput(data);
        break;
      case MSG.CHAT:
        handleChat(data);
        break;
      case MSG.EMOTE:
        handleEmote(data);
        break;
      case MSG.PLACE_BLOCK:
        handlePlaceBlock(data);
        break;
      case MSG.REMOVE_BLOCK:
        handleRemoveBlock(data);
        break;
      case MSG.PLACE_PROP:
        handlePlaceProp(data);
        break;
      case MSG.REMOVE_PROP:
        handleRemoveProp(data);
        break;
      case MSG.AVATAR_UPDATE:
        handleAvatarUpdate(data);
        break;
      case MSG.PING:
        send({ type: 'pong', t: Date.now() });
        break;
    }
  });

  ws.on('close', () => {
    clearInterval(rateLimitInterval);
    if (currentRoom && playerId) {
      currentRoom.removePlayer(playerId);
      currentRoom.broadcast({
        type: 'player_left',
        playerId,
        displayName: playerState?.displayName || 'Unknown'
      });
      console.log(`[Net] ${playerState?.displayName || playerId} left ${currentRoom.id}`);
    }
  });

  ws.on('error', () => {
    ws.close();
  });

  // ── Handlers ─────────────────────────────────────────

  function handleJoin(data) {
    playerId = data.playerId || uuidv4();
    const displayName = sanitize(data.displayName || 'Player');
    const roomId = data.roomId || 'lobby';
    const avatarConfig = data.avatarConfig || {};

    currentRoom = roomManager.getOrCreateRoom(roomId);
    playerState = new PlayerState(ws, playerId, displayName, avatarConfig);

    // Set spawn position with slight randomization
    playerState.x = (Math.random() - 0.5) * 10;
    playerState.z = (Math.random() - 0.5) * 10;
    playerState.y = 0;

    currentRoom.addPlayer(playerId, playerState);

    // Send full room snapshot to joining player
    const snapshot = currentRoom.getSnapshot();
    send({
      type: 'joined',
      playerId,
      snapshot
    });

    // Notify others
    currentRoom.broadcast({
      type: 'player_joined',
      player: playerState.toNetworkState()
    }, playerId);

    console.log(`[Net] ${displayName} (${playerId.slice(0, 8)}) joined ${roomId}`);
  }

  function handleInput(data) {
    if (!playerState) return;
    playerState.applyInput(data);
  }

  function handleChat(data) {
    if (!currentRoom || !playerState) return;
    const message = sanitize(data.message || '');
    if (!message) return;

    const entry = currentRoom.addChatMessage(playerId, playerState.displayName, message);
    currentRoom.broadcast({
      type: 'chat',
      ...entry
    });
  }

  function handleEmote(data) {
    if (!playerState || !currentRoom) return;
    const validEmotes = ['wave', 'dance', 'sit', 'clap', 'thumbsup'];
    if (!validEmotes.includes(data.emote)) return;

    playerState.emote = data.emote;
    playerState.animation = data.emote;

    currentRoom.broadcast({
      type: 'emote',
      playerId,
      emote: data.emote
    });
  }

  function handlePlaceBlock(data) {
    if (!currentRoom) return;
    const block = {
      x: Math.round(data.x || 0),
      y: Math.round(data.y || 0),
      z: Math.round(data.z || 0),
      blockType: data.blockType || 'standard',
      color: data.color || '#888888',
      scaleX: data.scaleX || 1,
      scaleY: data.scaleY || 1,
      scaleZ: data.scaleZ || 1
    };

    const stored = currentRoom.addBlock(block, playerId);
    currentRoom.broadcast({
      type: 'block_placed',
      block: stored
    });
  }

  function handleRemoveBlock(data) {
    if (!currentRoom || !data.blockId) return;
    currentRoom.removeBlock(data.blockId);
    currentRoom.broadcast({
      type: 'block_removed',
      blockId: data.blockId
    });
  }

  function handlePlaceProp(data) {
    if (!currentRoom) return;
    const prop = {
      propType: data.propType || 'tree',
      x: data.x || 0, y: data.y || 0, z: data.z || 0,
      rotationY: data.rotationY || 0,
      scale: data.scale || 1,
      metadata: data.metadata || {}
    };

    const stored = currentRoom.addProp(prop, playerId);
    currentRoom.broadcast({
      type: 'prop_placed',
      prop: stored
    });
  }

  function handleRemoveProp(data) {
    if (!currentRoom || !data.propId) return;
    currentRoom.removeProp(data.propId);
    currentRoom.broadcast({
      type: 'prop_removed',
      propId: data.propId
    });
  }

  function handleAvatarUpdate(data) {
    if (!playerState || !currentRoom) return;
    playerState.avatarConfig = data.avatarConfig || {};
    currentRoom.broadcast({
      type: 'avatar_updated',
      playerId,
      avatarConfig: playerState.avatarConfig
    }, playerId);
  }

  // ── Utilities ────────────────────────────────────────

  function send(data) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(data));
    }
  }
}

function sanitize(str) {
  return String(str).replace(/[<>&"']/g, '').trim().substring(0, 100);
}

module.exports = { handleConnection };
