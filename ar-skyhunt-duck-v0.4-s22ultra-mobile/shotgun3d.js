(() => {
  'use strict';

  const SHOTGUNS = [
    {
      id: 'pump12', name: 'ESCOPETA BOMBA 12G', short: '12G PUMP', unlockCost: 0,
      magCap: 3, fireMs: 360, reloadMs: 920, spreadPx: 78, recoilKick: 1.0, pumpTravel: 0.44,
      isLaser: false, ejectionPos: [0.18, 0.22, 0.44], muzzlePos: [0.0, 0.20, 2.38],
      layers: {
        chassis: [
          { cx: 0, cy: -0.06, cz: -0.35, sx: 0.22, sy: 0.34, sz: 0.85, col: [122, 72, 40], skinable: true },
          { cx: 0, cy: 0.08, cz: 0.42, sx: 0.26, sy: 0.30, sz: 0.92, col: [42, 48, 56], skinable: true },
          { cx: 0, cy: -0.14, cz: 0.24, sx: 0.10, sy: 0.16, sz: 0.32, col: [28, 32, 38] }
        ],
        barrels: [
          { cx: 0, cy: 0.20, cz: 1.56, sx: 0.13, sy: 0.13, sz: 1.65, col: [82, 92, 104] },
          { cx: 0, cy: 0.04, cz: 1.40, sx: 0.11, sy: 0.11, sz: 1.32, col: [58, 66, 76] },
          { cx: 0, cy: 0.30, cz: 2.30, sx: 0.05, sy: 0.07, sz: 0.05, col: [255, 214, 70], accent: true }
        ],
        pump: [
          { cx: 0, cy: 0.02, cz: 1.32, sx: 0.24, sy: 0.20, sz: 0.62, col: [148, 86, 46], skinable: true },
          { cx: 0.14, cy: 0.18, cz: 0.48, sx: 0.05, sy: 0.12, sz: 0.36, col: [195, 206, 218] }
        ],
        shells: [
          { cx: 0, cy: -0.12, cz: 0.50, sx: 0.10, sy: 0.20, sz: 0.12, col: [220, 38, 38] },
          { cx: 0, cy: -0.22, cz: 0.50, sx: 0.105, sy: 0.06, sz: 0.125, col: [234, 188, 54] }
        ]
      }
    },
    {
      id: 'double_o_u', name: 'DOBLE CANON SPORT', short: 'DOBLE', unlockCost: 0,
      magCap: 3, fireMs: 250, reloadMs: 1020, spreadPx: 92, recoilKick: 1.12, pumpTravel: 0.16,
      isLaser: false, ejectionPos: [0.16, 0.24, 0.32], muzzlePos: [0.0, 0.20, 2.28],
      layers: {
        chassis: [
          { cx: 0, cy: -0.08, cz: -0.32, sx: 0.22, sy: 0.34, sz: 0.86, col: [104, 58, 32], skinable: true },
          { cx: 0, cy: 0.08, cz: 0.36, sx: 0.28, sy: 0.28, sz: 0.72, col: [156, 166, 178], skinable: true }
        ],
        barrels: [
          { cx: -0.08, cy: 0.19, cz: 1.45, sx: 0.11, sy: 0.11, sz: 1.62, col: [52, 60, 70] },
          { cx:  0.08, cy: 0.19, cz: 1.45, sx: 0.11, sy: 0.11, sz: 1.62, col: [52, 60, 70] },
          { cx:  0.00, cy: 0.28, cz: 2.22, sx: 0.05, sy: 0.06, sz: 0.05, col: [46, 242, 184], accent: true }
        ],
        pump: [
          { cx: 0, cy: 0.06, cz: 1.12, sx: 0.26, sy: 0.15, sz: 0.58, col: [130, 74, 40], skinable: true }
        ],
        shells: [
          { cx: -0.07, cy: 0.19, cz: 0.65, sx: 0.09, sy: 0.09, sz: 0.24, col: [220, 38, 38] },
          { cx:  0.07, cy: 0.19, cz: 0.65, sx: 0.09, sy: 0.09, sz: 0.24, col: [220, 38, 38] }
        ]
      }
    },
    {
      id: 'tactical_semi', name: 'SEMIAUTO TACTICA AR', short: 'SEMI AR', unlockCost: 0,
      magCap: 4, fireMs: 200, reloadMs: 840, spreadPx: 76, recoilKick: 0.82, pumpTravel: 0.32,
      isLaser: false, ejectionPos: [0.18, 0.22, 0.42], muzzlePos: [0.0, 0.22, 2.34],
      layers: {
        chassis: [
          { cx: 0, cy: -0.04, cz: -0.34, sx: 0.20, sy: 0.30, sz: 0.84, col: [32, 38, 46], skinable: true },
          { cx: 0, cy: 0.09, cz: 0.44, sx: 0.25, sy: 0.30, sz: 1.04, col: [46, 56, 68], skinable: true },
          { cx: 0, cy: 0.30, cz: 0.40, sx: 0.14, sy: 0.14, sz: 0.42, col: [22, 28, 34] },
          { cx: 0, cy: 0.30, cz: 0.40, sx: 0.05, sy: 0.05, sz: 0.06, col: [46, 242, 184], accent: true }
        ],
        barrels: [
          { cx: 0, cy: 0.20, cz: 1.56, sx: 0.13, sy: 0.13, sz: 1.56, col: [72, 82, 92] },
          { cx: 0, cy: 0.06, cz: 1.36, sx: 0.18, sy: 0.16, sz: 0.96, col: [38, 44, 52], skinable: true }
        ],
        pump: [
          { cx: 0.14, cy: 0.19, cz: 0.50, sx: 0.06, sy: 0.10, sz: 0.38, col: [204, 214, 224] }
        ],
        shells: [
          { cx: 0, cy: -0.10, cz: 0.52, sx: 0.10, sy: 0.20, sz: 0.12, col: [14, 165, 233] },
          { cx: 0, cy: -0.20, cz: 0.52, sx: 0.105, sy: 0.06, sz: 0.125, col: [234, 188, 54] }
        ]
      }
    },
    {
      id: 'laser_ar', name: 'RIFLE PULSO AR-X', short: 'AR-X', unlockCost: 350,
      magCap: 5, fireMs: 170, reloadMs: 760, spreadPx: 86, recoilKick: 0.55, pumpTravel: 0.24,
      isLaser: true, ejectionPos: [0.18, 0.22, 0.42], muzzlePos: [0.0, 0.20, 2.30],
      layers: {
        chassis: [
          { cx: 0, cy: 0.04, cz: 0.32, sx: 0.26, sy: 0.32, sz: 1.62, col: [28, 34, 48], skinable: true },
          { cx: 0, cy: 0.28, cz: 0.40, sx: 0.16, sy: 0.14, sz: 0.60, col: [18, 22, 32] }
        ],
        barrels: [
          { cx: 0, cy: 0.18, cz: 1.58, sx: 0.16, sy: 0.16, sz: 1.42, col: [54, 68, 86] },
          { cx: 0, cy: 0.18, cz: 1.56, sx: 0.20, sy: 0.06, sz: 1.18, col: [46, 242, 184], accent: true }
        ],
        pump: [
          { cx: 0, cy: 0.00, cz: 1.25, sx: 0.22, sy: 0.12, sz: 0.54, col: [56, 189, 248], accent: true }
        ],
        shells: [
          { cx: 0, cy: -0.14, cz: 0.48, sx: 0.12, sy: 0.26, sz: 0.18, col: [46, 242, 184], accent: true }
        ]
      }
    }
  ];

  const CUBE_VERTS = [
    [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5],
    [-0.5, -0.5,  0.5], [0.5, -0.5,  0.5], [0.5, 0.5,  0.5], [-0.5, 0.5,  0.5]
  ];
  const CUBE_FACES = [
    { idx: [0, 3, 2, 1], shade: 0.72 }, { idx: [4, 5, 6, 7], shade: 0.86 },
    { idx: [3, 7, 6, 2], shade: 1.18 }, { idx: [0, 1, 5, 4], shade: 0.54 },
    { idx: [1, 2, 6, 5], shade: 0.94 }, { idx: [0, 4, 7, 3], shade: 0.68 }
  ];

  const SHELL_POOL_SIZE = 30;
  const shells = [];
  for (let i = 0; i < SHELL_POOL_SIZE; i++) {
    shells.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0, life: 0, isCell: false });
  }
  const faceQueue = [];

  function rotatePoint(x, y, z, rx, ry, rz) {
    let cy = Math.cos(rx), sy = Math.sin(rx);
    let y1 = y * cy - z * sy, z1 = y * sy + z * cy, x1 = x;
    let cx = Math.cos(ry), sx = Math.sin(ry);
    let x2 = x1 * cx + z1 * sx, z2 = -x1 * sx + z1 * cx, y2 = y1;
    let cz = Math.cos(rz), sz = Math.sin(rz);
    return [x2 * cz - y2 * sz, x2 * sz + y2 * cz, z2];
  }

  function pushBox(box, skin, ox, oy, oz, rx, ry, rz, camPos, fov, hw, hh) {
    const verts = new Array(8);
    for (let i = 0; i < 8; i++) {
      const v = CUBE_VERTS[i];
      const r = rotatePoint(box.cx + v[0] * box.sx + ox, box.cy + v[1] * box.sy + oy, box.cz + v[2] * box.sz + oz, rx, ry, rz);
      verts[i] = [r[0] + camPos[0], r[1] + camPos[1], r[2] + camPos[2]];
    }
    let baseCol = box.col;
    if (skin) {
      if (box.skinable && skin.tint) baseCol = skin.tint;
      else if (box.accent && skin.accent) baseCol = skin.accent;
    }

    for (let f = 0; f < 6; f++) {
      const face = CUBE_FACES[f];
      const p0 = verts[face.idx[0]], p1 = verts[face.idx[1]], p2 = verts[face.idx[2]], p3 = verts[face.idx[3]];
      if (p0[2] <= 0.2 || p1[2] <= 0.2 || p2[2] <= 0.2 || p3[2] <= 0.2) continue;
      const avgZ = (p0[2] + p1[2] + p2[2] + p3[2]) * 0.25;
      const s0x = hw + (p0[0] * fov) / p0[2], s0y = hh - (p0[1] * fov) / p0[2];
      const s1x = hw + (p1[0] * fov) / p1[2], s1y = hh - (p1[1] * fov) / p1[2];
      const s2x = hw + (p2[0] * fov) / p2[2], s2y = hh - (p2[1] * fov) / p2[2];
      const s3x = hw + (p3[0] * fov) / p3[2], s3y = hh - (p3[1] * fov) / p3[2];
      if ((s1x - s0x) * (s2y - s0y) - (s1y - s0y) * (s2x - s0x) > 0) continue;
      const r = Math.min(255, Math.round(baseCol[0] * face.shade));
      const g = Math.min(255, Math.round(baseCol[1] * face.shade));
      const b = Math.min(255, Math.round(baseCol[2] * face.shade));
      faceQueue.push({ z: avgZ, pts: [s0x, s0y, s1x, s1y, s2x, s2y, s3x, s3y], fill: `rgb(${r},${g},${b})` });
    }
  }

  function ejectShotgunShell(spec, baseCamPos) {
    for (let i = 0; i < SHELL_POOL_SIZE; i++) {
      const s = shells[i];
      if (!s.active) {
        s.active = true; s.isCell = !!spec.isLaser;
        s.x = baseCamPos[0] + spec.ejectionPos[0];
        s.y = baseCamPos[1] + spec.ejectionPos[1];
        s.z = baseCamPos[2] + spec.ejectionPos[2];
        s.vx = 1.65 + Math.random() * 0.7; s.vy = 1.35 + Math.random() * 0.55; s.vz = -0.3 + (Math.random() - 0.5) * 0.4;
        s.rx = Math.random() * 3; s.ry = Math.random() * 3; s.rz = Math.random() * 3;
        s.vrx = 10 + Math.random() * 12; s.vry = 8 + Math.random() * 10; s.vrz = 9 + Math.random() * 10;
        s.life = 1.3;
        return;
      }
    }
  }

  function renderShotgunAndShells3D(ctx, width, height, spec, skin, anim, dt) {
    const fov = Math.min(width, height) * 1.12;
    const hw = width * 0.5, hh = height * 0.5;
    const camPos = [
      0.66 + anim.swayX * 0.08,
      -0.76 + anim.swayY * 0.06 - anim.recoilPitch * 0.06,
      2.22 - anim.recoilPitch * 0.22
    ];
    const rx = 0.06 + anim.recoilPitch * 0.40 - anim.reloadTilt * 0.45;
    const ry = -0.22 + anim.swayX * 0.08 + anim.reloadTilt * 0.18;
    const rz = -0.04 + anim.swayX * 0.05;
    faceQueue.length = 0;

    if (!anim.scopeOnlyMode) {
      const L = spec.layers;
      for (let i = 0; i < L.chassis.length; i++) pushBox(L.chassis[i], skin, 0, 0, 0, rx, ry, rz, camPos, fov, hw, hh);
      for (let i = 0; i < L.barrels.length; i++) pushBox(L.barrels[i], skin, 0, 0, 0, rx, ry, rz, camPos, fov, hw, hh);
      const pumpOffZ = -anim.pumpKick * spec.pumpTravel;
      for (let i = 0; i < L.pump.length; i++) pushBox(L.pump[i], skin, 0, 0, pumpOffZ, rx, ry, rz, camPos, fov, hw, hh);
      if (anim.reloadTilt > 0.08) {
        const shellY = (1 - anim.reloadTilt) * -0.55;
        for (let i = 0; i < L.shells.length; i++) pushBox(L.shells[i], skin, 0, shellY, 0, rx, ry, rz, camPos, fov, hw, hh);
      }
    }

    const redHull = { cx: 0, cy: 0, cz: 0.04, sx: 0.075, sy: 0.075, sz: 0.14, col: [224, 42, 42] };
    const cyanCell = { cx: 0, cy: 0, cz: 0.04, sx: 0.075, sy: 0.075, sz: 0.14, col: [46, 242, 184] };
    const brassBase = { cx: 0, cy: 0, cz: -0.05, sx: 0.08, sy: 0.08, sz: 0.06, col: [236, 190, 56] };
    for (let i = 0; i < SHELL_POOL_SIZE; i++) {
      const s = shells[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) { s.active = false; continue; }
      s.vy -= 6.8 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.rx += s.vrx * dt; s.ry += s.vry * dt; s.rz += s.vrz * dt;
      pushBox(s.isCell ? cyanCell : redHull, null, 0, 0, 0, s.rx, s.ry, s.rz, [s.x, s.y, s.z], fov, hw, hh);
      pushBox(brassBase, null, 0, 0, 0, s.rx, s.ry, s.rz, [s.x, s.y, s.z], fov, hw, hh);
    }

    faceQueue.sort((a, b) => b.z - a.z);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(12, 16, 22, 0.55)';
    for (let i = 0; i < faceQueue.length; i++) {
      const f = faceQueue[i], p = f.pts;
      ctx.fillStyle = f.fill;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.lineTo(p[4], p[5]); ctx.lineTo(p[6], p[7]);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    if (!anim.scopeOnlyMode && anim.muzzleAlpha > 0.05) {
      const mp = rotatePoint(spec.muzzlePos[0], spec.muzzlePos[1], spec.muzzlePos[2], rx, ry, rz);
      const mz = mp[2] + camPos[2];
      if (mz > 0.2) {
        const sx = hw + ((mp[0] + camPos[0]) * fov) / mz;
        const sy = hh - ((mp[1] + camPos[1]) * fov) / mz;
        const rad = (0.56 * fov) / mz;
        ctx.save();
        ctx.globalAlpha = anim.muzzleAlpha;
        const grad = ctx.createRadialGradient(sx, sy, rad * 0.1, sx, sy, rad);
        if (spec.isLaser) {
          grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.35, '#2ef2b8'); grad.addColorStop(1, 'rgba(14,165,233,0)');
        } else {
          grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.35, '#ffe066'); grad.addColorStop(1, 'rgba(255,100,20,0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    return camPos;
  }

  window.SkyHunt3D = { SHOTGUNS, ejectShotgunShell, renderShotgunAndShells3D };
})();
