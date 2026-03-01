/**
 * Database layer — SQLite via better-sqlite3
 * Handles: world persistence, player profiles, placed props
 */

const BetterSqlite3 = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

class Database {
  constructor(dbPath) {
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    this.db = new BetterSqlite3(dbPath);
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
  }

  init() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS rooms (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        created_at INTEGER DEFAULT (unixepoch()),
        updated_at INTEGER DEFAULT (unixepoch())
      );

      CREATE TABLE IF NOT EXISTS world_blocks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        room_id TEXT NOT NULL,
        x REAL NOT NULL,
        y REAL NOT NULL,
        z REAL NOT NULL,
        block_type TEXT NOT NULL DEFAULT 'standard',
        color TEXT NOT NULL DEFAULT '#888888',
        scale_x REAL DEFAULT 1,
        scale_y REAL DEFAULT 1,
        scale_z REAL DEFAULT 1,
        placed_by TEXT,
        created_at INTEGER DEFAULT (unixepoch()),
        FOREIGN KEY (room_id) REFERENCES rooms(id)
      );

      CREATE TABLE IF NOT EXISTS player_profiles (
        id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        avatar_config TEXT NOT NULL DEFAULT '{}',
        created_at INTEGER DEFAULT (unixepoch()),
        updated_at INTEGER DEFAULT (unixepoch())
      );

      CREATE TABLE IF NOT EXISTS world_props (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        room_id TEXT NOT NULL,
        prop_type TEXT NOT NULL,
        x REAL NOT NULL,
        y REAL NOT NULL,
        z REAL NOT NULL,
        rotation_y REAL DEFAULT 0,
        scale REAL DEFAULT 1,
        metadata TEXT DEFAULT '{}',
        placed_by TEXT,
        created_at INTEGER DEFAULT (unixepoch()),
        FOREIGN KEY (room_id) REFERENCES rooms(id)
      );

      CREATE INDEX IF NOT EXISTS idx_blocks_room ON world_blocks(room_id);
      CREATE INDEX IF NOT EXISTS idx_props_room ON world_props(room_id);
    `);

    // Ensure default room exists
    const defaultRoom = this.db.prepare('SELECT id FROM rooms WHERE id = ?').get('lobby');
    if (!defaultRoom) {
      this.db.prepare('INSERT INTO rooms (id, name) VALUES (?, ?)').run('lobby', 'Lobby');
    }

    console.log('[DB] Initialized');
  }

  // ── Rooms ────────────────────────────────────────────
  getRooms() {
    return this.db.prepare('SELECT * FROM rooms ORDER BY created_at').all();
  }

  createRoom(id, name) {
    this.db.prepare('INSERT OR IGNORE INTO rooms (id, name) VALUES (?, ?)').run(id, name);
  }

  // ── Blocks ───────────────────────────────────────────
  getBlocks(roomId) {
    return this.db.prepare('SELECT * FROM world_blocks WHERE room_id = ?').all(roomId);
  }

  addBlock(roomId, block) {
    const stmt = this.db.prepare(`
      INSERT INTO world_blocks (room_id, x, y, z, block_type, color, scale_x, scale_y, scale_z, placed_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const info = stmt.run(
      roomId, block.x, block.y, block.z,
      block.blockType || 'standard',
      block.color || '#888888',
      block.scaleX || 1, block.scaleY || 1, block.scaleZ || 1,
      block.placedBy || null
    );
    return info.lastInsertRowid;
  }

  removeBlock(blockId) {
    this.db.prepare('DELETE FROM world_blocks WHERE id = ?').run(blockId);
  }

  // ── Props ────────────────────────────────────────────
  getProps(roomId) {
    return this.db.prepare('SELECT * FROM world_props WHERE room_id = ?').all(roomId);
  }

  addProp(roomId, prop) {
    const stmt = this.db.prepare(`
      INSERT INTO world_props (room_id, prop_type, x, y, z, rotation_y, scale, metadata, placed_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const info = stmt.run(
      roomId, prop.propType, prop.x, prop.y, prop.z,
      prop.rotationY || 0, prop.scale || 1,
      JSON.stringify(prop.metadata || {}),
      prop.placedBy || null
    );
    return info.lastInsertRowid;
  }

  removeProp(propId) {
    this.db.prepare('DELETE FROM world_props WHERE id = ?').run(propId);
  }

  // ── Player Profiles ──────────────────────────────────
  getProfile(playerId) {
    return this.db.prepare('SELECT * FROM player_profiles WHERE id = ?').get(playerId);
  }

  upsertProfile(playerId, displayName, avatarConfig) {
    this.db.prepare(`
      INSERT INTO player_profiles (id, display_name, avatar_config, updated_at)
      VALUES (?, ?, ?, unixepoch())
      ON CONFLICT(id) DO UPDATE SET
        display_name = excluded.display_name,
        avatar_config = excluded.avatar_config,
        updated_at = unixepoch()
    `).run(playerId, displayName, JSON.stringify(avatarConfig));
  }

  close() {
    this.db.close();
  }
}

module.exports = { Database };
