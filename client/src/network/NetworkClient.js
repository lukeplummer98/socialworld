/**
 * NetworkClient — WebSocket connection to the game server
 * Handles: connection, reconnection, message routing
 */

export class NetworkClient {
  constructor(game) {
    this.game = game;
    this.ws = null;
    this.displayName = '';
    this.roomId = '';
    this.connected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.pingInterval = null;
    this.lastPong = Date.now();

    // Input throttle — send at most 20 updates/sec
    this._lastInputSend = 0;
    this._inputSendInterval = 50; // ms
  }

  connect(displayName, roomId) {
    this.displayName = displayName;
    this.roomId = roomId;

    // Determine WebSocket URL
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = `${proto}//${host}/ws`;

    console.log(`[Net] Connecting to ${wsUrl}`);
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      console.log('[Net] Connected');
      this.connected = true;
      this.reconnectAttempts = 0;

      // Send join message
      this.send({
        type: 'join',
        displayName: this.displayName,
        roomId: this.roomId,
        avatarConfig: this._getStoredAvatarConfig()
      });

      // Start ping
      this.pingInterval = setInterval(() => {
        this.send({ type: 'ping' });
      }, 5000);
    };

    this.ws.onmessage = (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch (e) {
        return;
      }
      this._handleMessage(data);
    };

    this.ws.onclose = () => {
      console.log('[Net] Disconnected');
      this.connected = false;
      clearInterval(this.pingInterval);
      this._tryReconnect();
    };

    this.ws.onerror = (err) => {
      console.error('[Net] Error', err);
    };
  }

  send(data) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    // Throttle input messages
    if (data.type === 'input') {
      const now = Date.now();
      if (now - this._lastInputSend < this._inputSendInterval) return;
      this._lastInputSend = now;
    }

    this.ws.send(JSON.stringify(data));
  }

  _handleMessage(data) {
    switch (data.type) {
      case 'joined':
        this.game.onJoined(data.playerId, data.snapshot);
        break;
      case 'player_joined':
        this.game.onPlayerJoined(data.player);
        break;
      case 'player_left':
        this.game.onPlayerLeft(data.playerId, data.displayName);
        break;
      case 'state_update':
        this.game.onStateUpdate(data.players);
        break;
      case 'chat':
        this.game.onChat(data);
        break;
      case 'emote':
        this.game.onEmote(data.playerId, data.emote);
        break;
      case 'block_placed':
        this.game.onBlockPlaced(data.block);
        break;
      case 'block_removed':
        this.game.onBlockRemoved(data.blockId);
        break;
      case 'prop_placed':
        this.game.onPropPlaced(data.prop);
        break;
      case 'prop_removed':
        this.game.onPropRemoved(data.propId);
        break;
      case 'avatar_updated':
        this.game.onAvatarUpdated(data.playerId, data.avatarConfig);
        break;
      case 'pong':
        this.lastPong = Date.now();
        break;
    }
  }

  _tryReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('[Net] Max reconnect attempts reached');
      return;
    }
    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 10000);
    console.log(`[Net] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);
    setTimeout(() => {
      this.connect(this.displayName, this.roomId);
    }, delay);
  }

  _getStoredAvatarConfig() {
    try {
      const stored = localStorage.getItem('domme_avatar');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  }
}
