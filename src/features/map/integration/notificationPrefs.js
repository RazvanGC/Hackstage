// Preferințele de notificare ale utilizatorului, per tip de eveniment al hărții.
// Harta emite un eveniment către sistemul comun de notificări DOAR dacă utilizatorul
// l-a activat. Cele "zgomotoase" (autobuze, aglomerație) sunt oprite implicit —
// le primește doar cine le vrea. În producție preferințele vin din profilul echipei.
import { MAP_EVENT_TYPES as T } from './mapEvents';

export const NOTIFICATION_PREFS = [
  { type: T.partySpontaneous, label: 'Petreceri spontane', hint: 'Live Pulse în apropiere', default: true },
  { type: T.artistDeparture, label: 'Plecare spre artiști', hint: 'Când e timpul să pleci spre concert', default: true },
  { type: T.friendNearby, label: 'Prieteni în apropiere', hint: 'Doar prieteni care partajează locația', default: true },
  { type: T.meetDestinationChanged, label: 'Smart Meet', hint: 'Punct de întâlnire actualizat, invitații', default: true },
  { type: T.trainDeparture, label: 'Amintiri tren', hint: 'Doar pentru trenurile alese de tine', default: true },
  { type: T.busApproaching, label: 'Autobuz în apropiere', hint: 'Cursele NIBIRU de la stația cea mai apropiată', default: false },
  { type: T.crowdRising, label: 'Aglomerație în creștere', hint: 'Zone care devin foarte aglomerate', default: false },
  { type: T.zoneTrending, label: 'Zone în creștere', hint: 'Locuri care devin populare', default: false },
];

// Tipuri care urmează preferința altui tip (ex. invitația și recalcularea țin de Smart Meet).
const LINKED = { [T.meetInvite]: T.meetDestinationChanged, [T.routeRecalculated]: T.meetDestinationChanged };

export const DEFAULT_NOTIFICATION_PREFS = Object.fromEntries(NOTIFICATION_PREFS.map((p) => [p.type, p.default]));

export function isEnabled(prefs, type) {
  const key = LINKED[type] || type;
  return prefs?.[key] ?? true;
}
