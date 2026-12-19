(() => {
  'use strict';

  const SPACE_PROFILES = {
    room:  { id: 'room',  name: 'PIEZA',   label: 'PIEZA (5-12m)',    minDist: 5.5,  maxDist: 12.5, clayMin: 6.5,  clayMax: 16.0, fovX: 76, fovY: 48, arcLimit: 36 },
    patio: { id: 'patio', name: 'PATIO',   label: 'PATIO (8-22m)',    minDist: 8.5,  maxDist: 22.0, clayMin: 9.5,  clayMax: 26.0, fovX: 78, fovY: 50, arcLimit: 44 },
    field: { id: 'field', name: 'ABIERTO', label: 'ABIERTO (12-34m)', minDist: 12.0, maxDist: 34.0, clayMin: 14.0, clayMax: 38.0, fovX: 80, fovY: 50, arcLimit: 52 }
  };

  const CAMPAIGN_LEVELS = [
    {
      id: 1, name: 'Entrenamiento en Casa', badge: 'TUTORIAL', mode: 'A',
      targetsTotal: 6, goalHits: 4, ducksPerWave: 1, speedMult: 0.44, duckScale: 1.18,
      flightSeconds: 14.0, allowOcclusion: false, nightMode: false, windStrength: 0,
      breeds: [0], rewardCoins: 100,
      desc: 'Patos 3D a distancia comoda sin pegarse a la camara. Ideal para dominar la mira y el telemetro.'
    },
    {
      id: 2, name: 'Manana Tranquila', badge: '1 PATO', mode: 'A',
      targetsTotal: 8, goalHits: 5, ducksPerWave: 1, speedMult: 0.56, duckScale: 1.12,
      flightSeconds: 12.5, allowOcclusion: false, nightMode: false, windStrength: 0,
      breeds: [0, 0, 1], rewardCoins: 140,
      desc: 'Patos Verdes y Azules volando en profundidad real con telemetro en vivo.'
    },
    {
      id: 3, name: 'Escondite en Muebles', badge: 'AR MUEBLES', mode: 'A',
      targetsTotal: 8, goalHits: 5, ducksPerWave: 1, speedMult: 0.64, duckScale: 1.08,
      flightSeconds: 12.0, allowOcclusion: true, nightMode: false, windStrength: 0,
      breeds: [0, 1], rewardCoins: 180,
      desc: 'Los patos despegan desde tu cama, sofa o ventana y vuelan hacia el fondo.'
    },
    {
      id: 4, name: 'Doble Vuelo', badge: '2 PATOS', mode: 'B',
      targetsTotal: 10, goalHits: 6, ducksPerWave: 2, speedMult: 0.68, duckScale: 1.06,
      flightSeconds: 12.0, allowOcclusion: true, nightMode: false, windStrength: 0,
      breeds: [0, 1], rewardCoins: 220,
      desc: '2 patos 3D a distintas distancias. Usa Zoom 2x para tiros lejanos con bono +50%.'
    },
    {
      id: 5, name: 'Tiro al Plato AR', badge: 'PLATOS', mode: 'C',
      targetsTotal: 10, goalHits: 6, ducksPerWave: 2, speedMult: 0.66, duckScale: 1.10,
      flightSeconds: 5.8, allowOcclusion: false, nightMode: false, windStrength: 0,
      breeds: [0], rewardCoins: 260,
      desc: 'Platos de arcilla lanzados desde 7m hasta 26m en profundidad real 3D.'
    },
    {
      id: 6, name: 'Bandada Roja Elite', badge: 'ELITE', mode: 'B',
      targetsTotal: 10, goalHits: 7, ducksPerWave: 2, speedMult: 0.78, duckScale: 1.04,
      flightSeconds: 11.0, allowOcclusion: true, nightMode: false, windStrength: 0,
      breeds: [0, 1, 2], rewardCoins: 310,
      desc: 'Patos Rojos Elite cruzando a media y larga distancia. El radar superior te guia.'
    },
    {
      id: 7, name: 'Caza Nocturna (Linterna)', badge: 'NOCHE AR', mode: 'B',
      targetsTotal: 10, goalHits: 7, ducksPerWave: 2, speedMult: 0.80, duckScale: 1.06,
      flightSeconds: 11.0, allowOcclusion: true, nightMode: true, windStrength: 0,
      breeds: [1, 2], rewardCoins: 360,
      desc: 'Linterna tactica + audio estereo 3D con atenuacion real por distancia.'
    },
    {
      id: 8, name: 'Rafagas de Viento', badge: 'VIENTO', mode: 'B',
      targetsTotal: 10, goalHits: 7, ducksPerWave: 2, speedMult: 0.85, duckScale: 1.02,
      flightSeconds: 10.5, allowOcclusion: true, nightMode: false, windStrength: 7.5,
      breeds: [1, 2, 3], rewardCoins: 420,
      desc: 'Viento lateral + Patos Dorados VIP volando a gran distancia.'
    },
    {
      id: 9, name: 'Desafio Mixto Total', badge: 'MIXTO', mode: 'MIX',
      targetsTotal: 10, goalHits: 8, ducksPerWave: 2, speedMult: 0.90, duckScale: 1.00,
      flightSeconds: 10.0, allowOcclusion: true, nightMode: false, windStrength: 5.0,
      breeds: [1, 2, 3], rewardCoins: 500,
      desc: 'Alterna oleadas de patos elite y platos de arcilla a larga distancia.'
    },
    {
      id: 10, name: 'JEFE: Pato Rey Dorado', badge: 'BOSS FINAL', mode: 'BOSS',
      targetsTotal: 1, goalHits: 1, ducksPerWave: 1, speedMult: 0.78, duckScale: 1.65,
      flightSeconds: 48.0, allowOcclusion: true, nightMode: false, windStrength: 4.0,
      breeds: [3], bossHp: 6, rewardCoins: 1000,
      desc: 'El Pato Rey Dorado vuela entre 9m y 20m. Mide su distancia y derribalo con 6 impactos.'
    }
  ];

  const DUCK_BREEDS = [
    { name: 'ANADE VERDE', basePts: 500,  speed: 13, body: '#1f7a3e', bodyRgb: [38, 128, 66],  wingRgb: [22, 86, 44],   headRgb: [24, 168, 76],  bellyRgb: [226, 232, 240] },
    { name: 'AZUL VELOZ',  basePts: 1000, speed: 17, body: '#1d4ed8', bodyRgb: [32, 82, 214],  wingRgb: [24, 54, 138],  headRgb: [46, 114, 242], bellyRgb: [219, 234, 254] },
    { name: 'ROJO ELITE',  basePts: 1500, speed: 21, body: '#dc2626', bodyRgb: [216, 42, 42],  wingRgb: [132, 24, 24],  headRgb: [36, 46, 62],   bellyRgb: [253, 230, 138] },
    { name: 'DORADO VIP',  basePts: 2500, speed: 19, body: '#d97706', bodyRgb: [218, 136, 16], wingRgb: [152, 74, 14],  headRgb: [250, 204, 21], bellyRgb: [254, 249, 195] }
  ];

  const WEAPON_SKINS = [
    { id: 'classic', name: 'Madera Clasica',  cost: 0,   tint: null,           accent: null },
    { id: 'carbon',  name: 'Carbono Tactico', cost: 200, tint: [38, 44, 54],   accent: [46, 242, 184] },
    { id: 'gold',    name: 'Oro Real',        cost: 450, tint: [214, 168, 42], accent: [255, 244, 190] },
    { id: 'cyber',   name: 'Neon Cyber AR',   cost: 650, tint: [32, 24, 68],   accent: [56, 189, 248] }
  ];

  window.SkyHuntLevels = { SPACE_PROFILES, CAMPAIGN_LEVELS, DUCK_BREEDS, WEAPON_SKINS };
})();
