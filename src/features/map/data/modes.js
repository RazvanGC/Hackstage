// Festival Mode vs Resort Mode (spec. §04). Harta de bază rămâne aceeași;
// configurația per eveniment e păstrată separat, ca scenele, accesul, zonele
// active și filtrele să se schimbe fără rescrierea interfeței.

export const EVENTS = [
  { id: 'beach-please', name: 'Beach, Please!', genre: 'Hip-hop, trap' },
  { id: 'galaxia', name: 'GALAXIA', genre: 'Latino, reggaeton' },
  { id: 'nebula-x', name: 'NEBULA X', genre: 'House, techno' },
  { id: 'kpop-days', name: 'K-POP DAYS', genre: 'K-pop' },
  { id: 'rock-days', name: 'ROCK DAYS', genre: 'Rock' },
  { id: 'stardust', name: 'STARDUST', genre: 'Anii ’90 și 2000' },
  { id: 'retrograde', name: 'RETROGRADE', genre: 'Hip-hop și R&B old-school' },
  { id: 'popcorn-days', name: 'Popcorn Days', genre: 'Pop și dance românesc' },
];

export const MODES = {
  festival: {
    id: 'festival',
    label: 'Festival',
    // multiplicatori aplicați curbelor de ocupare (sim/scenario.js)
    crowdScale: { arena: 1, stage: 1, access: 1.1, default: 1 },
    // scene folosite / închise în această configurație
    closedPois: [],
  },
  resort: {
    id: 'resort',
    label: 'Resort',
    crowdScale: { arena: 0.45, stage: 0.8, access: 0.6, default: 0.75 },
    closedPois: ['arena'], // în modul stațiune Arena nu are program (exemplu)
  },
};
