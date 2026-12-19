(() => {
  'use strict';

  const CAMPAIGN_LEVELS = [
    {
      id: 1, name: 'Entrenamiento en Casa', badge: 'TUTORIAL', mode: 'A',
      targetsTotal: 6, goalHits: 4, ducksPerWave: 1, speedMult: 0.44, duckScale: 1.32,
      flightSeconds: 13.5, allowOcclusion: false, nightMode: false, windStrength: 0,
      breeds: [0], rewardCoins: 100,
      desc: 'Patos 3D lentos y grandes sin esconderse. Ideal para dominar la mira AR y el audio 3D.'
    },
    {
      id: 2, name: 'Manana Tranquila', badge: '1 PATO', mode: 'A',
      targetsTotal: 8, goalHits: 5, ducksPerWave: 1, speedMult: 0.56, duckScale: 1.22,
      flightSeconds: 12.0, allowOcclusion: false, nightMode: false, windStrength: 0,
      breeds: [0, 0, 1], rewardCoins: 140,
      desc: 'Aparecen los primeros Patos Azules con vuelos suaves y sombra sobre tu habitacion.'
    },
    {
      id: 3, name: 'Escondite en Muebles', badge: 'AR MUEBLES', mode: 'A',
      targetsTotal: 8, goalHits: 5, ducksPerWave: 1, speedMult: 0.64, duckScale: 1.18,
      flightSeconds: 11.5, allowOcclusion: true, nightMode: false, windStrength: 0,
      breeds: [0, 1], rewardCoins: 180,
      desc: 'Los patos 3D despegan desde tu cama, mesa o ventana y pueden cubrirse brevemente.'
    },
    {
      id: 4, name: 'Doble Vuelo', badge: '2 PATOS', mode: 'B',
      targetsTotal: 10, goalHits: 6, ducksPerWave: 2, speedMult: 0.68, duckScale: 1.15,
      flightSeconds: 11.5, allowOcclusion: true, nightMode: false, windStrength: 0,
      breeds: [0, 1], rewardCoins: 220,
      desc: 'Salen 2 patos 3D a la vez. Aprovecha los cartuchos y el Enfoque Lento!'
    },
    {
      id: 5, name: 'Tiro al Plato AR', badge: 'PLATOS', mode: 'C',
      targetsTotal: 10, goalHits: 6, ducksPerWave: 2, speedMult: 0.66, duckScale: 1.22,
      flightSeconds: 5.4, allowOcclusion: false, nightMode: false, windStrength: 0,
      breeds: [0], rewardCoins: 260,
      desc: 'Clasico Game C: platos de arcilla lanzados en profundidad desde tus ventanas y muebles.'
    },
    {
      id: 6, name: 'Bandada Roja Elite', badge: 'ELITE', mode: 'B',
      targetsTotal: 10, goalHits: 7, ducksPerWave: 2, speedMult: 0.78, duckScale: 1.10,
      flightSeconds: 10.5, allowOcclusion: true, nightMode: false, windStrength: 0,
      breeds: [0, 1, 2], rewardCoins: 310,
      desc: 'Llegan los Patos Rojos Elite (1500 pts). Usa audifonos para ubicarlos en 360°.'
    },
    {
      id: 7, name: 'Caza Nocturna (Linterna)', badge: 'NOCHE AR', mode: 'B',
      targetsTotal: 10, goalHits: 7, ducksPerWave: 2, speedMult: 0.80, duckScale: 1.12,
      flightSeconds: 10.5, allowOcclusion: true, nightMode: true, windStrength: 0,
      breeds: [1, 2], rewardCoins: 360,
      desc: 'Tu mira enciende una linterna tactica y el sonido estereo 3D te guia en la oscuridad.'
    },
    {
      id: 8, name: 'Rafagas de Viento', badge: 'VIENTO', mode: 'B',
      targetsTotal: 10, goalHits: 7, ducksPerWave: 2, speedMult: 0.85, duckScale: 1.08,
      flightSeconds: 10.0, allowOcclusion: true, nightMode: false, windStrength: 7.5,
      breeds: [1, 2, 3], rewardCoins: 420,
      desc: 'El viento empuja el vuelo y aparecen Patos Dorados VIP (+2500 pts y energia).'
    },
    {
      id: 9, name: 'Desafio Mixto Total', badge: 'MIXTO', mode: 'MIX',
      targetsTotal: 10, goalHits: 8, ducksPerWave: 2, speedMult: 0.90, duckScale: 1.06,
      flightSeconds: 9.5, allowOcclusion: true, nightMode: false, windStrength: 5.0,
      breeds: [1, 2, 3], rewardCoins: 500,
      desc: 'Alterna oleadas de patos 3D elite y platos de arcilla en tu casa real.'
    },
    {
      id: 10, name: 'JEFE: Pato Rey Dorado', badge: 'BOSS FINAL', mode: 'BOSS',
      targetsTotal: 1, goalHits: 1, ducksPerWave: 1, speedMult: 0.78, duckScale: 1.80,
      flightSeconds: 45.0, allowOcclusion: true, nightMode: false, windStrength: 4.0,
      breeds: [3], bossHp: 6, rewardCoins: 1000,
      desc: 'Derriba al Pato Rey Dorado 3D blindado (6 impactos) antes de que escape!'
    }
  ];

  // Especies con paletas RGB para render 3D volumetrico + hex para plumas
  const DUCK_BREEDS = [
    { name: 'ANADE VERDE', basePts: 500,  speed: 14, body: '#1f7a3e', bodyRgb: [38, 128, 66],  wingRgb: [22, 86, 44],   headRgb: [24, 168, 76],  bellyRgb: [226, 232, 240] },
    { name: 'AZUL VELOZ',  basePts: 1000, speed: 18, body: '#1d4ed8', bodyRgb: [32, 82, 214],  wingRgb: [24, 54, 138],  headRgb: [46, 114, 242], bellyRgb: [219, 234, 254] },
    { name: 'ROJO ELITE',  basePts: 1500, speed: 22, body: '#dc2626', bodyRgb: [216, 42, 42],  wingRgb: [132, 24, 24],  headRgb: [36, 46, 62],   bellyRgb: [253, 230, 138] },
    { name: 'DORADO VIP',  basePts: 2500, speed: 20, body: '#d97706', bodyRgb: [218, 136, 16], wingRgb: [152, 74, 14],  headRgb: [250, 204, 21], bellyRgb: [254, 249, 195] }
  ];

  const WEAPON_SKINS = [
    { id: 'classic', name: 'Madera Clasica',  cost: 0,   tint: null,           accent: null },
    { id: 'carbon',  name: 'Carbono Tactico', cost: 200, tint: [38, 44, 54],   accent: [46, 242, 184] },
    { id: 'gold',    name: 'Oro Real',        cost: 450, tint: [214, 168, 42], accent: [255, 244, 190] },
    { id: 'cyber',   name: 'Neon Cyber AR',   cost: 650, tint: [32, 24, 68],   accent: [56, 189, 248] }
  ];

  window.SkyHuntLevels = { CAMPAIGN_LEVELS, DUCK_BREEDS, WEAPON_SKINS };
})();
