// Feedul de pe Acasă, grupat pe locuri (fără React, testat în tests/feed.test.mjs).
//
// Pozele unui loc se ordonează după trei lucruri: cât de proaspete sunt, câte like-uri au și
// câți oameni au spus „Vreau să merg” de la ele. Locurile se ordonează după cât de apreciate
// sunt (like-urile pozelor) și câtă lume e acolo acum.

// „acum” → 0, „acum 4 min” → 4, „acum 2 h” → 120, „acum 3 z” → 4320
export function minutesAgo(time) {
  const m = String(time ?? '').match(/(\d+)\s*(min|h|ore|oră|z)/);
  if (!m) return 0;
  return Number(m[1]) * (m[2] === 'min' ? 1 : m[2] === 'z' ? 1440 : 60);
}

const WEIGHTS = { fresh: 0.35, likes: 0.4, going: 0.25 };
const share = (value, max) => (max > 0 ? value / max : 0);

// Pozele unui loc, cea mai bună întâi. Prospețimea scade la jumătate în 20 de minute.
// posts: [{ id, time, likes, going }] → aceleași, cu score și top (prima).
export function rankPhotos(posts) {
  const maxLikes = Math.max(0, ...posts.map((p) => p.likes ?? 0));
  const maxGoing = Math.max(0, ...posts.map((p) => p.going ?? 0));
  return posts
    .map((post) => ({
      ...post,
      score:
        WEIGHTS.fresh / (1 + minutesAgo(post.time) / 20) +
        WEIGHTS.likes * share(post.likes ?? 0, maxLikes) +
        WEIGHTS.going * share(post.going ?? 0, maxGoing),
    }))
    .sort((a, b) => b.score - a.score)
    .map((post, index) => ({ ...post, top: index === 0 }));
}

// Grupează postările pe loc și ordonează locurile.
//   posts     [{ id, areaId, time, likes, going }]  (likes / going cu ale tale incluse)
//   peopleAt  (placeId) => câți oameni sunt acolo acum (sau null dacă nu se știe)
// → [{ placeId, posts (ordonate), likes, going, people, score }], cel mai „viu” loc întâi
export function groupFeed(posts, peopleAt = () => null) {
  const byPlace = new Map();
  for (const post of posts) {
    if (!post.areaId) continue;
    if (!byPlace.has(post.areaId)) byPlace.set(post.areaId, []);
    byPlace.get(post.areaId).push(post);
  }
  const groups = [...byPlace].map(([placeId, list]) => {
    const people = peopleAt(placeId);
    return {
      placeId,
      posts: rankPhotos(list),
      likes: list.reduce((sum, p) => sum + (p.likes ?? 0), 0),
      going: list.reduce((sum, p) => sum + (p.going ?? 0), 0),
      people: Number.isFinite(people) ? Math.round(people) : null,
    };
  });
  const maxLikes = Math.max(0, ...groups.map((g) => g.likes));
  const maxPeople = Math.max(0, ...groups.map((g) => g.people ?? 0));
  return groups
    .map((g) => ({ ...g, score: 0.5 * share(g.likes, maxLikes) + 0.5 * share(g.people ?? 0, maxPeople) }))
    .sort((a, b) => b.score - a.score);
}
