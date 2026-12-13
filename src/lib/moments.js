// „Momente”: pozele făcute de public, potrivite automat cu ce se întâmpla acolo.
// O poză are un loc (areaId) și o oră (minute din seară, vezi lib/clock.js); de aici aflăm
// artistul care era pe scenă și o punem în albumul lui. Logică pură, fără React (teste Node).
import { hhmm, toMin } from './clock.js';

const GRACE = 10; // minute înainte/după concert în care poza tot de concert ține

// Concertul din seara asta care se ținea în locul pozei, la ora pozei (sau null).
export function concertFor(moment, concerts) {
  return (
    concerts.find((c) => {
      if (c.areaId !== moment.areaId || !c.start) return false;
      const from = toMin(c.start) - GRACE;
      const to = (c.end ? toMin(c.end) : toMin(c.start) + 90) + GRACE;
      return moment.at >= from && moment.at <= to;
    }) ?? null
  );
}

// Eticheta scurtă a unei poze: „Irina Rimes · 22:05” sau „Berăria Nibiru · 21:20”.
export function momentTag(moment, concerts, placeName) {
  const concert = concertFor(moment, concerts);
  return { concert, title: concert ? concert.artist : placeName(moment.areaId), time: hhmm(moment.at) };
}

// Albumele pentru organizatori: întâi concertele (în ordinea de pe scenă), apoi locurile,
// de la cele cu cele mai multe poze. Fiecare album: { key, kind, title, subtitle, areaId, moments, people }.
export function groupMoments(moments, concerts, placeName) {
  const groups = new Map();
  for (const m of moments) {
    const concert = concertFor(m, concerts);
    const key = concert ? `concert:${concert.id}` : `place:${m.areaId}`;
    if (!groups.has(key)) {
      const later = !concert && concerts.find((c) => c.areaId === m.areaId && c.start && toMin(c.start) > m.at);
      groups.set(key, {
        key,
        kind: concert ? 'concert' : 'place',
        title: concert ? concert.artist : placeName(m.areaId),
        subtitle: concert
          ? `${placeName(concert.areaId)} · ${concert.start}${concert.end ? `–${concert.end}` : ''}`
          : later
            ? `Înainte de ${later.artist} · ${later.start}`
            : 'În afara concertelor',
        areaId: m.areaId,
        start: concert ? toMin(concert.start) : null,
        moments: [],
      });
    }
    groups.get(key).moments.push(m);
  }
  const list = [...groups.values()].map((g) => ({
    ...g,
    moments: [...g.moments].sort((a, b) => b.at - a.at),
    people: new Set(g.moments.map((m) => m.user)).size,
  }));
  return list.sort((a, b) =>
    a.kind !== b.kind ? (a.kind === 'concert' ? -1 : 1) : a.kind === 'concert' ? a.start - b.start : b.moments.length - a.moments.length
  );
}

// Rezumatul serii („Wrapped”) din pozele unui om: pe unde a fost (în ordinea orei), ce concerte a prins.
export function wrappedFrom(moments, concerts, placeName) {
  const sorted = [...moments].sort((a, b) => a.at - b.at);
  const stops = [];
  for (const m of sorted) {
    if (stops.at(-1)?.areaId !== m.areaId) stops.push({ areaId: m.areaId, name: placeName(m.areaId), time: hhmm(m.at), photos: 0 });
    stops.at(-1).photos += 1;
  }
  const seen = new Map();
  for (const m of sorted) {
    const c = concertFor(m, concerts);
    if (c && !seen.has(c.id)) seen.set(c.id, { id: c.id, artist: c.artist, place: placeName(c.areaId), photo: m.uri });
  }
  const places = new Set(sorted.map((m) => m.areaId)).size;
  const span = sorted.length ? sorted.at(-1).at - sorted[0].at : 0;
  return { photos: sorted.length, stops, concerts: [...seen.values()], places, from: sorted[0] ? hhmm(sorted[0].at) : null, to: sorted.length ? hhmm(sorted.at(-1).at) : null, minutes: span };
}
