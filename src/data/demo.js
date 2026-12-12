// The demo clock: the data pretends it's 1 iulie 2027, 22:15 (same as the feed).
// Plain data, so Node tests can import it. now: minutes from midnight (src/lib/clock.js).
import { toMin } from '../lib/clock.js';

export const DEMO = { date: '2027-07-01', year: 2027, now: toMin('22:15') };
