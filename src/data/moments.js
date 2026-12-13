// Date DEMO pentru „Momente”: pozele publicului (din postările demo) și locurile/orele pe care
// le primesc pozele încărcate de tine. Într-o versiune reală, ora și locul vin din poză (EXIF)
// și din poziția telefonului; aici sunt simulate, ca fluxul să poată fi arătat.
import { toMin } from '../lib/clock.js';
import { DEMO } from './demo.js';
import { INITIAL_POSTS } from './mock.js';

const minutesAgo = (text = '') => {
  const min = text.match(/(\d+)\s*min/);
  const hour = text.match(/(\d+)\s*(h|or)/);
  return min ? Number(min[1]) : hour ? Number(hour[1]) * 60 : 5;
};

// Seara simulată a celui care încarcă: fiecare poză nouă primește următorul loc și oră din listă.
export const MY_EVENING = [
  { areaId: 'promenada', at: toMin('22:06') },
  { areaId: 'promenada', at: toMin('22:11') },
  { areaId: 'beraria', at: toMin('21:18') },
  { areaId: 'parc', at: toMin('20:35') },
  { areaId: 'promenada', at: toMin('21:52') },
  { areaId: 'bar-promenada', at: toMin('20:58') },
  { areaId: 'beraria', at: toMin('21:26') },
  { areaId: 'arena', at: toMin('20:10') },
];

// { id, uri, areaId, at (minute din seară), user, handle }
const ALL = INITIAL_POSTS.filter((p) => p.type === 'photo' && typeof p.media === 'string' && p.areaId).map((p) => ({
  id: `m-${p.id}`,
  uri: p.media,
  areaId: p.areaId,
  at: DEMO.now - minutesAgo(p.time),
  user: p.user?.id ?? 'anon',
  handle: p.user?.handle ?? '@vizitator',
}));

// Pozele puse deoparte pentru „Încearcă cu poze demo”: câte una pentru fiecare pas din MY_EVENING,
// alese de mână ca să se potrivească cu locul pe care îl primesc (cadre de concert la Promenadă).
const PICKS = ['f6', 'f7', 'f5', 'f10', 'f8', 's4', 'f4', 'f12'];
const reserved = PICKS.map((id) => ALL.find((m) => m.id === `m-${id}`));
export const DEMO_UPLOADS = reserved.filter(Boolean).map((m) => m.uri);

// Pozele publicului, fără cele puse deoparte (altfel ar apărea de două ori la organizatori).
export const DEMO_MOMENTS = ALL.filter((m) => !reserved.includes(m));

// Cifrele din „Wrapped” care nu se pot afla din poze (DEMO).
export const WRAPPED_EXTRAS = { steps: 9840, km: 6.2, friends: 3, hours: '4 h 20 min' };
