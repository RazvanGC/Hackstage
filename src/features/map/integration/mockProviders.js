// Furnizori MOCK pentru modulele coechipierilor (profil, program, AI Live Pulse).
// Respectă formele din contracts.js. Pentru integrare reală: înlocuiește corpul
// funcțiilor cu apeluri către modulele echipei; semnăturile rămân aceleași.
import { POIS } from '../data/pois';
import { liveActivitiesAt } from '../sim/livePulse';

/** @returns {import('./contracts').UserProfile} */
export function getUserProfile() {
  return {
    favoriteGenres: ['House', 'Latino / reggaeton', 'Hip-hop'],
    favoriteArtists: ['Headliner B (demo)', 'Kosmo (demo)'],
    mustSee: ['Headliner B (demo)'],
    stagePreference: 'front',
    access: [], // fără VIP
    historyConsent: true,
  };
}

/** @returns {import('./contracts').ScheduleSlot[]} */
export function getFestivalSchedule() {
  const out = [];
  POIS.filter((p) => p.category === 'stage' && p.details?.lineup).forEach((p) => {
    p.details.lineup.forEach((s) => out.push({ stageId: p.id, artist: s.artist, genre: s.genre, start: s.start, end: s.end, popularity: s.popularity ?? 0.7 }));
  });
  return out.sort((a, b) => a.start - b.start);
}

/** AI → hartă. @returns {import('./contracts').LiveActivity[]} */
export function getLiveActivities(t) {
  return liveActivitiesAt(t);
}

// Compatibilitatea unei activități cu profilul (0..1). În producție o calculează
// modulul de recomandări; aici e o regulă simplă, explicabilă.
export function compatibility(activity, profile) {
  const g = activity.genre.toLowerCase();
  const hit = profile.favoriteGenres.some((f) => g.includes(f.toLowerCase().split(' ')[0]));
  return Math.round((hit ? 0.75 + 0.2 * activity.genreConfidence : 0.35 + 0.2 * activity.popularity) * 100) / 100;
}
