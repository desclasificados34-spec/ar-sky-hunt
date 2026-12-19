(() => {
  'use strict';

  const FURNITURE_MAP = {
    bed:           { label: 'CAMA',       role: 'COVER', color: '#38bdf8' },
    couch:         { label: 'SOFA',       role: 'COVER', color: '#38bdf8' },
    chair:         { label: 'SILLA',      role: 'COVER', color: '#22d3ee' },
    'dining table':{ label: 'MESA',       role: 'COVER', color: '#34d399' },
    tv:            { label: 'TV/MUEBLE',  role: 'WALL',  color: '#f59e0b' },
    laptop:        { label: 'ESCRITORIO', role: 'COVER', color: '#34d399' },
    refrigerator:  { label: 'MUEBLE',     role: 'WALL',  color: '#f59e0b' },
    'potted plant':{ label: 'PLANTA',     role: 'COVER', color: '#4ade80' },
    book:          { label: 'ESTANTE',    role: 'WALL',  color: '#a78bfa' },
    bench:         { label: 'BANCA',      role: 'COVER', color: '#38bdf8' }
  };

  const scanCanvas = document.createElement('canvas');
  scanCanvas.width = 160; scanCanvas.height = 90;
  const scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });

  let aiModel = null, aiStatus = 'OFFLINE_EDGE', aiBusy = false;
  let lastAiMs = 0, lastEdgeMs = 0;
  let aiZones = [], edgeZones = [], pinnedZones360 = [], activeScreenZones = [];
  const coverProfile = new Float32Array(16).fill(0.84);

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script'); s.src = src; s.async = true;
      const t = setTimeout(() => reject(new Error('Timeout')), 10000);
      s.onload = () => { clearTimeout(t); resolve(); };
      s.onerror = () => { clearTimeout(t); reject(new Error('Load error')); };
      document.head.appendChild(s);
    });
  }

  async function enableAiFurnitureDetector(onStatus) {
    if (aiModel) { aiStatus = 'AI_ACTIVE'; if (onStatus) onStatus('IA Muebles activa'); return true; }
    if (!navigator.onLine) { aiStatus = 'OFFLINE_EDGE'; if (onStatus) onStatus('Offline: escaner estructural activo'); return false; }
    try {
      aiStatus = 'LOADING';
      if (onStatus) onStatus('Cargando IA de muebles (camas, mesas, sofas)...');
      if (!window.tf) await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.20.0/dist/tf.min.js');
      if (!window.cocoSsd) await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow-models/coco-ssd@2.2.3/dist/coco-ssd.min.js');
      aiModel = await window.cocoSsd.load({ base: 'lite_mobilenet_v2' });
      aiStatus = 'AI_ACTIVE';
      if (onStatus) onStatus('IA Real activa: camas, mesas y muebles detectados');
      return true;
    } catch (_) {
      aiStatus = 'OFFLINE_EDGE';
      if (onStatus) onStatus('Escaner local de ventanas y bordes activo');
      return false;
    }
  }

  function runStructuralScan(video) {
    const W = 160, H = 90;
    scanCtx.drawImage(video, 0, 0, W, H);
    const data = scanCtx.getImageData(0, 0, W, H).data;
    const luma = new Uint8Array(W * H);
    for (let i = 0, p = 0; i < data.length; i += 4, p++) luma[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;

    const found = [], cols = 16, colW = W / cols;
    for (let c = 0; c < cols; c++) {
      const cx = Math.floor((c + 0.5) * colW);
      let bestY = Math.floor(H * 0.85), maxGrad = 32;
      for (let y = Math.floor(H * 0.52); y < Math.floor(H * 0.88); y++) {
        const g = Math.abs(luma[(y + 1) * W + cx] - luma[(y - 1) * W + cx]);
        if (g > maxGrad) { maxGrad = g; bestY = y; if (g > 60) break; }
      }
      coverProfile[c] = coverProfile[c] * 0.76 + (bestY / H) * 0.24;
    }

    let winMinX = W, winMaxX = 0, winMinY = H, winMaxY = 0, bright = 0;
    for (let y = 8; y < Math.floor(H * 0.64); y += 2) {
      for (let x = 8; x < W - 8; x += 2) {
        if (luma[y * W + x] > 222) {
          bright++;
          if (x < winMinX) winMinX = x; if (x > winMaxX) winMaxX = x;
          if (y < winMinY) winMinY = y; if (y > winMaxY) winMaxY = y;
        }
      }
    }
    if (bright >= 48 && (winMaxX - winMinX) >= 16 && (winMaxY - winMinY) >= 14) {
      found.push({ x: winMinX / W, y: winMinY / H, w: (winMaxX - winMinX) / W, h: (winMaxY - winMinY) / H, label: 'VENTANA', role: 'PORTAL', color: '#ffdd57', source: 'EDGE' });
    }

    let lw = 0, rw = 0;
    for (let y = 14; y < H - 14; y += 3) {
      for (let x = 6; x < 28; x += 3) if (Math.abs(luma[y * W + x + 1] - luma[y * W + x - 1]) > 46) lw++;
      for (let x = W - 28; x < W - 6; x += 3) if (Math.abs(luma[y * W + x + 1] - luma[y * W + x - 1]) > 46) rw++;
    }
    if (lw > 24) found.push({ x: 0.0, y: 0.1, w: 0.12, h: 0.8, label: 'MURO', role: 'WALL', color: '#f97316', source: 'EDGE' });
    if (rw > 24) found.push({ x: 0.88, y: 0.1, w: 0.12, h: 0.8, label: 'MURO', role: 'WALL', color: '#f97316', source: 'EDGE' });
    edgeZones = found;
  }

  async function runAiScan(video) {
    if (!aiModel || aiBusy || video.readyState < 2) return;
    aiBusy = true;
    try {
      const preds = await aiModel.detect(video, 6, 0.45);
      const vw = video.videoWidth || 1280, vh = video.videoHeight || 720, mapped = [];
      for (let i = 0; i < preds.length; i++) {
        const p = preds[i], info = FURNITURE_MAP[p.class];
        if (!info) continue;
        mapped.push({
          x: Math.max(0, p.bbox[0] / vw), y: Math.max(0, p.bbox[1] / vh),
          w: Math.min(0.65, p.bbox[2] / vw), h: Math.min(0.55, p.bbox[3] / vh),
          label: info.label, role: info.role, color: info.color, source: 'AI'
        });
      }
      aiZones = mapped;
    } catch (_) {
    } finally { aiBusy = false; }
  }

  function wrapAngle180(deg) { return ((deg + 180) % 360 + 360) % 360 - 180; }

  function pinCurrentCenterObject(camYaw, camPitch, label, role) {
    const colors = { COVER: '#2ef2b8', PORTAL: '#ffdd57', WALL: '#f97316' };
    pinnedZones360.push({
      yaw: camYaw, pitch: camPitch,
      wDeg: role === 'WALL' ? 12 : 22, hDeg: role === 'WALL' ? 30 : 16,
      label: label || 'MUEBLE', role: role || 'COVER', color: colors[role] || '#2ef2b8'
    });
    if (pinnedZones360.length > 10) pinnedZones360.shift();
  }
  function clearPinnedObjects() { pinnedZones360 = []; }

  function update(video, useCamera, camYaw, camPitch, nowMs) {
    if (useCamera && video && video.readyState >= 2) {
      if (nowMs - lastEdgeMs >= 90) { lastEdgeMs = nowMs; runStructuralScan(video); }
      if (aiModel && nowMs - lastAiMs >= 340) { lastAiMs = nowMs; runAiScan(video); }
    } else {
      aiZones = []; edgeZones = [];
      for (let i = 0; i < coverProfile.length; i++) coverProfile[i] = 0.80;
    }

    const combined = [];
    for (let i = 0; i < aiZones.length; i++) combined.push(aiZones[i]);
    for (let i = 0; i < edgeZones.length; i++) combined.push(edgeZones[i]);

    const fovX = 68, fovY = 44;
    for (let i = 0; i < pinnedZones360.length; i++) {
      const p = pinnedZones360[i];
      const ry = wrapAngle180(p.yaw - camYaw), rp = p.pitch - camPitch;
      const cx = 0.5 + ry / fovX, cy = 0.5 - rp / fovY;
      const nw = p.wDeg / fovX, nh = p.hDeg / fovY;
      if (cx + nw > 0 && cx - nw < 1 && cy + nh > 0 && cy - nh < 1) {
        combined.push({ x: cx - nw * 0.5, y: cy - nh * 0.5, w: nw, h: nh, label: p.label, role: p.role, color: p.color, source: 'PIN' });
      }
    }
    activeScreenZones = combined;
  }

  function getOcclusionAt(sx, sy, width, height, duckDepthLayer, allowOcclusion) {
    if (!allowOcclusion || duckDepthLayer === 'FRONT') return null;
    const nx = sx / width, ny = sy / height;
    for (let i = 0; i < activeScreenZones.length; i++) {
      const z = activeScreenZones[i];
      if (z.role !== 'COVER' || (z.source !== 'AI' && z.source !== 'PIN')) continue;
      if (nx >= z.x && nx <= z.x + z.w && ny >= z.y && ny <= z.y + z.h) return z;
    }
    return null;
  }

  function getRealCoverTopY(screenX, width, height) {
    const nx = Math.max(0, Math.min(0.99, screenX / width));
    let bestY = height * coverProfile[Math.floor(nx * 16)];
    for (let i = 0; i < activeScreenZones.length; i++) {
      const z = activeScreenZones[i];
      if (z.role === 'COVER' && nx >= z.x && nx <= z.x + z.w) bestY = Math.min(bestY, z.y * height);
    }
    return Math.max(height * 0.52, Math.min(height * 0.88, bestY));
  }

  function pickSpawnAnchor(camYaw, camPitch) {
    const vis = activeScreenZones.filter((z) => (z.role === 'PORTAL' || z.role === 'COVER') && (z.x + z.w * 0.5 > 0.15 && z.x + z.w * 0.5 < 0.85));
    if (vis.length > 0 && Math.random() < 0.7) {
      const z = vis[Math.floor(Math.random() * vis.length)];
      const cx = z.x + z.w * 0.5, cy = z.y + (z.role === 'PORTAL' ? z.h * 0.5 : 0.05);
      return { yaw: wrapAngle180(camYaw + (cx - 0.5) * 56), pitch: Math.max(-6, Math.min(28, camPitch + (0.5 - cy) * 34)), label: z.label, fromPortal: z.role === 'PORTAL' };
    }
    return { yaw: wrapAngle180(camYaw + (Math.random() - 0.5) * 28), pitch: Math.max(-4, Math.min(22, camPitch - 6 + Math.random() * 10)), label: 'TU HABITACION', fromPortal: false };
  }

  function drawDebugOverlay(ctx, width, height, showOverlay) {
    if (!showOverlay) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(46, 242, 184, 0.35)'; ctx.lineWidth = 1.8; ctx.setLineDash([7, 6]);
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const px = ((i + 0.5) / 16) * width, py = coverProfile[i] * height;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < activeScreenZones.length; i++) {
      const z = activeScreenZones[i];
      const rx = z.x * width, ry = z.y * height, rw = z.w * width, rh = z.h * height;
      ctx.strokeStyle = z.color; ctx.lineWidth = z.source === 'PIN' ? 2.2 : 1.5;
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.fillStyle = z.color + '1c'; ctx.fillRect(rx, ry, rw, rh);
      ctx.fillStyle = 'rgba(6, 12, 18, 0.8)';
      ctx.fillRect(rx, Math.max(0, ry - 17), Math.min(130, z.label.length * 7.5 + 12), 17);
      ctx.fillStyle = z.color; ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(z.label, rx + 5, Math.max(12, ry - 4));
    }
    ctx.restore();
  }

  window.RoomEnvAR = {
    enableAiFurnitureDetector, update, getOcclusionAt, getRealCoverTopY,
    pickSpawnAnchor, pinCurrentCenterObject, clearPinnedObjects, drawDebugOverlay,
    getZones: () => activeScreenZones, getPinnedCount: () => pinnedZones360.length, getStatus: () => aiStatus
  };
})();
