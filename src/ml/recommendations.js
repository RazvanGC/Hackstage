// JavaScript equivalent of the Python TF-IDF/cosine recommendation model.
const tokens = (item) => new Set(
  ['genres', 'activities', 'vibes'].flatMap((key) =>
    (item[key] || []).map((value) => `${key}:${value.trim().toLowerCase().replace(/\s+/g, ' ')}`)
  )
);

function normalize(vector) {
  const norm = Math.sqrt(Object.values(vector).reduce((sum, value) => sum + value * value, 0));
  return norm ? Object.fromEntries(Object.entries(vector).map(([key, value]) => [key, value / norm])) : {};
}

export function recommendationCatalog(locations) {
  return locations.map((location) => {
    const text = `${location.genre || ''} ${location.vibe || ''} ${location.now_playing || ''}`.toLowerCase();
    return {
      ...location,
      genres: location.genres || (location.genre ? [location.genre] : []),
      activities: location.activities || [
        ...(text.includes('concert') || text.includes('stage') ? ['concert'] : []),
        ...(text.includes('dj set') ? ['dj set'] : []),
        ...(text.includes('live') ? ['live performance'] : []),
        ...(location.category === 'restaurant' ? ['food'] : []),
      ],
      vibes: location.vibes || (location.vibe ? [location.vibe] : []),
      popularity: location.popularity ?? 0.5,
    };
  });
}

export function recommend(locations, profile = {}, forecasts = {}, options = {}) {
  const catalog = recommendationCatalog(locations);
  const sets = catalog.map(tokens);
  const frequencies = {};
  sets.forEach((set) => set.forEach((token) => { frequencies[token] = (frequencies[token] || 0) + 1; }));
  const idf = Object.fromEntries(Object.entries(frequencies).map(([token, count]) =>
    [token, Math.log((1 + catalog.length) / (1 + count)) + 1]
  ));
  const vectors = Object.fromEntries(catalog.map((item, index) =>
    [item.id, normalize(Object.fromEntries([...sets[index]].map((token) => [token, idf[token]])))]
  ));
  const liked = new Set(profile.liked_stage_ids || []);
  const disliked = new Set(profile.disliked_stage_ids || []);
  for (const id of [...liked, ...disliked]) {
    if (!vectors[id] || (liked.has(id) && disliked.has(id))) throw new Error(`Feedback invalid pentru ${id}.`);
  }
  const weights = Object.fromEntries([...tokens(profile)].filter((token) => idf[token]).map((token) => [token, idf[token]]));
  for (const [field, learned] of [['genres', profile.learned_genres], ['activities', profile.learned_activities]]) {
    for (const [value, weight] of Object.entries(learned || {})) {
      const token = `${field}:${value.trim().toLowerCase().replace(/\s+/g, ' ')}`;
      if (idf[token] && Number.isFinite(weight) && weight > 0) weights[token] = (weights[token] || 0) + idf[token] * Math.min(weight, 0.5);
    }
  }
  let user = normalize(weights);
  for (const [ids, sign] of [[liked, 1], [disliked, -1]]) {
    for (const id of [...ids].sort()) {
      for (const [token, weight] of Object.entries(vectors[id])) user[token] = (user[token] || 0) + sign * weight;
    }
  }
  user = normalize(user);
  const hasPreferences = Object.keys(user).length > 0;
  const horizon = options.horizon || 30;
  return catalog.filter((item) => !disliked.has(item.id) && item.status !== 'closed' && item.status !== 'unsafe')
    .map((item) => {
      const similarity = hasPreferences
        ? Object.entries(user).reduce((sum, [token, weight]) => sum + weight * (vectors[item.id][token] || 0), 0)
        : null;
      let score = similarity ?? item.popularity;
      if (options.avoidCrowded) {
        const occupancy = forecasts[item.id]?.forecast?.[horizon];
        if (!Number.isFinite(occupancy) || occupancy < 0 || occupancy > 1) throw new Error(`Prognoza lipsește pentru ${item.id}.`);
        score = 0.65 * (similarity === null ? 0 : Math.max(0, Math.min(1, (similarity + 1) / 2))) + 0.35 * (1 - occupancy);
      }
      return { id: item.id, score, similarity, score_basis: hasPreferences ? 'similarity' : 'popularity', popularity: item.popularity };
    })
    .sort((a, b) => b.score - a.score || b.popularity - a.popularity || a.id.localeCompare(b.id));
}
