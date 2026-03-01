/**
 * Room Manager — handles game rooms/instances
 * Each room has its own player set, world state, and tick loop.
 */

const { v4: uuidv4 } = require('uuid');

class Room {
  constructor(id, name, db) {
    this.id = id;
    this.name = name;
    this.db = db;
    this.players = new Map(); // playerId -> PlayerState
    this.blocks = new Map();  // blockId -> block data
    this.props = new Map();   // propId -> prop data
    this.chatHistory = [];    // last N messages
    this.maxChatHistory = 50;

    // Load persisted world state
    this._loadWorldState();
  }

  _loadWorldState() {
    const blocks = this.db.getBlocks(this.id);
    for (const b of blocks) {
      this.blocks.set(b.id, {
        id: b.id, x: b.x, y: b.y, z: b.z,
        blockType: b.block_type, color: b.color,
        scaleX: b.scale_x, scaleY: b.scale_y, scaleZ: b.scale_z
      });
    }

    const props = this.db.getProps(this.id);
    for (const p of props) {
      this.props.set(p.id, {
        id: p.id, propType: p.prop_type,
        x: p.x, y: p.y, z: p.z,
        rotationY: p.rotation_y, scale: p.scale,
        metadata: JSON.parse(p.metadata || '{}')
      });
    }
  }

  addPlayer(playerId, playerState) {
    this.players.set(playerId, playerState);
  }

  removePlayer(playerId) {
    this.players.delete(playerId);
  }

  getSnapshot() {
    const players = {};
    for (const [id, state] of this.players) {
      players[id] = state.toNetworkState();
    }
    return {
      roomId: this.id,
      roomName: this.name,
      players,
      blocks: Array.from(this.blocks.values()),
      props: Array.from(this.props.values()),
      chatHistory: this.chatHistory.slice(-20)
    };
  }

  addBlock(block, placedBy) {
    const blockId = this.db.addBlock(this.id, { ...block, placedBy });
    const stored = { id: blockId, ...block };
    this.blocks.set(blockId, stored);
    return stored;
  }

  removeBlock(blockId) {
    this.db.removeBlock(blockId);
    this.blocks.delete(blockId);
  }

  addProp(prop, placedBy) {
    const propId = this.db.addProp(this.id, { ...prop, placedBy });
    const stored = { id: propId, ...prop };
    this.props.set(propId, stored);
    return stored;
  }

  removeProp(propId) {
    this.db.removeProp(propId);
    this.props.delete(propId);
  }

  addChatMessage(playerId, displayName, message) {
    const entry = {
      playerId,
      displayName,
      message: message.substring(0, 200), // limit length
      timestamp: Date.now()
    };
    this.chatHistory.push(entry);
    if (this.chatHistory.length > this.maxChatHistory) {
      this.chatHistory.shift();
    }
    return entry;
  }

  broadcast(data, excludeId = null) {
    const msg = JSON.stringify(data);
    for (const [id, player] of this.players) {
      if (id !== excludeId && player.ws && player.ws.readyState === 1) {
        player.ws.send(msg);
      }
    }
  }

  tick(dt) {
    // Build state update with all player positions
    if (this.players.size === 0) return;

    const playerStates = {};
    for (const [id, state] of this.players) {
      playerStates[id] = {
        x: state.x, y: state.y, z: state.z,
        ry: state.rotationY,
        anim: state.animation,
        emote: state.emote
      };
      // Clear one-shot emote after broadcasting
      if (state.emote) state.emote = null;
    }

    this.broadcast({
      type: 'state_update',
      players: playerStates,
      t: Date.now()
    });
  }

  get playerCount() {
    return this.players.size;
  }
}

class PlayerState {
  constructor(ws, playerId, displayName, avatarConfig) {
    this.ws = ws;
    this.playerId = playerId;
    this.displayName = displayName;
    this.avatarConfig = avatarConfig || {};
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.rotationY = 0;
    this.animation = 'idle';
    this.emote = null;
    this.lastInput = Date.now();
  }

  applyInput(input) {
    // Server-authoritative: validate & apply movement
    if (input.x !== undefined) this.x = clamp(input.x, -500, 500);
    if (input.y !== undefined) this.y = clamp(input.y, 0, 100);
    if (input.z !== undefined) this.z = clamp(input.z, -500, 500);
    if (input.ry !== undefined) this.rotationY = input.ry;
    if (input.anim) this.animation = input.anim;
    this.lastInput = Date.now();
  }

  toNetworkState() {
    return {
      playerId: this.playerId,
      displayName: this.displayName,
      avatarConfig: this.avatarConfig,
      x: this.x, y: this.y, z: this.z,
      rotationY: this.rotationY,
      animation: this.animation
    };
  }
}

class RoomManager {
  constructor(db) {
    this.db = db;
    this.rooms = new Map();

    // Load persisted rooms
    const dbRooms = db.getRooms();
    for (const r of dbRooms) {
      this.rooms.set(r.id, new Room(r.id, r.name, db));
    }
    console.log(`[Rooms] Loaded ${this.rooms.size} room(s)`);
  }

  getOrCreateRoom(roomId, roomName) {
    if (!this.rooms.has(roomId)) {
      this.db.createRoom(roomId, roomName || roomId);
      this.rooms.set(roomId, new Room(roomId, roomName || roomId, this.db));
      console.log(`[Rooms] Created room: ${roomId}`);
    }
    return this.rooms.get(roomId);
  }

  getRoom(roomId) {
    return this.rooms.get(roomId);
  }

  getRoomList() {
    const list = [];
    for (const [id, room] of this.rooms) {
      list.push({ id, name: room.name, playerCount: room.playerCount });
    }
    return list;
  }

  tick(dt) {
    for (const room of this.rooms.values()) {
      room.tick(dt);
    }
  }
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

module.exports = { RoomManager, Room, PlayerState };
