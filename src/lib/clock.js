// Evening clock: times are minutes from midnight of the evening's day.
// After midnight keeps counting, so 01:30 is 25 * 60 + 30 = 1530.
// No React or Expo imports, so Node tests can use it.

// '23:30' → 1410, '01:30' → 1530 (hours before noon belong to the night after).
export function toMin(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return (h < 12 ? h + 24 : h) * 60 + m;
}

// 1530 → '01:30'
export function hhmm(min) {
  const m = Math.round(min);
  const h = Math.floor(m / 60) % 24;
  return `${String(h).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}
