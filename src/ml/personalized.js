import { recommend } from './recommendations.js';

export function personalizedRecommendations(locations, profile, events, activities, forecasts, avoidCrowded = false) {
  const interacted = new Set([...(profile.saved || []), ...(profile.favorites || []), ...(profile.seen || []), ...(profile.visited || [])]);
  const counts = {};
  for (const event of events) {
    if (interacted.has(event.id) && event.genre) counts[event.genre] = (counts[event.genre] || 0) + 1;
  }
  const learned_genres = Object.fromEntries(
    Object.entries(counts).filter(([, count]) => count >= 2).map(([genre, count]) => [genre, Math.min(0.5, count * 0.15)])
  );
  const activityCounts = {};
  for (const activity of activities) {
    if (interacted.has(activity.id) && activity.category) {
      activityCounts[activity.category] = (activityCounts[activity.category] || 0) + 1;
    }
  }
  const learned_activities = Object.fromEntries(
    Object.entries(activityCounts).filter(([, count]) => count >= 2).map(([category, count]) => [category, Math.min(0.5, count * 0.15)])
  );
  const catalog = locations.map((location) => ({
    ...location,
    genres: [...new Set([...(location.genres || (location.genre ? [location.genre] : [])),
      ...events.filter((event) => event.areaId === location.id && event.genre).map((event) => event.genre)])],
    activities: [...new Set([...(location.activities || []),
      ...activities.filter((activity) => activity.areaId === location.id).map((activity) => activity.category),
      ...(location.category === 'restaurant' ? ['food'] : [])])],
  }));
  return recommend(catalog, {
    genres: profile.genres || [],
    activities: profile.interests || [],
    learned_genres,
    learned_activities,
  }).map((item) => {
    const compatibility = item.similarity == null ? null : Math.max(0, Math.min(1, item.similarity));
    const occupancy = forecasts[item.id]?.forecast?.[30];
    const crowdKnown = Number.isFinite(occupancy) && occupancy >= 0 && occupancy <= 1;
    const score = compatibility == null ? item.score : compatibility * (avoidCrowded && crowdKnown ? 1 - 0.3 * occupancy : 1);
    return {
      ...item, compatibility, score,
      reason: compatibility == null ? null : 'Pe baza intereselor tale',
      crowdReason: avoidCrowded && crowdKnown && occupancy < 0.5 ? 'Mai mult loc de mișcare în 30 min' : null,
    };
  }).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}
