(() => {
  'use strict';

  const ACHIEVEMENTS_CATALOG = [
    { id: 'first_duck',   name: 'Primer Vuelo',      desc: 'Derriba tu primer objetivo en AR',        reward: 60 },
    { id: 'long_shot',    name: 'Ojo de Aguila',     desc: 'Acierta un tiro lejano (+14 metros)',     reward: 160 },
    { id: 'combo_5',      name: 'Francotirador',     desc: 'Consigue un Combo x5 sin fallar',         reward: 150 },
    { id: 'room_mapper',  name: 'Arquitecto AR',     desc: 'Mapea 3 muebles reales de tu habitacion', reward: 120 },
    { id: 'night_hunter', name: 'Cazador Nocturno',  desc: 'Supera el Nivel 7 (Linterna Tactica)',    reward: 200 },
    { id: 'boss_slayer',  name: 'Matador de Reyes',  desc: 'Derrota al Pato Rey Dorado (Nivel 10)',   reward: 400 },
    { id: 'survivor_10',  name: 'Superviviente Pro', desc: 'Caza 10 objetivos en Modo Supervivencia', reward: 250 }
  ];

  const DAILY_CALENDAR_REWARDS = [80, 120, 160, 200, 260, 320, 500];

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function ensureRetentionState(profile) {
    const today = todayStr();
    if (!profile.retention) {
      profile.retention = {
        dailyDate: '', missions: [], daysClaimed: 0, lastCalendarClaimDate: '',
        achievements: {}, privacyConsent: 'ESSENTIAL_ONLY', analyticsLog: []
      };
    }
    const r = profile.retention;
    if (r.dailyDate !== today || !Array.isArray(r.missions) || r.missions.length !== 3) {
      r.dailyDate = today;
      r.missions = [
        { id: 'm_hits',  title: 'Caza 8 objetivos hoy',     progress: 0, goal: 8, reward: 110, claimed: false },
        { id: 'm_long',  title: 'Logra 2 tiros lejanos',    progress: 0, goal: 2, reward: 140, claimed: false },
        { id: 'm_slow',  title: 'Usa Camara Lenta 2 veces', progress: 0, goal: 2, reward: 100, claimed: false }
      ];
    }
    return r;
  }

  function recordEvent(profile, eventName, meta) {
    const r = ensureRetentionState(profile);
    r.analyticsLog.push({ evt: eventName, ts: Date.now(), meta: meta || null });
    if (r.analyticsLog.length > 40) r.analyticsLog.shift();

    if (eventName === 'target_hit') {
      const m = r.missions.find((x) => x.id === 'm_hits');
      if (m && m.progress < m.goal) m.progress++;
      unlockAchievement(profile, 'first_duck');
    } else if (eventName === 'long_shot') {
      const m = r.missions.find((x) => x.id === 'm_long');
      if (m && m.progress < m.goal) m.progress++;
      unlockAchievement(profile, 'long_shot');
    } else if (eventName === 'combo_reached') {
      if ((Number(meta) || 0) >= 5) unlockAchievement(profile, 'combo_5');
    } else if (eventName === 'slowmo_used') {
      const m = r.missions.find((x) => x.id === 'm_slow');
      if (m && m.progress < m.goal) m.progress++;
    } else if (eventName === 'pin_added') {
      if ((Number(meta) || 0) >= 3) unlockAchievement(profile, 'room_mapper');
    } else if (eventName === 'level_complete') {
      if (meta === 7) unlockAchievement(profile, 'night_hunter');
      if (meta === 10) unlockAchievement(profile, 'boss_slayer');
    } else if (eventName === 'survival_hits') {
      if ((Number(meta) || 0) >= 10) unlockAchievement(profile, 'survivor_10');
    }
  }

  function unlockAchievement(profile, id) {
    const r = ensureRetentionState(profile);
    if (!r.achievements[id]) { r.achievements[id] = { unlocked: true, claimed: false }; return true; }
    return false;
  }

  function canClaimCalendarToday(profile) { return ensureRetentionState(profile).lastCalendarClaimDate !== todayStr(); }
  function claimCalendarDay(profile) {
    const r = ensureRetentionState(profile);
    if (!canClaimCalendarToday(profile)) return 0;
    const reward = DAILY_CALENDAR_REWARDS[r.daysClaimed % DAILY_CALENDAR_REWARDS.length];
    r.daysClaimed += 1; r.lastCalendarClaimDate = todayStr(); profile.coins += reward;
    return reward;
  }
  function claimMission(profile, id) {
    const m = ensureRetentionState(profile).missions.find((x) => x.id === id);
    if (!m || m.claimed || m.progress < m.goal) return 0;
    m.claimed = true; profile.coins += m.reward; return m.reward;
  }
  function claimAchievement(profile, id) {
    const r = ensureRetentionState(profile), st = r.achievements[id];
    const meta = ACHIEVEMENTS_CATALOG.find((x) => x.id === id);
    if (!st || !st.unlocked || st.claimed || !meta) return 0;
    st.claimed = true; profile.coins += meta.reward; return meta.reward;
  }
  function countPendingRewards(profile) {
    const r = ensureRetentionState(profile);
    let n = canClaimCalendarToday(profile) ? 1 : 0;
    r.missions.forEach((m) => { if (!m.claimed && m.progress >= m.goal) n++; });
    Object.keys(r.achievements).forEach((k) => { if (r.achievements[k].unlocked && !r.achievements[k].claimed) n++; });
    return n;
  }

  const AdBridge = {
    TEST_REWARDED_UNIT_ID: 'ca-app-pub-3940256099942544/5224354917',
    restorePurchasesOfflineSafe() { return 'Sin compras externas pendientes (todas las mejoras se ganan jugando).'; }
  };

  window.SkyHuntRetention = {
    ACHIEVEMENTS_CATALOG, DAILY_CALENDAR_REWARDS, ensureRetentionState, recordEvent,
    canClaimCalendarToday, claimCalendarDay, claimMission, claimAchievement, countPendingRewards, AdBridge
  };
})();
