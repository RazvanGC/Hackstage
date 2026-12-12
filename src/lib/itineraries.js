// Itinerarii de la alți vizitatori: ordinea și ratingul locurilor (fără React, testat în
// tests/itineraries.test.mjs).
//   itineraries  [{ id, likes, dislikes, stops: [{ placeId }] }]
//   votes        { [itineraryId]: 1 | -1 }  (votul tău; lipsă = n-ai votat)

// Voturile unui itinerar, cu al tău adăugat.
export function tally(itinerary, vote = 0) {
  const likes = itinerary.likes + (vote === 1 ? 1 : 0);
  const dislikes = itinerary.dislikes + (vote === -1 ? 1 : 0);
  return { likes, dislikes, score: likes - dislikes, share: likes / Math.max(1, likes + dislikes) };
}

// Cele mai apreciate întâi: după scor (like − dislike), la egalitate după procentul de like-uri.
export function rankItineraries(itineraries, votes = {}) {
  return itineraries
    .map((itinerary) => ({ ...itinerary, vote: votes[itinerary.id] ?? 0, ...tally(itinerary, votes[itinerary.id]) }))
    .sort((a, b) => b.score - a.score || b.share - a.share);
}

// Votul pe un itinerar: a doua apăsare pe același buton îl retrage.
export function castVote(votes, id, value) {
  const next = { ...votes };
  if (next[id] === value) delete next[id];
  else next[id] = value;
  return next;
}

const STEP = 0.1; // cât mișcă votul tău ratingul unui loc din itinerar

// Ratingul fiecărui loc: cel de pornire, plus votul tău pe itinerariile care trec pe acolo
// (un like = +0,1, un dislike = −0,1; un loc numără o dată pe itinerar). Între 1 și 5.
// → { [placeId]: { rating, votes, change } }
export function placeRatings(base, itineraries, votes = {}) {
  const result = {};
  for (const [id, entry] of Object.entries(base)) result[id] = { ...entry, change: 0 };
  for (const itinerary of itineraries) {
    const vote = votes[itinerary.id];
    if (!vote) continue;
    for (const placeId of new Set(itinerary.stops.map((stop) => stop.placeId))) {
      const entry = result[placeId];
      if (!entry) continue;
      entry.change += vote;
      entry.votes += 1;
    }
  }
  for (const entry of Object.values(result)) {
    entry.rating = Math.round(Math.min(5, Math.max(1, entry.rating + entry.change * STEP)) * 10) / 10;
  }
  return result;
}

// „4,7”
export const ratingText = (value) => value.toFixed(1).replace('.', ',');
