// Paletele hărții. "night" e implicită (roz/mov/verde pe fundal închis, ca
// aplicația NIBIRU); "day" crește contrastul pentru lumina soarelui (spec. §09, §12).
// Toate culorile Skia trec pe aici, ca tema să se poată schimba dintr-un singur loc.

const night = {
  background: '#0B0713',
  // sol: mov de noapte (ca harta oficială), cu alei mai deschise și accente roz
  land: '#130E1D',
  town: '#1A1622',
  camping: '#172420',
  complex: '#221A31',
  plaza: '#3A2E4F',
  plazaLine: 'rgba(255,255,255,0.06)',
  terrace: '#46305A',
  lawn: '#1C4535',
  lawnEdge: '#2A6A4D',
  alley: '#56486C',
  alleyEdge: 'rgba(255,160,209,0.16)',
  sandGround: '#6A5A47',
  venueFloor: 'rgba(255,95,180,0.07)',
  venueEdge: '#FF5FB4',
  track: '#2E2440',
  roundaboutRing: '#4A3E5F',
  beach: '#4A3D4C',
  sea: '#0D2340',
  seaDeep: '#081A31',
  wave: 'rgba(173,226,255,0.10)',
  road: '#221C2C',
  roadLine: 'rgba(255,255,255,0.10)',
  rail: '#2B2337',
  railLine: '#6E5F86',
  parking: '#1D1825',
  parkingLine: 'rgba(255,255,255,0.08)',
  court: '#B4643A',
  padel: '#2D63C2',
  rink: '#E08A3C',
  courtLine: 'rgba(255,255,255,0.55)',
  tent: '#FFA0D1',
  tentAlt: '#C9B8FF',
  treeShadow: 'rgba(0,0,0,0.35)',
  treeDark: '#1F6B47',
  treeLight: '#3FA36F',
  palm: '#2E9D6A',
  buildingShadow: 'rgba(0,0,0,0.38)',
  outline: 'rgba(255,255,255,0.18)',
  // culorile acoperișurilor (pereții sunt derivați prin umbrire)
  roofs: {
    pink: '#FFA0D1',
    magenta: '#FF5FB4',
    purple: '#8E5BD6',
    lilac: '#C9B8FF',
    blue: '#ADE2FF',
    white: '#F2EEF8',
    dark: '#4B3A66',
    sand: '#E8D9C4',
    town: '#4A4256',
    // clădirile oficiale, după categoria din legenda hărții NIBIRU (tonuri pastel)
    catFood: '#FFB28F',
    catCoffee: '#D9AA82',
    catShop: '#C4AEFF',
    catBeauty: '#F7AEDB',
    catNight: '#FF8CCB',
    catFun: '#9FD0FF',
    catActive: '#8FE3B5',
    catGov: '#C3CBDD',
    catNeutral: '#E6DDD6',
    // materiale pentru modelele individuale (data/models.js)
    led: '#FF3FA4',
    truss: '#9C93AD',
    brick: '#C9714E',
    roofRed: '#B8452E',
    roofDark: '#6E2A22',
    sign: '#FFD27A',
    umbrella: '#F2EEF8',
    lidlBlue: '#1E5BC6',
    lidlYellow: '#FFD400',
    canopy: '#E6E0F0',
    awningYellow: '#FFE48A',
    // --- scenă / festival (modele 2.1) ---
    stagePink: '#F06CB8', // corpul scenelor (backstage), mai închis decât acoperișul
    roofGable: '#FFC4E4', // fronton / fețele luminate ale acoperișurilor în două ape
    trussPink: '#FF7AC8', // grinzi truss vopsite (Central Stage, arcada din față)
    trussDark: '#3A2D52', // truss negru pe acoperiș
    ledCyan: '#45E3FF', // ecranul Central Stage, benzi LED reci
    ledViolet: '#B57BFF', // ecranele laterale (aripile Arenei)
    ledWhite: '#FFF0FA', // ecranul principal al Arenei (contrast cu acoperișul magenta)
    ledLime: '#C9FF45', // panoul Hype Play
    lamp: '#FFF2C2', // capete de proiector, felinare
    glassLit: '#FFE3A0', // geamuri luminate (cald)
    timber: '#B5794A', // lemn: Berăria, mese de bere
    lidlWall: '#E8ECF3',
    roofGrey: '#9298A8',
    stationWall: '#EED7A1', // gara: tencuială crem
    aidRed: '#E5484D', // crucea de prim ajutor
    beamPink: '#FF6FC2', // fascicule de lumină (BEAMS)
    beamCyan: '#7FE9FF',
  },
  slab: ['#3B2A55', '#120A20'],
  label: '#FFFFFF',
  labelHalo: 'rgba(11,7,19,0.85)',
  labelMuted: 'rgba(255,255,255,0.55)',
};

const day = {
  ...night,
  background: '#CFE8D8',
  land: '#A9DDB4',
  town: '#D8D3DE',
  camping: '#B4E3BE',
  complex: '#F3E9DA',
  plaza: '#FBF4EA',
  plazaLine: 'rgba(0,0,0,0.05)',
  terrace: '#EAD8F0',
  lawn: '#8FD49B',
  lawnEdge: '#74C283',
  alley: '#FFFFFF',
  alleyEdge: 'rgba(255,95,180,0.22)',
  sandGround: '#F1DFC0',
  venueFloor: 'rgba(255,95,180,0.08)',
  track: '#D9D0E4',
  roundaboutRing: '#E9DDCB',
  beach: '#F4E6CF',
  sea: '#8FD0EF',
  seaDeep: '#6EBCE4',
  wave: 'rgba(255,255,255,0.35)',
  road: '#D7D2DC',
  rail: '#C6BFCF',
  railLine: '#8C809C',
  parking: '#DCD7E0',
  parkingLine: 'rgba(0,0,0,0.10)',
  treeShadow: 'rgba(30,60,40,0.22)',
  treeDark: '#4FA866',
  treeLight: '#7FCB87',
  palm: '#4FB57A',
  buildingShadow: 'rgba(40,20,60,0.18)',
  outline: 'rgba(60,30,80,0.25)',
  roofs: { ...night.roofs, dark: '#6B5591', town: '#BDB4C8', trussDark: '#5A4A78', beamPink: '#FF9AD5', beamCyan: '#9FEFFF' },
  slab: ['#8C7AA8', '#5A4A73'],
  label: '#1A1226',
  labelHalo: 'rgba(255,255,255,0.9)',
  labelMuted: 'rgba(26,18,38,0.55)',
};

export const PALETTES = { night, day };

// Întunecă / luminează o culoare hex (#RRGGBB) cu factorul f (0..2).
// Folosit pentru fețele pereților în funcție de orientarea față de lumină.
export function shade(hex, f) {
  'worklet';
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}
