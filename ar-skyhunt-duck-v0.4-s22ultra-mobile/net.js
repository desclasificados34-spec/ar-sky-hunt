(() => {
  'use strict';

  const ROOM_PREFIX = 'arskyhunt-v4-room-';
  const MAX_PLAYERS = 10;

  let peer = null, isHost = false, roomCode = '', myId = '';
  let myState = { name: 'Cazador', score: 0, ducks: 0, mode: 'NV1' };
  let hostConn = null;
  const clientConns = new Map();
  let roster = {};
  let onEvent = null;

  function genCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = '';
    for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }
  function emit(evt) { if (typeof onEvent === 'function') onEvent(evt); }

  function loadPeerJs() {
    return new Promise((resolve, reject) => {
      if (window.Peer) { resolve(true); return; }
      if (!navigator.onLine) { reject(new Error('Sin internet (modo offline activo)')); return; }
      const s = document.createElement('script');
      s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'; s.async = true;
      const t = setTimeout(() => reject(new Error('Tiempo agotado cargando P2P')), 6500);
      s.onload = () => { clearTimeout(t); resolve(true); };
      s.onerror = () => { clearTimeout(t); reject(new Error('No se pudo cargar P2P')); };
      document.head.appendChild(s);
    });
  }

  function broadcastRoster() {
    if (!isHost) return;
    const msg = { type: 'ROSTER_SYNC', roster, roomCode };
    clientConns.forEach((c) => { if (c.open) c.send(msg); });
    emit(msg);
  }

  async function createRoom(name) {
    cleanup();
    myState = { name: (name || 'Cazador').slice(0, 14), score: 0, ducks: 0, mode: 'NV1' };
    await loadPeerJs();
    return new Promise((resolve, reject) => {
      roomCode = genCode(); isHost = true;
      peer = new window.Peer(ROOM_PREFIX + roomCode);
      peer.on('open', (id) => {
        myId = id; roster = {}; roster[myId] = { id: myId, ...myState };
        emit({ type: 'ROOM_READY', roomCode, isHost: true });
        broadcastRoster(); resolve(roomCode);
      });
      peer.on('connection', (conn) => {
        if (Object.keys(roster).length >= MAX_PLAYERS) {
          conn.on('open', () => { conn.send({ type: 'ERROR', message: 'Sala llena (10/10)' }); conn.close(); });
          return;
        }
        conn.on('open', () => clientConns.set(conn.peer, conn));
        conn.on('data', (msg) => {
          if (!msg || typeof msg !== 'object') return;
          if (msg.type === 'SCORE_UPDATE') {
            roster[conn.peer] = {
              id: conn.peer, name: String(msg.name || 'Amigo').slice(0, 14),
              score: Number(msg.score) || 0, ducks: Number(msg.ducks) || 0, mode: String(msg.mode || 'NV1').slice(0, 8)
            };
            broadcastRoster();
          } else if (msg.type === 'DUCK_STEER') emit(msg);
        });
        conn.on('close', () => { clientConns.delete(conn.peer); delete roster[conn.peer]; broadcastRoster(); });
      });
      peer.on('error', (err) => { emit({ type: 'ERROR', message: 'Red P2P: ' + err.type }); reject(err); });
    });
  }

  async function joinRoom(code, name) {
    cleanup();
    const clean = String(code || '').trim().toUpperCase();
    if (clean.length < 4) throw new Error('Ingresa codigo de 4 letras');
    myState = { name: (name || 'Amigo').slice(0, 14), score: 0, ducks: 0, mode: 'NV1' };
    await loadPeerJs();
    return new Promise((resolve, reject) => {
      roomCode = clean; isHost = false;
      peer = new window.Peer();
      peer.on('open', (id) => {
        myId = id;
        hostConn = peer.connect(ROOM_PREFIX + clean, { reliable: true });
        const timer = setTimeout(() => reject(new Error('No se encontro sala ' + clean)), 7000);
        hostConn.on('open', () => {
          clearTimeout(timer);
          hostConn.send({ type: 'SCORE_UPDATE', ...myState });
          emit({ type: 'ROOM_READY', roomCode: clean, isHost: false });
          resolve(clean);
        });
        hostConn.on('data', (msg) => { if (msg && msg.type === 'ROSTER_SYNC') roster = msg.roster || {}; emit(msg); });
        hostConn.on('close', () => emit({ type: 'ERROR', message: 'Desconectado de la sala' }));
      });
      peer.on('error', (err) => { emit({ type: 'ERROR', message: 'Error P2P: ' + err.type }); reject(err); });
    });
  }

  function pushScore(name, score, ducks, mode) {
    myState = { name: (name || 'Cazador').slice(0, 14), score, ducks, mode: mode || 'NV1' };
    if (!peer) return;
    if (isHost) { roster[myId] = { id: myId, ...myState }; broadcastRoster(); }
    else if (hostConn && hostConn.open) hostConn.send({ type: 'SCORE_UPDATE', ...myState });
  }

  function sendDuckSteer(dx, dy) { if (hostConn && hostConn.open) hostConn.send({ type: 'DUCK_STEER', dx, dy }); }

  function cleanup() {
    clientConns.forEach((c) => { try { c.close(); } catch (_) {} });
    clientConns.clear();
    if (hostConn) { try { hostConn.close(); } catch (_) {} hostConn = null; }
    if (peer) { try { peer.destroy(); } catch (_) {} peer = null; }
    isHost = false; roomCode = ''; roster = {};
  }

  window.SkyHuntNet = {
    setListener(cb) { onEvent = cb; },
    createRoom, joinRoom, pushScore, sendDuckSteer, cleanup,
    getState() { return { connected: !!peer, isHost, roomCode, myId, roster }; }
  };
})();
