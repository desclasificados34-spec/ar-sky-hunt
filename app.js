(() => {
  'use strict';

  const SAVE_KEY = 'ar_skyhunt_save_v6';
  const LEGACY_KEY = 'ar_skyhunt_save_v5';
  const SPACES = window.SkyHuntLevels.SPACE_PROFILES;
  const LEVELS = window.SkyHuntLevels.CAMPAIGN_LEVELS;
  const BREEDS = window.SkyHuntLevels.DUCK_BREEDS;
  const SKINS = window.SkyHuntLevels.WEAPON_SKINS;
  const SHOTGUNS = window.SkyHunt3D.SHOTGUNS;
  const Audio3D = window.SkyHuntAudio;
  const Ret = window.SkyHuntRetention;

  let profile = loadProfile();
  Ret.ensureRetentionState(profile);
  Audio3D.setVolumes(profile.masterVol, profile.sfxVol, profile.muted);

  let selectedLevelId = Math.min(profile.unlockedLevel, LEVELS.length);
  let currentLevel = LEVELS[selectedLevelId - 1];
  let isSurvival = false, survivalLives = 3, survivalWave = 1;

  let gameState = 'MENU';
  let gunIdx = 0, score = 0, runHits = 0, combo = 0, ammo = 3;
  let isReloading = false, lastFireMs = 0, useCamera = false, scopeOnlyMode = false;
  let zoomLevel = 1;
  let btLearn = null;
  let lastCamPos = [0.66, -0.76, 2.22];

  let slowMoEnergy = 100, slowMoRemaining = 0;
  let slots = [], launchedInLevel = 0, activeTargets = [];
  let waveCaughtCount = 0, waveWaitTimer = 0, waveCountInMix = 0;

  let camYaw = 0, camPitch = 6, gyroActive = false;
  let pitchZeroOffset = 0, lastRawGravityPitch = 0;
  let dragActive = false, dragPrevX = 0, dragPrevY = 0, dragMovedPx = 0;

  const dog = { state: 'HIDDEN', yProgress: 0, timer: 0, caughtCount: 1, coverAnchorX: 0.5 };

  const particles = [];
  for (let i = 0; i < 56; i++) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0, color: '#fff', life: 0, isShard: false });
  const pellets = [];
  for (let i = 0; i < 24; i++) pellets.push({ active: false, x: 0, y: 0, life: 0, isLaser: false });
  const floatTexts = [];
  for (let i = 0; i < 14; i++) floatTexts.push({ active: false, x: 0, y: 0, text: '', color: '#ffdd57', life: 0 });

  const anim = {
    pumpKick: 0, recoilPitch: 0, reloadTilt: 0, muzzleAlpha: 0,
    swayX: 0, swayY: 0, targetSwayX: 0, targetSwayY: 0, scopeOnlyMode: false
  };

  let screenShake = 0, fpsFrames = 0, fpsLast = performance.now();

  // DOM
  const video = document.getElementById('camVideo');
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const compassCanvas = document.getElementById('compassRadar');
  const compassCtx = compassCanvas.getContext('2d');
  const shotFlash = document.getElementById('shotFlash');
  const slowMoTint = document.getElementById('slowMoTint');
  const reticle = document.getElementById('reticle');
  const rangefinderPill = document.getElementById('rangefinderPill');
  const hitmarker = document.getElementById('hitmarker');
  const comboBadge = document.getElementById('comboBadge');
  const levelLabel = document.getElementById('levelLabel');
  const scoreLabel = document.getElementById('scoreLabel');
  const coinsLabel = document.getElementById('coinsLabel');
  const statusBanner = document.getElementById('statusBanner');
  const gunShortLabel = document.getElementById('gunShortLabel');
  const shellsRow = document.getElementById('shellsRow');
  const duckBar = document.getElementById('duckBar');
  const heartsBar = document.getElementById('heartsBar');
  const hitGoalLabel = document.getElementById('hitGoalLabel');
  const btnSlowMo = document.getElementById('btnSlowMo');
  const btnZoom = document.getElementById('btnZoom');
  const btnScope = document.getElementById('btnScope');
  const btnSpace = document.getElementById('btnSpace');
  const missionDot = document.getElementById('missionDot');
  const fpsBadge = document.getElementById('fpsBadge');
  const pinToolbar = document.getElementById('pinToolbar');
  const quickMenuModal = document.getElementById('quickMenuModal');
  const levelsModal = document.getElementById('levelsModal');
  const levelGrid = document.getElementById('levelGrid');
  const selectedLevelDesc = document.getElementById('selectedLevelDesc');
  const missionsModal = document.getElementById('missionsModal');
  const workshopModal = document.getElementById('workshopModal');
  const resultModal = document.getElementById('resultModal');
  const lobbyModal = document.getElementById('lobbyModal');
  const settingsModal = document.getElementById('settingsModal');
  const rosterBox = document.getElementById('rosterBox');

  function loadProfile() {
    const def = {
      save_version: 6,
      playerName: 'CAZADOR_S22',
      spaceId: 'patio',
      distMult: 1.0,
      showDistTags: true,
      coins: 0, bestScore: 0, bestSurvival: 0, unlockedLevel: 1, stars: {},
      upgrades: { spread: 1, reload: 1, ammo: 1, slow: 1 },
      laserUnlocked: false, unlockedSkins: ['classic'], equippedSkin: 'classic',
      tapDuckAssist: true, speedScale: 1.0, showArMap: true, motionReload: true,
      invertYaw: false, haptics: true, showFps: false, masterVol: 0.9, sfxVol: 0.9,
      muted: false, btFire: 'Space', btReload: 'KeyR', retention: null
    };
    try {
      const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(LEGACY_KEY) || localStorage.getItem('ar_skyhunt_save_v4');
      if (raw) {
        const p = JSON.parse(raw);
        return {
          ...def, ...p,
          upgrades: { ...def.upgrades, ...(p.upgrades || {}) },
          stars: { ...(p.stars || {}) },
          unlockedSkins: Array.isArray(p.unlockedSkins) ? p.unlockedSkins : ['classic'],
          save_version: 6
        };
      }
    } catch (_) {}
    return def;
  }

  function saveProfile() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(profile)); } catch (_) {} }

  function getSpace() {
    const base = SPACES[profile.spaceId] || SPACES.patio;
    const m = profile.distMult || 1.0;
    return {
      ...base,
      minDist: base.minDist * m,
      maxDist: base.maxDist * m,
      clayMin: base.clayMin * m,
      clayMax: base.clayMax * m
    };
  }
  function getActiveSkin() { return SKINS.find((s) => s.id === profile.equippedSkin) || SKINS[0]; }
  function getEffectiveMagCap() { return SHOTGUNS[gunIdx].magCap + (profile.upgrades.ammo - 1); }
  function getEffectiveSpreadPx() { return SHOTGUNS[gunIdx].spreadPx + (profile.upgrades.spread - 1) * 14; }
  function getEffectiveReloadMs() { return Math.round(SHOTGUNS[gunIdx].reloadMs * Math.pow(0.88, profile.upgrades.reload - 1)); }
  function getSlowMoDuration() { return 4.0 + (profile.upgrades.slow - 1) * 1.5; }
  function wrapAngle180(deg) { return ((deg + 180) % 360 + 360) % 360 - 180; }
  function vibrate(p) { if (profile.haptics && navigator.vibrate) { try { navigator.vibrate(p); } catch (_) {} } }
  function setBanner(msg, alert) { statusBanner.textContent = msg; statusBanner.classList.toggle('banner-alert', !!alert); }

  function selectSpaceProfile(id) {
    if (!SPACES[id]) return;
    profile.spaceId = id; saveProfile(); syncHUD();
    setBanner(`Espacio ajustado: ${SPACES[id].label}`, false);
  }

  function cycleSpaceProfile() {
    const order = ['room', 'patio', 'field'];
    const next = order[(order.indexOf(profile.spaceId) + 1) % order.length];
    selectSpaceProfile(next);
    const sp = getSpace();
    activeTargets.forEach((t) => { t.distMeters = Math.max(sp.minDist, Math.min(sp.maxDist, t.distMeters)); });
  }

  function toggleZoom() {
    zoomLevel = zoomLevel === 1 ? 2 : 1;
    btnZoom.textContent = `ZOOM ${zoomLevel}x`;
    btnZoom.classList.toggle('btn-active', zoomLevel > 1);
    reticle.classList.toggle('zoomed', zoomLevel > 1);
    video.style.transform = `scale(${zoomLevel})`;
    setBanner(zoomLevel === 2 ? 'Zoom 2x activo para tiros lejanos' : 'Zoom normal 1x', false);
  }

  function renderLevelGrid() {
    levelGrid.innerHTML = '';
    LEVELS.forEach((lv) => {
      const unlocked = lv.id <= profile.unlockedLevel;
      const st = profile.stars[lv.id] || 0;
      const card = document.createElement('div');
      card.className = 'level-card ' + (unlocked ? 'unlocked' : 'locked') + (lv.id === selectedLevelId ? ' selected' : '');
      card.onclick = () => {
        if (!unlocked) { setBanner(`Supera el Nivel ${lv.id - 1} para desbloquear`, true); return; }
        selectedLevelId = lv.id; renderLevelGrid();
      };
      const starStr = unlocked ? ('★'.repeat(st) + '☆'.repeat(3 - st)) : 'BLOQUEADO';
      card.innerHTML = `<div class="lvl-num">NV ${lv.id} • ${lv.badge}</div><div class="lvl-title">${lv.name}</div><div class="lvl-stars">${starStr}</div>`;
      levelGrid.appendChild(card);
    });
    const sel = LEVELS[selectedLevelId - 1];
    selectedLevelDesc.textContent = `Nivel ${sel.id} (${sel.name}): ${sel.desc}`;
  }

  function renderMissionsModal() {
    const r = Ret.ensureRetentionState(profile);
    const nextRew = Ret.DAILY_CALENDAR_REWARDS[r.daysClaimed % Ret.DAILY_CALENDAR_REWARDS.length];
    document.getElementById('calDayNum').textContent = r.daysClaimed + 1;
    const btnCal = document.getElementById('btnClaimCal');
    if (Ret.canClaimCalendarToday(profile)) { btnCal.textContent = `RECLAMAR +${nextRew}`; btnCal.classList.remove('btn-disabled'); }
    else { btnCal.textContent = 'RECLAMADO HOY'; btnCal.classList.add('btn-disabled'); }

    const mBox = document.getElementById('missionsList'); mBox.innerHTML = '';
    r.missions.forEach((m) => {
      const done = m.progress >= m.goal;
      const row = document.createElement('div'); row.className = 'row-ctrl';
      const btnCls = m.claimed ? 'tac-btn btn-disabled' : (done ? 'tac-btn btn-active' : 'tac-btn btn-disabled');
      const btnTxt = m.claimed ? 'LISTO' : (done ? `COBRAR +${m.reward}` : `${m.progress}/${m.goal}`);
      row.innerHTML = `<span><strong>${m.title}</strong> (${m.progress}/${m.goal})</span><button class="${btnCls}" onclick="claimMissionBtn('${m.id}')">${btnTxt}</button>`;
      mBox.appendChild(row);
    });

    const aBox = document.getElementById('achievementsList'); aBox.innerHTML = '';
    Ret.ACHIEVEMENTS_CATALOG.forEach((a) => {
      const st = r.achievements[a.id], unlocked = !!(st && st.unlocked), claimed = !!(st && st.claimed);
      const row = document.createElement('div'); row.className = 'row-ctrl';
      const btnCls = claimed ? 'tac-btn btn-disabled' : (unlocked ? 'tac-btn btn-active' : 'tac-btn btn-disabled');
      const btnTxt = claimed ? 'OBTENIDO' : (unlocked ? `COBRAR +${a.reward}` : 'BLOQUEADO');
      row.innerHTML = `<span><strong>${a.name}</strong> &mdash; ${a.desc}</span><button class="${btnCls}" onclick="claimAchievementBtn('${a.id}')">${btnTxt}</button>`;
      aBox.appendChild(row);
    });
  }

  function renderWorkshop() {
    document.getElementById('shopCoins').textContent = profile.coins;
    const u = profile.upgrades;
    const costs = { spread: 120 * u.spread, reload: 120 * u.reload, ammo: 250 * u.ammo, slow: 180 * u.slow };
    const maxLv = { spread: 5, reload: 5, ammo: 3, slow: 4 };
    document.getElementById('upSpreadLv').textContent = u.spread;
    document.getElementById('upReloadLv').textContent = u.reload;
    document.getElementById('upAmmoLv').textContent = u.ammo;
    document.getElementById('upSlowLv').textContent = u.slow;

    [['spread', 'btnBuySpread'], ['reload', 'btnBuyReload'], ['ammo', 'btnBuyAmmo'], ['slow', 'btnBuySlow']].forEach(([k, id]) => {
      const btn = document.getElementById(id);
      if (u[k] >= maxLv[k]) { btn.textContent = 'MAXIMO'; btn.classList.add('btn-disabled'); }
      else { btn.textContent = `MEJORAR (${costs[k]})`; btn.classList.toggle('btn-disabled', profile.coins < costs[k]); }
    });

    const btnLaser = document.getElementById('btnBuyLaser');
    if (profile.laserUnlocked) { btnLaser.textContent = gunIdx === 3 ? 'EQUIPADA' : 'EQUIPAR AR-X'; btnLaser.classList.remove('btn-disabled'); }
    else { btnLaser.textContent = 'DESBLOQUEAR (350)'; btnLaser.classList.toggle('btn-disabled', profile.coins < 350); }

    const sBox = document.getElementById('skinsList'); sBox.innerHTML = '';
    SKINS.forEach((sk) => {
      const owned = profile.unlockedSkins.includes(sk.id), eq = profile.equippedSkin === sk.id;
      const row = document.createElement('div'); row.className = 'row-ctrl';
      const disabled = !owned && profile.coins < sk.cost;
      const label = eq ? 'EQUIPADA' : (owned ? 'USAR SKIN' : `COMPRAR (${sk.cost})`);
      row.innerHTML = `<span><strong>${sk.name}</strong></span><button class="tac-btn ${eq ? 'btn-active' : ''} ${disabled ? 'btn-disabled' : ''}" onclick="buyOrEquipSkin('${sk.id}')">${label}</button>`;
      sBox.appendChild(row);
    });
  }

  function syncHUD() {
    const sp = getSpace();
    btnSpace.textContent = sp.name;
    document.getElementById('btnSpRoom').classList.toggle('btn-active', profile.spaceId === 'room');
    document.getElementById('btnSpPatio').classList.toggle('btn-active', profile.spaceId === 'patio');
    document.getElementById('btnSpField').classList.toggle('btn-active', profile.spaceId === 'field');

    levelLabel.textContent = isSurvival ? `SUPERVIVENCIA • OLEADA ${survivalWave}` : `NV ${currentLevel.id} • ${currentLevel.name.toUpperCase()}`;
    scoreLabel.textContent = String(score).padStart(6, '0');
    coinsLabel.textContent = `MONEDAS: ${profile.coins}`;
    gunShortLabel.textContent = SHOTGUNS[gunIdx].short;

    const pending = Ret.countPendingRewards(profile);
    missionDot.textContent = pending;
    missionDot.classList.toggle('show', pending > 0);

    const cap = getEffectiveMagCap(), isLaser = !!SHOTGUNS[gunIdx].isLaser;
    if (shellsRow.children.length !== cap) {
      shellsRow.innerHTML = '';
      for (let i = 0; i < cap; i++) { const s = document.createElement('div'); s.className = 'shell-icon'; shellsRow.appendChild(s); }
    }
    for (let i = 0; i < cap; i++) shellsRow.children[i].className = 'shell-icon' + (isLaser ? ' laser' : '') + (i >= ammo ? ' used' : '');

    if (isSurvival) {
      hitGoalLabel.textContent = `VIDAS • BAJAS: ${runHits}`;
      duckBar.style.display = 'none'; heartsBar.style.display = 'block';
      heartsBar.textContent = '♥'.repeat(Math.max(0, survivalLives)) + '♡'.repeat(Math.max(0, 3 - survivalLives));
    } else {
      duckBar.style.display = 'flex'; heartsBar.style.display = 'none';
      hitGoalLabel.textContent = currentLevel.mode === 'BOSS' ? 'JEFE FINAL (6 IMPACTOS)' : `META ${runHits} / ${currentLevel.goalHits} (DE ${currentLevel.targetsTotal})`;
      if (duckBar.children.length !== slots.length) {
        duckBar.innerHTML = '';
        for (let i = 0; i < slots.length; i++) { const el = document.createElement('div'); el.className = 'duck-slot'; duckBar.appendChild(el); }
      }
      for (let i = 0; i < slots.length; i++) {
        const sl = duckBar.children[i]; sl.className = 'duck-slot';
        if (slots[i] === 1) sl.classList.add('hit');
        else if (slots[i] === -1) sl.classList.add('miss');
        else if (i >= launchedInLevel - activeTargets.length && i < launchedInLevel) sl.classList.add('active');
      }
    }

    if (slowMoRemaining > 0) { btnSlowMo.textContent = `LENTO ${slowMoRemaining.toFixed(1)}s`; btnSlowMo.classList.add('btn-active'); }
    else { btnSlowMo.textContent = `LENTO ${Math.floor(slowMoEnergy)}%`; btnSlowMo.classList.toggle('btn-active', slowMoEnergy >= 100); }

    fpsBadge.style.display = profile.showFps ? 'block' : 'none';
    document.getElementById('inpName').value = profile.playerName;
    document.getElementById('rngDistMult').value = profile.distMult;
    document.getElementById('lblDistMult').textContent = Math.round(profile.distMult * 100) + '%';
    document.getElementById('chkDistTag').checked = !!profile.showDistTags;
    document.getElementById('chkTapDuck').checked = !!profile.tapDuckAssist;
    document.getElementById('rngSpeed').value = profile.speedScale;
    document.getElementById('lblSpeedPct').textContent = Math.round(profile.speedScale * 100) + '%';
    document.getElementById('chkInvertYaw').checked = !!profile.invertYaw;
    document.getElementById('chkArMap').checked = !!profile.showArMap;
    document.getElementById('chkMotion').checked = !!profile.motionReload;
    document.getElementById('chkHaptic').checked = !!profile.haptics;
    document.getElementById('chkFps').checked = !!profile.showFps;
    document.getElementById('rngMaster').value = profile.masterVol;
    document.getElementById('rngSfx').value = profile.sfxVol;
    document.getElementById('lblMasterPct').textContent = Math.round(profile.masterVol * 100) + '%';
    document.getElementById('lblSfxPct').textContent = Math.round(profile.sfxVol * 100) + '%';
    document.getElementById('chkMute').checked = !!profile.muted;
    document.getElementById('lblBtFire').textContent = profile.btFire;
  }

  function spawnBurst(x, y, color, isShard) {
    let n = 0, max = isShard ? 14 : 12;
    for (let i = 0; i < particles.length && n < max; i++) {
      const f = particles[i];
      if (!f.active) {
        f.active = true; f.x = x; f.y = y;
        f.vx = (Math.random() - 0.5) * (isShard ? 340 : 240); f.vy = -100 - Math.random() * 140;
        f.rot = Math.random() * 6; f.vrot = (Math.random() - 0.5) * 15;
        f.color = isShard ? (n % 2 === 0 ? '#ea580c' : '#fed7aa') : (n % 3 === 0 ? '#ffffff' : color);
        f.life = isShard ? 0.7 : 0.95; f.isShard = !!isShard; n++;
      }
    }
  }

  function spawnPelletPattern(cx, cy, radius, isLaser) {
    let n = 0;
    for (let i = 0; i < pellets.length && n < (isLaser ? 5 : 8); i++) {
      const p = pellets[i];
      if (!p.active) {
        const ang = Math.random() * Math.PI * 2, r = Math.random() * radius * (isLaser ? 0.42 : 0.70);
        p.active = true; p.x = cx + Math.cos(ang) * r; p.y = cy + Math.sin(ang) * r; p.life = 0.22; p.isLaser = !!isLaser; n++;
      }
    }
  }

  function spawnFloatText(x, y, text, color) {
    for (let i = 0; i < floatTexts.length; i++) {
      const ft = floatTexts[i];
      if (!ft.active) { ft.active = true; ft.x = x; ft.y = y; ft.text = text; ft.color = color || '#ffdd57'; ft.life = 1.1; return; }
    }
  }

  function startRun(levelId, survivalMode) {
    isSurvival = !!survivalMode;
    if (isSurvival) {
      survivalLives = 3; survivalWave = 1;
      currentLevel = { id: 99, name: 'Supervivencia', mode: 'B', targetsTotal: 999, goalHits: 999, ducksPerWave: 1, speedMult: 0.58, duckScale: 1.08, flightSeconds: 12.0, allowOcclusion: true, nightMode: false, windStrength: 0, breeds: [0, 1] };
    } else {
      currentLevel = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, levelId - 1))];
      selectedLevelId = currentLevel.id;
    }
    score = 0; runHits = 0; combo = 0; launchedInLevel = 0; waveCountInMix = 0;
    slowMoEnergy = 100; slowMoRemaining = 0; slowMoTint.classList.remove('on');
    ammo = getEffectiveMagCap(); isReloading = false;
    slots = isSurvival ? [] : new Array(currentLevel.targetsTotal).fill(0);
    activeTargets = []; dog.state = 'HIDDEN';
    resultModal.classList.add('hidden'); levelsModal.classList.add('hidden'); quickMenuModal.classList.add('hidden');
    gameState = 'PLAYING';
    Ret.recordEvent(profile, 'level_start', isSurvival ? 'SURVIVAL' : currentLevel.id);
    syncHUD();
    launchNextWave();
  }

  function launchNextWave() {
    if (isSurvival) {
      if (survivalLives <= 0) { finishRun(); return; }
      currentLevel.ducksPerWave = survivalWave >= 3 ? 2 : 1;
      currentLevel.speedMult = Math.min(1.05, 0.56 + (survivalWave - 1) * 0.06);
      currentLevel.breeds = survivalWave >= 5 ? [1, 2, 3] : (survivalWave >= 3 ? [0, 1, 2] : [0, 1]);
      currentLevel.windStrength = survivalWave >= 6 ? 5.0 : 0;
      currentLevel.nightMode = survivalWave % 5 === 0;
    } else if (launchedInLevel >= currentLevel.targetsTotal) {
      finishRun(); return;
    }

    ammo = getEffectiveMagCap(); isReloading = false; waveCaughtCount = 0; activeTargets = [];
    const lv = currentLevel, sp = getSpace();
    const speedFactor = lv.speedMult * profile.speedScale;
    let waveMode = lv.mode;
    if (waveMode === 'MIX') { waveMode = (waveCountInMix % 2 === 0) ? 'B' : 'C'; waveCountInMix++; }

    if (waveMode === 'BOSS') {
      const slotIdx = launchedInLevel++;
      const anchor = window.RoomEnvAR.pickSpawnAnchor(camYaw, camPitch, sp);
      const startDist = Math.max(sp.minDist + 2.0, anchor.distMeters);
      activeTargets.push({
        kind: 'BOSS', slotIdx, breed: BREEDS[3], hp: lv.bossHp || 6, maxHp: lv.bossHp || 6, scale: lv.duckScale,
        yaw: anchor.yaw, pitch: Math.max(4, anchor.pitch + 5),
        distMeters: startDist, vDist: 1.4,
        vYaw: 14 * speedFactor, vPitch: 6 * speedFactor,
        turnTimer: 1.8, hideTimer: 3.8, soundTimer: 1.2, depthLayer: 'FRONT', wingPhase: 0, hitFlash: 0,
        state: 'FLYING', stateTimer: 0, flightTime: 0, maxFlight: lv.flightSeconds,
        screenX: -999, screenY: -999, apparentRadiusPx: 36, visible: false, occluded: false
      });
      Audio3D.play('QUACK', 0, startDist);
      setBanner(`¡JEFE FINAL a ${startDist.toFixed(0)}m! (6 impactos)`, true);
      syncHUD(); return;
    }

    const count = isSurvival ? lv.ducksPerWave : Math.min(lv.ducksPerWave, lv.targetsTotal - launchedInLevel);
    if (waveMode === 'C') {
      for (let i = 0; i < count; i++) {
        const slotIdx = launchedInLevel++;
        const anchor = window.RoomEnvAR.pickSpawnAnchor(camYaw, camPitch, sp);
        const dir = i === 0 ? -1 : 1;
        const startDist = sp.clayMin + i * 1.5;
        activeTargets.push({
          kind: 'CLAY', slotIdx, scale: lv.duckScale,
          yaw: wrapAngle180(anchor.yaw + dir * 5), pitch: Math.max(0, anchor.pitch + 2),
          distMeters: startDist, vDist: (sp.clayMax - startDist) / Math.max(2.6, lv.flightSeconds * 0.85),
          vYaw: dir * 11 * speedFactor, vPitch: 13 * speedFactor,
          state: 'FLYING', flightTime: 0, maxFlight: lv.flightSeconds, depthLayer: 'FRONT',
          screenX: -999, screenY: -999, apparentRadiusPx: 26, visible: false, occluded: false
        });
      }
      Audio3D.play('QUACK', 0, sp.clayMin);
      setBanner(`¡Platos (${sp.clayMin.toFixed(0)}m → ${sp.clayMax.toFixed(0)}m)!`, false);
    } else {
      let spawnLbl = sp.name;
      for (let i = 0; i < count; i++) {
        const slotIdx = launchedInLevel++;
        const bIdx = lv.breeds[Math.floor(Math.random() * lv.breeds.length)];
        const breed = BREEDS[bIdx];
        const anchor = window.RoomEnvAR.pickSpawnAnchor(camYaw, camPitch, sp);
        spawnLbl = anchor.label;
        const dir = Math.random() < 0.5 ? 1 : -1;
        const startDist = Math.max(sp.minDist, Math.min(sp.maxDist - 1, anchor.distMeters + i * 2.2));

        activeTargets.push({
          kind: 'DUCK', slotIdx, breed, scale: lv.duckScale,
          yaw: wrapAngle180(anchor.yaw + (i === 1 ? 10 : 0)), pitch: anchor.pitch,
          distMeters: startDist,
          vDist: (Math.random() < 0.65 ? 1 : -1) * (1.2 + Math.random() * 1.4),
          vYaw: dir * breed.speed * speedFactor,
          vPitch: (6 + Math.random() * 5) * speedFactor,
          turnTimer: 1.6 + Math.random() * 1.3, hideTimer: 3.4 + Math.random() * 2.0, soundTimer: 1.1 + Math.random() * 1.2,
          depthLayer: 'FRONT', wingPhase: Math.random() * 6, hitFlash: 0,
          state: 'FLYING', stateTimer: 0, flightTime: 0, maxFlight: lv.flightSeconds,
          screenX: -999, screenY: -999, apparentRadiusPx: 28, visible: false, occluded: false
        });
      }
      Audio3D.play('QUACK', 0, activeTargets[0].distMeters);
      setBanner(isSurvival ? `OLEADA ${survivalWave} • ${activeTargets[0].distMeters.toFixed(0)}m` : `¡Objetivo desde ${spawnLbl} (${activeTargets[0].distMeters.toFixed(0)}m)!`, false);
    }
    syncHUD();
  }

  function finishRun() {
    gameState = 'RESULT';
    if (isSurvival) {
      const coinsWon = Math.min(800, 40 + runHits * 25);
      profile.coins += coinsWon;
      if (score > profile.bestSurvival) profile.bestSurvival = score;
      saveProfile(); Audio3D.play(runHits >= 5 ? 'WIN' : 'LAUGH', 0, 5);
      document.getElementById('resultTitle').textContent = 'FIN DE SUPERVIVENCIA';
      document.getElementById('resultTitle').style.color = '#c084fc';
      document.getElementById('resultStars').textContent = `OLEADA ${survivalWave}`;
      document.getElementById('resultSummary').textContent = `Cazaste ${runHits} objetivos • Puntaje: ${score} (Record: ${profile.bestSurvival}) • +${coinsWon} monedas.`;
      document.getElementById('btnNextLevel').style.display = 'none';
      resultModal.classList.remove('hidden');
      window.SkyHuntNet.pushScore(profile.playerName, score, runHits, `SUP${survivalWave}`);
      syncHUD(); return;
    }

    const passed = runHits >= currentLevel.goalHits;
    if (passed) {
      let starsEarned = 1;
      if (runHits >= Math.ceil(currentLevel.targetsTotal * 0.8)) starsEarned = 2;
      if (runHits >= currentLevel.targetsTotal) starsEarned = 3;
      const coinsWon = currentLevel.rewardCoins + starsEarned * 30;
      profile.coins += coinsWon;
      if (!profile.stars[currentLevel.id] || starsEarned > profile.stars[currentLevel.id]) profile.stars[currentLevel.id] = starsEarned;
      if (currentLevel.id >= profile.unlockedLevel && currentLevel.id < LEVELS.length) profile.unlockedLevel = currentLevel.id + 1;
      if (score > profile.bestScore) profile.bestScore = score;
      Ret.recordEvent(profile, 'level_complete', currentLevel.id);
      saveProfile(); Audio3D.play('WIN', 0, 5);
      document.getElementById('resultTitle').textContent = currentLevel.id === 10 ? '¡CAMPEON TOTAL 3D!' : `¡NIVEL ${currentLevel.id} SUPERADO!`;
      document.getElementById('resultTitle').style.color = '#4ade80';
      document.getElementById('resultStars').textContent = '★'.repeat(starsEarned) + '☆'.repeat(3 - starsEarned);
      document.getElementById('resultSummary').textContent = `Acertaste ${runHits}/${currentLevel.targetsTotal} • Puntaje: ${score} • +${coinsWon} monedas.`;
      document.getElementById('btnNextLevel').style.display = currentLevel.id < LEVELS.length ? 'inline-flex' : 'none';
    } else {
      Ret.recordEvent(profile, 'level_fail', currentLevel.id);
      saveProfile(); Audio3D.play('LAUGH', 0, 5);
      document.getElementById('resultTitle').textContent = `NIVEL ${currentLevel.id} FALLADO`;
      document.getElementById('resultTitle').style.color = '#ff554a';
      document.getElementById('resultStars').textContent = '☆☆☆';
      document.getElementById('resultSummary').textContent = `Acertaste ${runHits}/${currentLevel.targetsTotal} (meta ${currentLevel.goalHits}). Prueba ZOOM 2x o LENTO para tiros lejanos.`;
      document.getElementById('btnNextLevel').style.display = 'none';
    }
    resultModal.classList.remove('hidden');
    window.SkyHuntNet.pushScore(profile.playerName, score, runHits, `NV${currentLevel.id}`);
    syncHUD();
  }

  function triggerFire(customX, customY) {
    Audio3D.ensure();
    if (gameState !== 'PLAYING') return;
    const now = performance.now(), gun = SHOTGUNS[gunIdx];
    if (isReloading || now - lastFireMs < gun.fireMs) return;

    if (ammo <= 0) {
      Audio3D.play('EMPTY', 0, 5); vibrate(10);
      setBanner('¡SIN CARTUCHOS! Agita el celular o toca RECARGAR', true); return;
    }

    lastFireMs = now; ammo--;
    anim.pumpKick = 1.0; anim.recoilPitch = 1.0 * gun.recoilKick; anim.muzzleAlpha = 1.0; screenShake = 5.0;
    if (!scopeOnlyMode) window.SkyHunt3D.ejectShotgunShell(gun, lastCamPos);

    shotFlash.style.opacity = '1'; setTimeout(() => { shotFlash.style.opacity = '0'; }, 55);
    Audio3D.play(gun.isLaser ? 'LASER' : 'SHOT', 0, 5);
    vibrate(24);

    const aimX = typeof customX === 'number' ? customX : canvas.width * 0.5;
    const aimY = typeof customY === 'number' ? customY : canvas.height * 0.5;
    const hitRadius = getEffectiveSpreadPx() * (zoomLevel > 1 ? 1.15 : 1.0);
    spawnPelletPattern(aimX, aimY, hitRadius, gun.isLaser);

    let hitAny = false;
    activeTargets.forEach((t) => {
      if (t.state !== 'FLYING' || !t.visible || t.occluded) return;
      const targetBonusRad = Math.max(22, t.apparentRadiusPx || 24);
      if (Math.hypot(t.screenX - aimX, t.screenY - aimY) <= hitRadius + targetBonusRad) {
        hitAny = true;
        combo++;
        slowMoEnergy = Math.min(100, slowMoEnergy + 28);
        const pan = Math.max(-1, Math.min(1, (t.screenX / canvas.width) * 2 - 1));
        const isLongShot = t.distMeters >= 14.0;
        const distMult = isLongShot ? 1.5 : 1.0;

        Ret.recordEvent(profile, 'target_hit', 1);
        Ret.recordEvent(profile, 'combo_reached', combo);
        if (isLongShot) Ret.recordEvent(profile, 'long_shot', t.distMeters);

        if (t.kind === 'BOSS') {
          t.hp--; t.hitFlash = 1.0;
          spawnBurst(t.screenX, t.screenY, '#facc15', false);
          Audio3D.play('HIT', pan, 6);
          if (t.hp <= 0) {
            t.state = 'HIT_SHOCK'; t.stateTimer = 0.35;
            if (!isSurvival) slots[t.slotIdx] = 1;
            runHits++; waveCaughtCount++; score += Math.round(10000 * distMult);
            spawnFloatText(t.screenX, t.screenY - 30, `¡JEFE DERROTADO (${t.distMeters.toFixed(1)}m)!`, '#4ade80');
          } else {
            spawnFloatText(t.screenX, t.screenY - 26, `IMPACTO ${t.distMeters.toFixed(1)}m | HP ${t.hp}/${t.maxHp}`, '#ffdd57');
          }
        } else if (t.kind === 'CLAY') {
          t.state = 'CAUGHT'; if (!isSurvival) slots[t.slotIdx] = 1;
          runHits++; waveCaughtCount++;
          const pts = Math.round(1000 * Math.min(3, combo) * distMult); score += pts;
          spawnBurst(t.screenX, t.screenY, '#ea580c', true);
          spawnFloatText(t.screenX, t.screenY - 22, isLongShot ? `¡LEJANO ${t.distMeters.toFixed(0)}m +${pts}!` : `+${pts} (${t.distMeters.toFixed(1)}m)`, isLongShot ? '#2ef2b8' : '#ffdd57');
          Audio3D.play('CLAY_SHATTER', pan, t.distMeters);
        } else {
          t.state = 'HIT_SHOCK'; t.stateTimer = 0.25;
          if (!isSurvival) slots[t.slotIdx] = 1;
          runHits++; waveCaughtCount++;
          const pts = Math.round(t.breed.basePts * Math.min(3, combo) * distMult); score += pts;
          if (isSurvival && t.breed.basePts >= 2500 && survivalLives < 3) {
            survivalLives++; spawnFloatText(t.screenX, t.screenY - 46, '+1 VIDA ♥', '#4ade80');
          }
          spawnBurst(t.screenX, t.screenY, t.breed.body, false);
          spawnFloatText(t.screenX, t.screenY - 24, isLongShot ? `¡TIRO LEJANO ${t.distMeters.toFixed(0)}m +${pts}!` : `+${pts} (${t.distMeters.toFixed(1)}m)`, isLongShot ? '#2ef2b8' : '#ffdd57');
          Audio3D.play('HIT', pan, 6);
        }

        if (isSurvival) Ret.recordEvent(profile, 'survival_hits', runHits);
        saveProfile(); vibrate([18, 20, 34]);
        hitmarker.classList.add('show'); setTimeout(() => hitmarker.classList.remove('show'), 140);
      }
    });

    if (hitAny) {
      if (combo >= 2) { comboBadge.textContent = `COMBO x${combo}!`; comboBadge.classList.add('show'); }
      setBanner('¡IMPACTO CONFIRMADO!', false);
    } else {
      combo = 0; comboBadge.classList.remove('show');
      if (ammo === 0) {
        const alive = activeTargets.filter((t) => t.state === 'FLYING');
        if (alive.length > 0 && currentLevel.mode !== 'BOSS') {
          alive.forEach((d) => { d.maxFlight = d.flightTime; d.depthLayer = 'FRONT'; });
          setBanner('¡SIN BALAS! ESCAPAN', true);
        } else if (currentLevel.mode === 'BOSS') triggerReload();
      }
    }
    syncHUD();
  }

  function triggerReload() {
    Audio3D.ensure();
    if (gameState !== 'PLAYING' || isReloading) return;
    const cap = getEffectiveMagCap();
    if (ammo >= cap) return;
    isReloading = true; Audio3D.play('RELOAD', 0, 5); vibrate(14); setBanner('Recargando...', false);
    const start = performance.now(), dur = getEffectiveReloadMs();
    function step(ts) {
      const p = Math.min(1, (ts - start) / dur);
      anim.reloadTilt = p < 0.5 ? p * 2 : (1 - p) * 2;
      anim.pumpKick = p > 0.65 ? Math.sin(((p - 0.65) / 0.35) * Math.PI) : 0;
      if (p < 1) requestAnimationFrame(step);
      else { ammo = cap; isReloading = false; anim.reloadTilt = 0; anim.pumpKick = 0; Audio3D.play('RELOAD', 0, 5); setBanner('¡Arma lista!', false); syncHUD(); }
    }
    requestAnimationFrame(step);
  }

  function activateSlowMo() {
    Audio3D.ensure();
    if (gameState !== 'PLAYING' || slowMoRemaining > 0 || slowMoEnergy < 40) return;
    slowMoRemaining = getSlowMoDuration() * (slowMoEnergy / 100);
    slowMoEnergy = 0; slowMoTint.classList.add('on');
    Audio3D.play('SLOWMO', 0, 5); vibrate(25);
    Ret.recordEvent(profile, 'slowmo_used', 1); saveProfile();
    setBanner('¡CAMARA LENTA ACTIVA!', false); syncHUD();
  }

  function switchShotgun() {
    if (isReloading) return;
    const maxGuns = profile.laserUnlocked ? SHOTGUNS.length : 3;
    gunIdx = (gunIdx + 1) % maxGuns; ammo = getEffectiveMagCap();
    setBanner('Equipada: ' + SHOTGUNS[gunIdx].name, false); syncHUD();
  }

  function buyUpgrade(key) {
    Audio3D.ensure();
    const u = profile.upgrades, base = { spread: 120, reload: 120, ammo: 250, slow: 180 }[key];
    const maxLv = { spread: 5, reload: 5, ammo: 3, slow: 4 }[key];
    if (!base || u[key] >= maxLv) return;
    const cost = base * u[key]; if (profile.coins < cost) return;
    profile.coins -= cost; u[key]++; saveProfile(); Audio3D.play('WIN', 0, 5); vibrate([15, 25]); renderWorkshop(); syncHUD();
  }

  function buyOrEquipLaser() {
    Audio3D.ensure();
    if (profile.laserUnlocked) { gunIdx = 3; ammo = getEffectiveMagCap(); setBanner('Equipado: Rifle Pulso AR-X', false); renderWorkshop(); syncHUD(); return; }
    if (profile.coins < 350) return;
    profile.coins -= 350; profile.laserUnlocked = true; gunIdx = 3; ammo = getEffectiveMagCap();
    saveProfile(); Audio3D.play('WIN', 0, 5); vibrate([20, 30]); renderWorkshop(); syncHUD();
  }

  function buyOrEquipSkin(skinId) {
    Audio3D.ensure();
    const sk = SKINS.find((x) => x.id === skinId); if (!sk) return;
    if (profile.unlockedSkins.includes(skinId)) { profile.equippedSkin = skinId; saveProfile(); setBanner('Skin equipada: ' + sk.name, false); renderWorkshop(); return; }
    if (profile.coins < sk.cost) return;
    profile.coins -= sk.cost; profile.unlockedSkins.push(skinId); profile.equippedSkin = skinId;
    saveProfile(); Audio3D.play('WIN', 0, 5); renderWorkshop(); syncHUD();
  }

  function claimDailyCalendar() {
    Audio3D.ensure(); const rew = Ret.claimCalendarDay(profile);
    if (rew > 0) { saveProfile(); Audio3D.play('MISSION', 0, 5); setBanner(`¡Calendario +${rew} monedas!`, false); renderMissionsModal(); syncHUD(); }
  }
  function claimMissionBtn(id) {
    Audio3D.ensure(); const rew = Ret.claimMission(profile, id);
    if (rew > 0) { saveProfile(); Audio3D.play('MISSION', 0, 5); setBanner(`¡Mision +${rew} monedas!`, false); renderMissionsModal(); syncHUD(); }
  }
  function claimAchievementBtn(id) {
    Audio3D.ensure(); const rew = Ret.claimAchievement(profile, id);
    if (rew > 0) { saveProfile(); Audio3D.play('MISSION', 0, 5); setBanner(`¡Logro +${rew} monedas!`, false); renderMissionsModal(); syncHUD(); }
  }

  function toggleScopeMode() { scopeOnlyMode = !scopeOnlyMode; anim.scopeOnlyMode = scopeOnlyMode; btnScope.classList.toggle('btn-active', scopeOnlyMode); btnScope.textContent = scopeOnlyMode ? 'ARMA' : 'MIRA'; }
  function togglePinToolbar(show) { pinToolbar.classList.toggle('hidden', !show); if (show) setBanner('Apunta a tu cama, mesa o ventana y fijala', false); }
  function openPinFromSettings() { openSettings(false); togglePinToolbar(true); }
  function pinRoomObject(label, role) {
    const sp = getSpace();
    window.RoomEnvAR.pinCurrentCenterObject(camYaw, camPitch, label, role, role === 'PORTAL' ? sp.minDist + 2 : sp.minDist * 0.7);
    Ret.recordEvent(profile, 'pin_added', window.RoomEnvAR.getPinnedCount()); saveProfile();
    vibrate(14); setBanner(`${label} fijado en 360°`, false); syncHUD();
  }
  function clearRoomPins() { window.RoomEnvAR.clearPinnedObjects(); setBanner('Muebles fijados borrados', false); }

  async function activateAiDetector() {
    Audio3D.ensure(); const btn = document.getElementById('btnLoadAi'); btn.textContent = 'CARGANDO...';
    const ok = await window.RoomEnvAR.enableAiFurnitureDetector((m) => setBanner(m, false));
    btn.textContent = ok ? 'IA ACTIVA' : 'REINTENTAR';
  }

  async function playSelectedLevel(realCamera, survivalMode) {
    Audio3D.ensure();
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      try { await DeviceMotionEvent.requestPermission(); } catch (_) {}
    }
    if (realCamera) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false
        });
        video.srcObject = stream; video.style.display = 'block'; useCamera = true;
        if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
        if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
        window.RoomEnvAR.enableAiFurnitureDetector((m) => setBanner(m, false));
      } catch (_) {
        useCamera = false; video.style.display = 'none';
        setBanner('Camara requiere HTTPS: jugando en Sala Simulada', false);
      }
    } else {
      useCamera = false; video.style.display = 'none';
      window.RoomEnvAR.clearPinnedObjects();
      window.RoomEnvAR.pinCurrentCenterObject(0, -10, 'CAMA', 'COVER', 5.0);
      window.RoomEnvAR.pinCurrentCenterObject(-26, 12, 'VENTANA', 'PORTAL', 9.0);
      window.RoomEnvAR.pinCurrentCenterObject(28, -4, 'MESA', 'COVER', 6.0);
    }
    recenterGyro();
    startRun(selectedLevelId, survivalMode);
  }

  function openQuickMenu(show) { quickMenuModal.classList.toggle('hidden', !show); }
  function openFromMenu(dest) {
    openQuickMenu(false);
    if (dest === 'levels') openLevelsModal(true);
    else if (dest === 'workshop') openWorkshopModal(true);
    else if (dest === 'pin') togglePinToolbar(true);
    else if (dest === 'lobby') openLobby(true);
    else if (dest === 'settings') openSettings(true);
  }
  function recenterFromMenu() { openQuickMenu(false); recenterGyro(); }

  function retryCurrentRun() { startRun(currentLevel.id, isSurvival); }
  function goToNextLevel() { startRun(Math.min(LEVELS.length, currentLevel.id + 1), false); }
  function openLevelsFromResult() { resultModal.classList.add('hidden'); openLevelsModal(true); }
  function openLevelsModal(show) { if (show) renderLevelGrid(); levelsModal.classList.toggle('hidden', !show); }
  function openMissionsModal(show) { if (show) renderMissionsModal(); missionsModal.classList.toggle('hidden', !show); }
  function openWorkshopModal(show) { if (show) renderWorkshop(); workshopModal.classList.toggle('hidden', !show); }
  function openLobby(show) { lobbyModal.classList.toggle('hidden', !show); }
  function openSettings(show) { settingsModal.classList.toggle('hidden', !show); }

  function saveSettingsUI() {
    profile.playerName = (document.getElementById('inpName').value || 'CAZADOR_S22').trim().slice(0, 14);
    profile.distMult = parseFloat(document.getElementById('rngDistMult').value) || 1.0;
    profile.showDistTags = document.getElementById('chkDistTag').checked;
    profile.tapDuckAssist = document.getElementById('chkTapDuck').checked;
    profile.speedScale = parseFloat(document.getElementById('rngSpeed').value) || 1.0;
    profile.invertYaw = document.getElementById('chkInvertYaw').checked;
    profile.showArMap = document.getElementById('chkArMap').checked;
    profile.motionReload = document.getElementById('chkMotion').checked;
    profile.haptics = document.getElementById('chkHaptic').checked;
    profile.showFps = document.getElementById('chkFps').checked;
    profile.masterVol = parseFloat(document.getElementById('rngMaster').value);
    profile.sfxVol = parseFloat(document.getElementById('rngSfx').value);
    profile.muted = document.getElementById('chkMute').checked;
    Audio3D.setVolumes(profile.masterVol, profile.sfxVol, profile.muted);
    saveProfile(); syncHUD();
  }

  function restorePurchasesAction() { setBanner(Ret.AdBridge.restorePurchasesOfflineSafe(), false); }
  function learnBluetooth(target) { btLearn = target; setBanner('Presiona tu boton Bluetooth o S-Pen ahora...', false); }
  function recenterGyro() { camYaw = 0; pitchZeroOffset = lastRawGravityPitch; camPitch = 6; setBanner('Mira y horizonte centrados', false); }

  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function renderRoster(roster) {
    const arr = Object.values(roster || {}).sort((a, b) => b.score - a.score);
    if (arr.length === 0) { rosterBox.innerHTML = '<div style="opacity:0.75;">Jugando en solitario.</div>'; return; }
    const net = window.SkyHuntNet.getState();
    let html = `<div style="color:#ffdd57; font-weight:800; margin-bottom:6px;">Sala ${net.roomCode} (${arr.length}/10)</div>`;
    arr.forEach((p, idx) => { html += `<div class="roster-row"><span>#${idx + 1} ${escapeHtml(p.name)} (${p.mode})</span><span>${p.score} pts</span></div>`; });
    rosterBox.innerHTML = html;
  }

  window.SkyHuntNet.setListener((evt) => {
    if (evt.type === 'ROOM_READY') setBanner(evt.isHost ? `Sala ${evt.roomCode} creada` : `Unido a sala ${evt.roomCode}`, false);
    else if (evt.type === 'ROSTER_SYNC') renderRoster(evt.roster);
    else if (evt.type === 'DUCK_STEER') {
      activeTargets.forEach((t) => {
        if ((t.kind === 'DUCK' || t.kind === 'BOSS') && t.state === 'FLYING') {
          t.vYaw = Math.max(-26, Math.min(26, t.vYaw + (evt.dx || 0) * 10));
          t.vPitch = Math.max(-18, Math.min(18, t.vPitch + (evt.dy || 0) * 8));
        }
      });
    } else if (evt.type === 'ERROR') setBanner(evt.message, true);
  });

  async function hostRoom() { Audio3D.ensure(); saveSettingsUI(); try { const c = await window.SkyHuntNet.createRoom(profile.playerName); setBanner('Sala creada: ' + c, false); } catch (e) { setBanner(e.message || 'Error', true); } }
  async function joinRoom() { Audio3D.ensure(); saveSettingsUI(); try { await window.SkyHuntNet.joinRoom(document.getElementById('inpCode').value, profile.playerName); } catch (e) { setBanner(e.message || 'Error', true); } }
  function leaveRoom() { window.SkyHuntNet.cleanup(); renderRoster({}); setBanner('Saliste de la sala', false); }
  function steerHostDuck(dx, dy) { window.SkyHuntNet.sendDuckSteer(dx, dy); vibrate(10); }

  function drawSimulatedRoom(w, h) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1e293b'); grad.addColorStop(0.72, '#334155'); grad.addColorStop(1, '#1e1b18');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    const floorY = h * 0.78 + (camPitch - 6) * 4;
    ctx.fillStyle = '#473325'; ctx.fillRect(0, floorY, w, h - floorY);
    const zones = window.RoomEnvAR.getZones();
    for (let i = 0; i < zones.length; i++) {
      const z = zones[i], rx = z.x * w, ry = z.y * h, rw = z.w * w, rh = z.h * h;
      if (z.role === 'PORTAL') { ctx.fillStyle = '#38bdf8'; ctx.fillRect(rx, ry, rw, rh); ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 4; ctx.strokeRect(rx, ry, rw, rh); }
      else { ctx.fillStyle = '#292524'; ctx.fillRect(rx, ry, rw, rh); ctx.fillStyle = '#44403c'; ctx.fillRect(rx, ry, rw, 10); }
    }
  }

  function drawClayPigeon(c) {
    const persp = window.SkyHuntDucks3D.getPerspectiveFactor(c.distMeters, zoomLevel);
    const scale = Math.max(0.28, persp * (c.scale || 1.0) * 1.15);
    c.apparentRadiusPx = Math.max(15, 28 * scale);

    ctx.save(); ctx.translate(c.screenX, c.screenY); ctx.scale(scale, scale);
    ctx.fillStyle = '#ea580c'; ctx.beginPath(); ctx.ellipse(0, 0, 28, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb923c'; ctx.beginPath(); ctx.ellipse(0, -3, 19, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, 28, 10, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    if (profile.showDistTags && c.state === 'FLYING') {
      ctx.save(); ctx.font = '800 10.5px sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(6,14,24,0.75)';
      ctx.beginPath(); ctx.roundRect(c.screenX - 22, c.screenY - 28, 44, 14, 5); ctx.fill();
      ctx.fillStyle = '#ffdd57'; ctx.fillText(`${c.distMeters.toFixed(1)}m`, c.screenX, c.screenY - 17.5);
      ctx.restore();
    }
  }

  function drawMascotDog(w, h) {
    if (dog.state === 'HIDDEN') return;
    const dogX = dog.coverAnchorX * w, coverLineY = window.RoomEnvAR.getRealCoverTopY(dogX, w, h);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, coverLineY); ctx.clip();
    ctx.translate(dogX, coverLineY + 70 - dog.yProgress * 124);
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.roundRect(-36, 10, 72, 86, 18); ctx.fill();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(0, 48, 20, 28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c26114'; ctx.beginPath(); ctx.arc(0, -10, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.beginPath(); ctx.ellipse(-29, -4, 10, 22, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(29, -4, 10, 22, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.ellipse(0, 2, 17, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1b18'; ctx.beginPath(); ctx.ellipse(0, -4, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-11, -17, 6, 0, Math.PI * 2); ctx.arc(11, -17, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-10, -17, 3, 0, Math.PI * 2); ctx.arc(12, -17, 3, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    if (dog.state === 'LAUGH') {
      const b = Math.sin(performance.now() * 0.03) * 4;
      ctx.fillStyle = '#7f1d1d'; ctx.beginPath(); ctx.arc(0, 8 + b * 0.3, 11, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#ffdd57'; ctx.fillText('JA! JA! JA!', 0, -50 + b);
    } else {
      ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.ellipse(40, -22, 16, 9, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#4ade80'; ctx.fillText(dog.caughtCount >= 2 ? '¡DOBLE CAZA!' : '¡BUEN TIRO!', 0, -50);
    }
    ctx.restore();
  }

  function drawCompassRadar() {
    const rw = compassCanvas.width, rh = compassCanvas.height;
    compassCtx.clearRect(0, 0, rw, rh);
    compassCtx.strokeStyle = 'rgba(255,221,87,0.85)'; compassCtx.lineWidth = 2;
    compassCtx.beginPath(); compassCtx.moveTo(rw * 0.5, 2); compassCtx.lineTo(rw * 0.5, rh - 2); compassCtx.stroke();

    compassCtx.strokeStyle = 'rgba(255,255,255,0.22)'; compassCtx.lineWidth = 1;
    for (let deg = -90; deg <= 90; deg += 30) {
      if (deg === 0) continue;
      const x = rw * 0.5 + (deg / 90) * (rw * 0.46);
      compassCtx.beginPath(); compassCtx.moveTo(x, rh - 7); compassCtx.lineTo(x, rh - 2); compassCtx.stroke();
    }

    for (let i = 0; i < activeTargets.length; i++) {
      const t = activeTargets[i];
      if (t.state !== 'FLYING') continue;
      const rel = wrapAngle180(t.yaw - camYaw);
      const clamped = Math.max(-90, Math.min(90, rel));
      const x = rw * 0.5 + (clamped / 90) * (rw * 0.45);
      compassCtx.fillStyle = t.kind === 'BOSS' ? '#ffdd57' : (t.kind === 'CLAY' ? '#fb923c' : '#ff3b30');
      compassCtx.beginPath(); compassCtx.arc(x, rh * 0.5, t.kind === 'BOSS' ? 6 : 4.5, 0, Math.PI * 2); compassCtx.fill();
      compassCtx.fillStyle = '#fff'; compassCtx.font = 'bold 9px sans-serif'; compassCtx.textAlign = 'center';
      compassCtx.fillText(`${Math.round(t.distMeters)}m`, x, rh * 0.5 - 6);
    }
  }

  function drawOffscreenEdgePointer(t, w, h) {
    const dx = t.screenX - w * 0.5, dy = t.screenY - h * 0.5;
    const ang = Math.atan2(dy, dx);
    const padX = 56, padY = 66;
    const maxW = w * 0.5 - padX, maxH = h * 0.5 - padY;
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const scale = Math.min(
      Math.abs(cos) > 0.001 ? maxW / Math.abs(cos) : 9999,
      Math.abs(sin) > 0.001 ? maxH / Math.abs(sin) : 9999
    );
    const px = w * 0.5 + cos * scale, py = h * 0.5 + sin * scale;

    ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
    ctx.fillStyle = '#ff3b30'; ctx.strokeStyle = '#ffdd57'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-10, -10); ctx.lineTo(-6, 0); ctx.lineTo(-10, 10); ctx.closePath();
    ctx.fill(); ctx.stroke(); ctx.restore();

    ctx.save(); ctx.font = '900 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6, 14, 24, 0.85)';
    ctx.beginPath(); ctx.roundRect(px - 22, py + 12, 44, 15, 6); ctx.fill();
    ctx.fillStyle = '#ffdd57'; ctx.fillText(`${Math.round(t.distMeters)}m`, px, py + 23);
    ctx.restore();
  }

  function updateTargets(dt) {
    const w = canvas.width, h = canvas.height;
    const sp = getSpace();
    const fovX = sp.fovX / zoomLevel, fovY = sp.fovY / zoomLevel;
    const simDt = slowMoRemaining > 0 ? dt * 0.38 : dt;
    const zones = window.RoomEnvAR.getZones();
    const spreadRad = getEffectiveSpreadPx() * (zoomLevel > 1 ? 1.15 : 1.0);

    let lockedAny = false, nearestToCenter = null, nearestPx = 9999;
    let allFinished = activeTargets.length > 0, lastFallX = 0.5;

    for (let i = 0; i < activeTargets.length; i++) {
      const t = activeTargets[i];
      if (t.kind !== 'CLAY') t.wingPhase += simDt * 13;
      if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt * 5);

      const relYaw = wrapAngle180(t.yaw - camYaw);
      const relPitch = t.pitch - camPitch;
      const spatialPan = Math.max(-1, Math.min(1, relYaw / 50));

      if (t.state === 'FLYING') {
        allFinished = false; t.flightTime += simDt;
        if (t.kind === 'CLAY') {
          t.yaw = wrapAngle180(t.yaw + (t.vYaw + currentLevel.windStrength) * simDt);
          t.vPitch -= 5.8 * simDt; t.pitch += t.vPitch * simDt;
          t.distMeters = Math.min(sp.clayMax + 4, t.distMeters + t.vDist * simDt);
          if (t.flightTime >= t.maxFlight || t.pitch < -22) {
            t.state = 'ESCAPED';
            if (isSurvival) survivalLives--; else slots[t.slotIdx] = -1;
            syncHUD();
          }
        } else {
          t.turnTimer -= simDt; t.hideTimer -= simDt; t.soundTimer -= dt;
          if (t.soundTimer <= 0) {
            t.soundTimer = 1.6 + Math.random() * 1.4;
            Audio3D.play(Math.random() < 0.55 ? 'QUACK' : 'FLAP', spatialPan, t.distMeters);
          }

          if (currentLevel.allowOcclusion && t.hideTimer <= 0) {
            t.depthLayer = t.depthLayer === 'BEHIND' ? 'FRONT' : 'BEHIND';
            t.hideTimer = t.depthLayer === 'BEHIND' ? 1.2 : 2.8;
          }

          t.distMeters += (t.vDist || 0) * simDt;
          if (t.distMeters < sp.minDist) { t.distMeters = sp.minDist; t.vDist = Math.abs(t.vDist || 1.4); }
          if (t.distMeters > sp.maxDist) { t.distMeters = sp.maxDist; t.vDist = -Math.abs(t.vDist || 1.4); }

          if (t.flightTime >= t.maxFlight) {
            t.depthLayer = 'FRONT'; t.vPitch = 26; t.pitch += t.vPitch * simDt; t.distMeters += 3.5 * simDt;
            if (t.pitch > 60) {
              t.state = 'ESCAPED';
              if (isSurvival) survivalLives--; else slots[t.slotIdx] = -1;
              syncHUD();
            }
          } else {
            if (t.turnTimer <= 0) {
              t.turnTimer = 1.6 + Math.random() * 1.4;
              if (Math.random() < 0.52) t.vYaw *= -1;
              if (Math.random() < 0.45) t.vDist *= -1;
              t.vPitch = (Math.random() - 0.45) * 11 * currentLevel.speedMult;
            }
            const maxArc = sp.arcLimit + (currentLevel.id >= 6 ? 12 : 0);
            if (Math.abs(relYaw) > maxArc) t.vYaw = relYaw > 0 ? -Math.abs(t.vYaw) : Math.abs(t.vYaw);
            const angularDistScale = Math.max(0.55, Math.min(1.05, 9.5 / Math.max(5.5, t.distMeters)));
            t.yaw = wrapAngle180(t.yaw + (t.vYaw * angularDistScale + currentLevel.windStrength * 0.35) * simDt);
            t.pitch += t.vPitch * simDt;
            if (t.pitch < -2) { t.pitch = -2; t.vPitch = Math.abs(t.vPitch); }
            if (t.pitch > 30) { t.pitch = 30; t.vPitch = -Math.abs(t.vPitch); }
          }
        }
      } else if (t.state === 'HIT_SHOCK') {
        allFinished = false; t.stateTimer -= dt; if (t.stateTimer <= 0) t.state = 'FALLING';
      } else if (t.state === 'FALLING') {
        allFinished = false; t.pitch -= 54 * dt;
        const coverY = window.RoomEnvAR.getRealCoverTopY(t.screenX, w, h);
        if (t.screenY > coverY + 24 || t.pitch < -34) {
          t.state = 'CAUGHT'; lastFallX = Math.max(0.22, Math.min(0.78, t.screenX / w));
        }
      }

      t.screenX = w * 0.5 + (relYaw / (fovX * 0.5)) * (w * 0.5);
      t.screenY = h * 0.5 - (relPitch / (fovY * 0.5)) * (h * 0.5);
      t.visible = t.screenX > -40 && t.screenX < w + 40 && t.screenY > -40 && t.screenY < h + 40;

      if (t.kind !== 'CLAY' && t.state === 'FLYING' && t.visible) {
        const nx = t.screenX / w, ny = t.screenY / h;
        for (let zIdx = 0; zIdx < zones.length; zIdx++) {
          const z = zones[zIdx];
          if (z.role === 'WALL' && nx >= z.x && nx <= z.x + z.w && ny >= z.y && ny <= z.y + z.h) {
            t.vYaw = nx < 0.5 ? Math.abs(t.vYaw) : -Math.abs(t.vYaw);
          }
        }
      }

      const occ = (t.visible && t.state === 'FLYING')
        ? window.RoomEnvAR.getOcclusionAt(t.screenX, t.screenY, w, h, t.distMeters, t.depthLayer, currentLevel.allowOcclusion)
        : null;
      t.occluded = !!occ;

      if (t.state === 'FLYING' || t.state === 'HIT_SHOCK' || t.state === 'FALLING') {
        if (t.visible) {
          const coverY = window.RoomEnvAR.getRealCoverTopY(t.screenX, w, h);
          if (t.occluded) {
            ctx.save(); ctx.globalAlpha = 0.24;
            window.SkyHuntDucks3D.renderDuck3D(ctx, t, coverY, zoomLevel, false);
            ctx.restore();
          } else {
            ctx.save();
            if (t.state === 'FALLING') { ctx.beginPath(); ctx.rect(0, 0, w, coverY); ctx.clip(); }
            if (t.kind === 'CLAY') drawClayPigeon(t);
            else window.SkyHuntDucks3D.renderDuck3D(ctx, t, coverY, zoomLevel, profile.showDistTags);
            ctx.restore();

            if (t.state === 'FLYING') {
              const distCenter = Math.hypot(t.screenX - w * 0.5, t.screenY - h * 0.5);
              if (distCenter < nearestPx) { nearestPx = distCenter; nearestToCenter = t; }
              if (distCenter <= spreadRad + Math.max(22, t.apparentRadiusPx || 24)) lockedAny = true;
            }
          }
        } else if (t.state === 'FLYING') {
          drawOffscreenEdgePointer(t, w, h);
        }
      }
    }

    reticle.classList.toggle('locked', lockedAny);
    rangefinderPill.classList.toggle('locked', lockedAny);
    if (nearestToCenter) {
      const bonusTag = nearestToCenter.distMeters >= 14.0 ? ' ★ LEJANO' : '';
      rangefinderPill.textContent = `DIST: ${nearestToCenter.distMeters.toFixed(1)} m${bonusTag}`;
    } else if (activeTargets.length > 0 && activeTargets[0].state === 'FLYING') {
      rangefinderPill.textContent = `BUSCANDO (${activeTargets[0].distMeters.toFixed(0)} m)`;
    } else {
      rangefinderPill.textContent = `ESPACIO: ${sp.minDist.toFixed(0)}-${sp.maxDist.toFixed(0)} m`;
    }

    drawCompassRadar();

    if (gameState === 'PLAYING' && allFinished && dog.state === 'HIDDEN') {
      if (isSurvival) {
        if (survivalLives <= 0) { finishRun(); return; }
        survivalWave++; gameState = 'WAVE_WAIT'; waveWaitTimer = 0.85;
      } else if (currentLevel.mode === 'C') {
        gameState = 'WAVE_WAIT'; waveWaitTimer = 0.75;
      } else {
        dog.state = waveCaughtCount > 0 ? 'CATCH' : 'LAUGH';
        dog.yProgress = 0; dog.timer = 1.4; dog.caughtCount = waveCaughtCount; dog.coverAnchorX = lastFallX;
        Audio3D.play(waveCaughtCount > 0 ? 'WIN' : 'LAUGH', 0, 5);
      }
    }

    if (dog.state === 'CATCH' || dog.state === 'LAUGH') {
      dog.timer -= dt;
      if (dog.timer > 1.0) dog.yProgress = Math.min(1, dog.yProgress + dt * 4.0);
      else if (dog.timer < 0.28) dog.yProgress = Math.max(0, dog.yProgress - dt * 4.0);
      if (dog.timer <= 0) { dog.state = 'HIDDEN'; if (gameState === 'PLAYING') launchNextWave(); }
    }
  }

  function drawNightFlashlight(w, h) {
    if (!currentLevel.nightMode) return;
    ctx.save();
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 95, w * 0.5, h * 0.5, Math.max(w, h) * 0.52);
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(0.55, 'rgba(2,8,18,0.72)'); grad.addColorStop(1, 'rgba(0,3,10,0.94)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h); ctx.restore();
  }

  function updateFx(dt) {
    for (let i = 0; i < pellets.length; i++) {
      const p = pellets[i]; if (!p.active) continue;
      p.life -= dt; if (p.life <= 0) { p.active = false; continue; }
      ctx.fillStyle = p.isLaser ? `rgba(46, 242, 184, ${p.life * 4.5})` : `rgba(255, 235, 140, ${p.life * 4.5})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.isLaser ? 4.2 : 3.2, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < particles.length; i++) {
      const f = particles[i]; if (!f.active) continue;
      f.life -= dt; if (f.life <= 0) { f.active = false; continue; }
      f.vy += (f.isShard ? 520 : 240) * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vrot * dt;
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.fillStyle = f.color;
      if (f.isShard) ctx.fillRect(-5, -3, 10, 6); else { ctx.beginPath(); ctx.ellipse(0, 0, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    ctx.font = '900 18px sans-serif'; ctx.textAlign = 'center';
    for (let i = 0; i < floatTexts.length; i++) {
      const ft = floatTexts[i]; if (!ft.active) continue;
      ft.life -= dt; if (ft.life <= 0) { ft.active = false; continue; }
      ft.y -= 44 * dt;
      ctx.save(); ctx.globalAlpha = Math.min(1, ft.life * 1.4);
      ctx.fillStyle = '#000'; ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
      ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y); ctx.restore();
    }
  }

  // GIROSCOPIO HIBRIDO v0.6 (Corrige el bug de eje vertical observado en tu video del S22 Ultra):
  // - Pitch (arriba/abajo): inclinacion fisica absoluta por gravedad en eje Z (0 deriva, 0 saltos).
  // - Yaw (izq/der): integracion suave en rotationRate.beta con deteccion automatica Landscape Izq/Der.
  let lastMotionTs = 0, lastShakeMs = 0;
  window.addEventListener('devicemotion', (e) => {
    const now = performance.now(), dtM = lastMotionTs ? Math.min(0.05, (now - lastMotionTs) / 1000) : 0.016;
    lastMotionTs = now;
    const acc = e.accelerationIncludingGravity;
    const rr = e.rotationRate;
    const landscape = window.innerWidth >= window.innerHeight;

    if (acc && typeof acc.z === 'number') {
      const g = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
      if (g > 4.0 && g < 16.0) {
        const sinTilt = Math.max(-0.98, Math.min(0.98, -acc.z / g));
        const gravPitchDeg = Math.asin(sinTilt) * (180 / Math.PI);
        lastRawGravityPitch = gravPitchDeg;
        const desiredPitch = Math.max(-28, Math.min(48, (gravPitchDeg - pitchZeroOffset) + 6));
        camPitch += (desiredPitch - camPitch) * Math.min(1, dtM * 10);
      }
      if (profile.motionReload && g > 22.2 && now - lastShakeMs > 1250) {
        lastShakeMs = now; triggerReload();
      }
      anim.targetSwayX = Math.max(-1.1, Math.min(1.1, (acc.y || 0) * 0.09));
      anim.targetSwayY = Math.max(-0.9, Math.min(0.9, (acc.z || 0) * 0.08));
    }

    if (rr && (Math.abs(rr.alpha || 0) > 0.2 || Math.abs(rr.beta || 0) > 0.2 || Math.abs(rr.gamma || 0) > 0.2)) {
      gyroActive = true;
      const landSign = (acc && (acc.x || 0) < 0) ? -1 : 1;
      const userSign = profile.invertYaw ? -1 : 1;
      const yawRate = landscape ? ((rr.beta || 0) * landSign) : (rr.alpha || 0);
      if (Math.abs(yawRate) > 1.0) {
        camYaw = wrapAngle180(camYaw - yawRate * dtM * 0.85 * userSign);
      }
    }
  });

  canvas.addEventListener('pointerdown', (e) => { dragActive = true; dragPrevX = e.clientX; dragPrevY = e.clientY; dragMovedPx = 0; });
  window.addEventListener('pointermove', (e) => {
    if (!dragActive) return;
    const dx = e.clientX - dragPrevX, dy = e.clientY - dragPrevY;
    dragMovedPx += Math.hypot(dx, dy); dragPrevX = e.clientX; dragPrevY = e.clientY;
    camYaw = wrapAngle180(camYaw - dx * 0.15); camPitch = Math.max(-24, Math.min(46, camPitch + dy * 0.13));
  });
  window.addEventListener('pointerup', (e) => {
    if (dragActive && dragMovedPx < 14 && profile.tapDuckAssist && gameState === 'PLAYING') triggerFire(e.clientX, e.clientY);
    dragActive = false;
  });

  let prevGp0 = false, prevGp1 = false, prevGp2 = false;
  function pollGamepads() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i]; if (!gp) continue;
      const f = gp.buttons[0]?.pressed || gp.buttons[7]?.pressed;
      const r = gp.buttons[1]?.pressed || gp.buttons[2]?.pressed;
      const s = gp.buttons[3]?.pressed || gp.buttons[6]?.pressed;
      if (f && !prevGp0) triggerFire();
      if (r && !prevGp1) triggerReload();
      if (s && !prevGp2) activateSlowMo();
      prevGp0 = !!f; prevGp1 = !!r; prevGp2 = !!s;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (btLearn) {
      e.preventDefault();
      if (btLearn === 'fire') profile.btFire = e.code;
      btLearn = null; saveProfile(); syncHUD(); setBanner('Boton Bluetooth vinculado: ' + e.code, false); return;
    }
    if (e.code === profile.btFire || e.code === 'Space' || e.code === 'Enter' || e.code === 'AudioVolumeUp') { e.preventDefault(); triggerFire(); }
    else if (e.code === profile.btReload || e.code === 'AudioVolumeDown') triggerReload();
    else if (e.code === 'KeyQ') activateSlowMo();
    else if (e.code === 'KeyZ') toggleZoom();
    else if (e.code === 'ArrowLeft') camYaw = wrapAngle180(camYaw - 4);
    else if (e.code === 'ArrowRight') camYaw = wrapAngle180(camYaw + 4);
    else if (e.code === 'ArrowUp') camPitch = Math.min(46, camPitch + 3);
    else if (e.code === 'ArrowDown') camPitch = Math.max(-24, camPitch - 3);
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden) { saveProfile(); Audio3D.suspend(); } });

  function resize() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  window.addEventListener('resize', resize);
  resize();

  let prevTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - prevTs) / 1000);
    prevTs = ts;

    if (slowMoRemaining > 0) {
      slowMoRemaining = Math.max(0, slowMoRemaining - dt);
      if (slowMoRemaining === 0) slowMoTint.classList.remove('on');
    } else if (gameState === 'PLAYING') {
      slowMoEnergy = Math.min(100, slowMoEnergy + dt * 5.5);
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    if (screenShake > 0.2) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
      screenShake *= Math.pow(0.05, dt);
    }

    const sp = getSpace();
    window.RoomEnvAR.update(video, useCamera, camYaw, camPitch, sp.fovX / zoomLevel, sp.fovY / zoomLevel, ts);
    if (!useCamera) drawSimulatedRoom(canvas.width, canvas.height);
    window.RoomEnvAR.drawDebugOverlay(ctx, canvas.width, canvas.height, profile.showArMap);

    if (gameState === 'WAVE_WAIT') {
      waveWaitTimer -= dt;
      if (waveWaitTimer <= 0) { gameState = 'PLAYING'; launchNextWave(); }
    } else if (gameState === 'PLAYING') {
      updateTargets(dt);
    }

    drawMascotDog(canvas.width, canvas.height);
    drawNightFlashlight(canvas.width, canvas.height);
    updateFx(dt);

    anim.recoilPitch = Math.max(0, anim.recoilPitch - dt * 6.5);
    anim.muzzleAlpha = Math.max(0, anim.muzzleAlpha - dt * 16);
    if (!isReloading) anim.pumpKick = Math.max(0, anim.pumpKick - dt * 5.2);
    anim.swayX += (anim.targetSwayX - anim.swayX) * Math.min(1, dt * 8);
    anim.swayY += (anim.targetSwayY - anim.swayY) * Math.min(1, dt * 8);

    lastCamPos = window.SkyHunt3D.renderShotgunAndShells3D(
      ctx, canvas.width, canvas.height, SHOTGUNS[gunIdx], getActiveSkin(), anim, dt
    );
    ctx.restore();
    pollGamepads();

    fpsFrames++;
    if (ts - fpsLast >= 500) {
      const fps = Math.round((fpsFrames * 1000) / (ts - fpsLast));
      if (profile.showFps) fpsBadge.textContent = `${fps} FPS | ${sp.name} | PITCH:${Math.round(camPitch)}°`;
      fpsFrames = 0; fpsLast = ts; syncHUD();
    }
    requestAnimationFrame(loop);
  }

  // Exponer handlers HTML
  window.selectSpaceProfile = selectSpaceProfile;
  window.cycleSpaceProfile = cycleSpaceProfile;
  window.toggleZoom = toggleZoom;
  window.triggerFire = triggerFire;
  window.triggerReload = triggerReload;
  window.activateSlowMo = activateSlowMo;
  window.switchShotgun = switchShotgun;
  window.toggleScopeMode = toggleScopeMode;
  window.togglePinToolbar = togglePinToolbar;
  window.openPinFromSettings = openPinFromSettings;
  window.pinRoomObject = pinRoomObject;
  window.clearRoomPins = clearRoomPins;
  window.activateAiDetector = activateAiDetector;
  window.playSelectedLevel = playSelectedLevel;
  window.openQuickMenu = openQuickMenu;
  window.openFromMenu = openFromMenu;
  window.recenterFromMenu = recenterFromMenu;
  window.retryCurrentRun = retryCurrentRun;
  window.goToNextLevel = goToNextLevel;
  window.openLevelsFromResult = openLevelsFromResult;
  window.openLevelsModal = openLevelsModal;
  window.openMissionsModal = openMissionsModal;
  window.openWorkshopModal = openWorkshopModal;
  window.buyUpgrade = buyUpgrade;
  window.buyOrEquipLaser = buyOrEquipLaser;
  window.buyOrEquipSkin = buyOrEquipSkin;
  window.claimDailyCalendar = claimDailyCalendar;
  window.claimMissionBtn = claimMissionBtn;
  window.claimAchievementBtn = claimAchievementBtn;
  window.openLobby = openLobby;
  window.openSettings = openSettings;
  window.saveSettingsUI = saveSettingsUI;
  window.restorePurchasesAction = restorePurchasesAction;
  window.learnBluetooth = learnBluetooth;
  window.recenterGyro = recenterGyro;
  window.hostRoom = hostRoom;
  window.joinRoom = joinRoom;
  window.leaveRoom = leaveRoom;
  window.steerHostDuck = steerHostDuck;

  renderLevelGrid();
  syncHUD();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  requestAnimationFrame(loop);
})();
