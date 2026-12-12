// Data for the organizer panel (web). Plain data without images, so Node
// tests can import it.
//
// MOCK: people can't report incidents from the app yet (SOS, Alexia). These
// are made-up examples for the demo evening, to be replaced by the reports
// table in Supabase with the same shape.
import { toMin } from '../lib/clock.js';

export const INCIDENT_KINDS = {
  medical: 'Medical',
  safety: 'Siguranță',
  crowd: 'Aglomerație',
  lost: 'Pierdut',
};

export const INCIDENTS = [
  { id: 'inc-1', zoneId: 'arena', kind: 'medical', text: 'Cineva s-a simțit rău lângă scenă', at: toMin('22:09'), status: 'new' },
  { id: 'inc-2', zoneId: 'beraria', kind: 'safety', text: 'Sticlă spartă lângă bar', at: toMin('22:02'), status: 'new' },
  { id: 'inc-3', zoneId: 'burgerfactory', kind: 'crowd', text: 'Coada blochează trecerea pe Promenadă', at: toMin('21:54'), status: 'seen' },
  { id: 'inc-4', zoneId: 'gate', kind: 'lost', text: 'Rucsac negru găsit la intrare', at: toMin('21:31'), status: 'resolved' },
];
