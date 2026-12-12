// Asistent DEMO: transformă o întrebare în română într-un apel de acțiune.
// NU e AI-ul echipei — e doar un înlocuitor cu reguli simple, ca să putem
// demonstra contractul (assistantActions.js) fără modelul real.
// Ex.: „Unde se pune house?" → crowd_and_music({ genre: 'house' }) → evidențiere +
// propunere de navigare, care pornește DOAR după confirmare.
import { normalize } from '../logic/geo';
import { FRIENDS } from '../data/friends';

const GENRES = ['house', 'techno', 'latino', 'reggaeton', 'hip-hop', 'hip hop', 'trap', 'rock', 'pop', 'afro', 'indie'];

export function interpret(question) {
  const q = normalize(question);
  const friend = FRIENDS.find((f) => q.includes(normalize(f.name.split(' ')[0])));
  const genre = GENRES.find((g) => q.includes(g));

  if (friend && /(intaln|meet|vedem)/.test(q)) return { action: 'invite_smart_meet', args: { friendId: friend.id, mode: 'optimal' } };
  if (friend) return { action: 'locate_friend', args: { name: friend.name } };
  if (genre || /(muzic|petrecere|party|dans|distractie)/.test(q)) return { action: 'crowd_and_music', args: genre ? { genre } : {} };
  if (/(toalet|wc|baie)/.test(q)) return { action: 'find_toilets', args: { accessible: /accesibil|scaun/.test(q) } };
  if (/(bar|bere|cocktail|bautur)/.test(q)) return { action: 'compare_queues', args: { category: 'bar' } };
  if (/(mananc|mancare|foame|restaurant|coada|astept)/.test(q)) return { action: 'compare_queues', args: { category: 'food' } };
  if (/(autobuz|bus|shuttle)/.test(q)) return { action: 'transport_info', args: { type: 'bus' } };
  if (/(tren|gara)/.test(q)) return { action: 'transport_info', args: { type: 'train' } };
  if (/(aglomer|lume|liber)/.test(q)) return { action: 'crowd_and_music', args: {} };
  return { action: 'find_place', args: { query: question.replace(/[?!.]/g, '') } };
}

// Transformă rezultatul acțiunii într-un răspuns scurt + propuneri de acțiuni.
export function answer(action, result) {
  switch (action) {
    case 'crowd_and_music': {
      const top = result.music[0];
      if (!top) return { text: 'Nu am găsit acum activitate muzicală potrivită.', proposals: [] };
      const prob = top.kind === 'activity' ? ` (gen probabil, încredere ${Math.round(top.confidence * 100)}%)` : '';
      return {
        text: `${top.name}: ${top.genre}${prob} · ${top.walkMin} min de mers.`,
        focus: top.poiId ? { type: 'poi', id: top.poiId } : top.kind === 'activity' ? { type: 'activity', id: top.id } : null,
        proposals: top.poiId ? [{ label: 'Pornește navigarea', action: 'start_navigation', args: { poiId: top.poiId }, confirm: true }] : [],
      };
    }
    case 'find_toilets':
      return result.best
        ? { text: `${result.name} — ${result.reason}.`, focus: { type: 'poi', id: result.best }, proposals: [{ label: 'Pornește navigarea', action: 'start_navigation', args: { poiId: result.best }, confirm: true }] }
        : { text: 'Nicio toaletă potrivită disponibilă acum.', proposals: [] };
    case 'compare_queues':
      return result.length
        ? {
            text: result.slice(0, 3).map((r) => `${r.name}: ${r.waitMin} min`).join(' · '),
            focus: { type: 'poi', id: result[0].poiId },
            proposals: [{ label: `Mergi la ${result[0].name}`, action: 'start_navigation', args: { poiId: result[0].poiId }, confirm: true }],
          }
        : { text: 'Nu am date despre cozi pentru asta.', proposals: [] };
    case 'locate_friend':
      if (!result.found) return { text: 'Nu am găsit prietenul.', proposals: [] };
      if (!result.authorized) return { text: result.message, proposals: [] };
      return {
        text: `Este în ${result.zone || 'complex'}, la ${result.distance}.`,
        focus: { type: 'friend', id: result.friendId },
        proposals: [{ label: 'Invită la Smart Meet', action: 'invite_smart_meet', args: { friendId: result.friendId, mode: 'optimal' }, confirm: true }],
      };
    case 'invite_smart_meet':
      return { text: 'Pregătit: invitație Smart Meet. Confirmi trimiterea?', proposals: [{ label: 'Trimite invitația', action: 'invite_smart_meet', args: result, confirm: true }], pending: true };
    case 'transport_info':
      return { text: result.map((x) => (x.line ? `${x.line}: în ${x.eta} min (${x.occupancy})` : `${x.id} ${x.dir === 'dep' ? 'spre' : 'din'} ${x.place} la ${x.time}${x.delay ? ` (+${x.delay})` : ''}`)).join(' · '), proposals: [] };
    default:
      return result.length
        ? { text: `Am găsit: ${result.map((r) => r.name).join(', ')}.`, focus: { type: result[0].type, id: result[0].id }, proposals: [] }
        : { text: 'Nu am găsit nimic.', proposals: [] };
  }
}
