(() => {
  'use strict';

  const CUBE_VERTS = [
    [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5],
    [-0.5, -0.5,  0.5], [0.5, -0.5,  0.5], [0.5, 0.5,  0.5], [-0.5, 0.5,  0.5]
  ];
  const CUBE_FACES = [
    { idx: [0, 3, 2, 1], shade: 0.70 },
    { idx: [4, 5, 6, 7], shade: 0.90 },
    { idx: [3, 7, 6, 2], shade: 1.18 },
    { idx: [0, 1, 5, 4], shade: 0.54 },
    { idx: [1, 2, 6, 5], shade: 0.96 },
    { idx: [0, 4, 7, 3], shade: 0.68 }
  ];

  // Buffer reutilizable sin crear basura en GC
  const faceQueue = [];

  function rot3(x, y, z, rx, ry, rz) {
    let cy = Math.cos(rx), sy = Math.sin(rx);
    let y1 = y * cy - z * sy, z1 = y * sy + z * cy, x1 = x;
    let cx = Math.cos(ry), sx = Math.sin(ry);
    let x2 = x1 * cx + z1 * sx, z2 = -x1 * sx + z1 * cx, y2 = y1;
    let cz = Math.cos(rz), sz = Math.sin(rz);
    return [x2 * cz - y2 * sz, x2 * sz + y2 * cz, z2];
  }

  function pushPart(cx, cy, cz, sx, sy, sz, col, localRx, localRz, duckRx, duckRy, duckRz, screenX, screenY, scalePx) {
    const verts = new Array(8);
    for (let i = 0; i < 8; i++) {
      const v = CUBE_VERTS[i];
      let px = v[0] * sx, py = v[1] * sy, pz = v[2] * sz;
      if (localRx !== 0 || localRz !== 0) {
        const pr = rot3(px, py, pz, localRx, 0, localRz);
        px = pr[0]; py = pr[1]; pz = pr[2];
      }
      const r = rot3(cx + px, cy + py, cz + pz, duckRx, duckRy, duckRz);
      verts[i] = [r[0], r[1], r[2] + 4.2];
    }

    const fov = scalePx * 4.2;
    for (let f = 0; f < 6; f++) {
      const face = CUBE_FACES[f];
      const p0 = verts[face.idx[0]], p1 = verts[face.idx[1]], p2 = verts[face.idx[2]], p3 = verts[face.idx[3]];
      const avgZ = (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25;
      const s0x = screenX + (p0[0] * fov) / p0[2], s0y = screenY - (p0[1] * fov) / p0[2];
      const s1x = screenX + (p1[0] * fov) / p1[2], s1y = screenY - (p1[1] * fov) / p1[2];
      const s2x = screenX + (p2[0] * fov) / p2[2], s2y = screenY - (p2[1] * fov) / p2[2];
      const s3x = screenX + (p3[0] * fov) / p3[2], s3y = screenY - (p3[1] * fov) / p3[2];

      if ((s1x - s0x) * (s2y - s0y) - (s1y - s0y) * (s2x - s0x) > 0) continue;

      const r = Math.min(255, Math.round(col[0] * face.shade));
      const g = Math.min(255, Math.round(col[1] * face.shade));
      const b = Math.min(255, Math.round(col[2] * face.shade));
      faceQueue.push({ z: avgZ, pts: [s0x, s0y, s1x, s1y, s2x, s2y, s3x, s3y], fill: `rgb(${r},${g},${b})` });
    }
  }

  function renderDuck3D(ctx, d, coverShadowY) {
    const sc = (d.scale || 1.15) * 28;
    const facing = d.vYaw >= 0 ? 1 : -1;
    const flapAngle = Math.sin(d.wingPhase) * 0.95;

    // Orientacion 3D real: el pato gira su cuerpo en Y y se inclina al virar o caer
    const duckRy = facing > 0 ? 0.35 : (Math.PI - 0.35);
    const duckRx = d.state === 'FALLING' ? d.wingPhase * 0.55 : Math.max(-0.45, Math.min(0.45, -d.vPitch * 0.025));
    const duckRz = d.state === 'FALLING' ? d.wingPhase * 0.45 : (facing * Math.sin(d.wingPhase * 0.5) * 0.08);

    // 1. Sombra dinamica proyectada sobre tu cama/mesa/piso real
    if (typeof coverShadowY === 'number' && d.screenY < coverShadowY) {
      const distRatio = Math.max(0.18, 1 - (coverShadowY - d.screenY) / 420);
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.34 * distRatio).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(d.screenX, coverShadowY + 6, 32 * (d.scale || 1) * distRatio, 7 * distRatio, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Barra de vida flotante si es el Jefe Final
    if (d.kind === 'BOSS') {
      ctx.fillStyle = 'rgba(0,0,0,0.78)';
      ctx.fillRect(d.screenX - 48, d.screenY - 68, 96, 11);
      ctx.fillStyle = '#ffdd57';
      ctx.fillRect(d.screenX - 46, d.screenY - 66, 92 * (d.hp / d.maxHp), 7);
    }

    const flash = d.hitFlash > 0;
    const bCol = flash ? [255, 255, 255] : d.breed.bodyRgb;
    const hCol = flash ? [255, 255, 255] : d.breed.headRgb;
    const wCol = d.breed.wingRgb;
    const belCol = d.breed.bellyRgb;

    faceQueue.length = 0;

    // Cuerpo 3D + Panza + Cola
    pushPart(0.0, 0.0, 0.0,   1.25, 0.56, 0.62, bCol,   0, 0, duckRx, duckRy, duckRz, d.screenX, d.screenY, sc);
    pushPart(0.0, -0.22, 0.0, 0.92, 0.24, 0.52, belCol, 0, 0, duckRx, duckRy, duckRz, d.screenX, d.screenY, sc);
    pushPart(-0.78, 0.14, 0.0, 0.42, 0.18, 0.34, wCol,  0, 0.25, duckRx, duckRy, duckRz, d.screenX, d.screenY, sc);

    // Cuello blanco + Cabeza 3D + Pico naranja + Ojos
    pushPart(0.54, 0.24, 0.0, 0.26, 0.28, 0.32, [248, 250, 252], 0, 0, duckRx, duckRy, duckRz, d.screenX, d.screenY, sc);
    pushPart(0.76, 0.42, 0.0, 0.52, 0.46, 0.46, hCol, 0, 0, duckRx, duckRy, duckRz, d.screenX, d.screenY, sc);
    pushPart(1.18, 0.36, 0.0, 0.42, 0.15, 0.26, [249, 115, 22], 0, 0, duckRx, duckRy, duckRz, d.screenX, d.screenY, sc);
    pushPart(0.86, 0.50, 0.24, 0.12, 0.12, 0.06, [255, 255, 255], 0, 0, duckRx, duckRy, duckRz, d.screenX, d.screenY, sc);
    pushPart(0.86, 0.50, -0.24, 0.12, 0.12, 0.06, [255, 255, 255], 0, 0, duckRx, duckRy, duckRz, d.screenX, d.screenY, sc);

    // Alas 3D izquierda y derecha batiendo en volumen real
    const wingY = 0.12 + Math.sin(d.wingPhase) * 0.22;
    pushPart(-0.04, wingY,  0.58, 0.56, 0.12, 0.78, wCol,  flapAngle, 0, duckRx, duckRy, duckRz, d.screenX, d.screenY, sc);
    pushPart(-0.04, wingY, -0.58, 0.56, 0.12, 0.78, wCol, -flapAngle, 0, duckRx, duckRy, duckRz, d.screenX, d.screenY, sc);

    // Corona 3D Dorada del Jefe Final
    if (d.kind === 'BOSS') {
      pushPart(0.76, 0.76, 0.0, 0.34, 0.24, 0.34, [250, 204, 21], 0, 0, duckRx, duckRy, duckRz, d.screenX, d.screenY, sc);
    }

    faceQueue.sort((a, b) => b.z - a.z);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(10, 14, 20, 0.45)';
    for (let i = 0; i < faceQueue.length; i++) {
      const f = faceQueue[i], p = f.pts;
      ctx.fillStyle = f.fill;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.lineTo(p[4], p[5]); ctx.lineTo(p[6], p[7]);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  window.SkyHuntDucks3D = { renderDuck3D };
})();
