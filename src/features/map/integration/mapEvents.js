// Evenimentele hărții pentru sistemul COMUN de notificări (spec. 2.0 §14).
// Harta doar EMITE evenimente; nu duplică infrastructura de notificări.
// Modulul de notificări al echipei se abonează cu `mapEvents.on(listener)`.
// Fiecare eveniment are un deep link care redeschide locația / traseul relevant.
import { formatClock } from '../sim/scenario';

export const MAP_EVENT_TYPES = {
  partySpontaneous: 'party.spontaneous',
  zoneTrending: 'zone.trending',
  friendNearby: 'friend.nearby',
  meetInvite: 'meet.invite',
  meetDestinationChanged: 'meet.destination_changed',
  artistDeparture: 'festival.departure_time',
  busApproaching: 'transport.bus_approaching',
  trainDeparture: 'transport.train_departure',
  crowdRising: 'crowd.rising',
  routeRecalculated: 'route.recalculated',
};

export const DEEP_LINK_SCHEME = 'nibiruheatmap://map';

// Construiește deep link-ul: { poi: 'bar-promenada' } → nibiruheatmap://map?poi=bar-promenada
export function deepLink(params) {
  const q = Object.entries(params)
    .filter(([, v]) => v != null)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
  return q ? `${DEEP_LINK_SCHEME}?${q}` : DEEP_LINK_SCHEME;
}

function createEmitter() {
  const listeners = new Set();
  const history = [];
  const sent = new Set(); // deduplicare: același eveniment nu se trimite de două ori
  return {
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    emit(type, { key, title, body, link, t, payload = {} }) {
      const dedupe = `${type}:${key}`;
      if (sent.has(dedupe)) return null;
      sent.add(dedupe);
      const event = { id: dedupe, type, title, body, deepLink: deepLink(link || {}), t, clock: formatClock(t), payload };
      history.unshift(event);
      if (history.length > 40) history.pop();
      listeners.forEach((fn) => fn(event));
      return event;
    },
    history: () => history.slice(),
    reset() {
      history.length = 0;
      sent.clear();
    },
  };
}

// Instanța unică folosită de hartă (și de modulul de notificări, la integrare).
export const mapEvents = createEmitter();
