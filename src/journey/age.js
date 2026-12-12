// The one question of „Seara ta”: the birth year, asked once at check-in if
// we don't know it. Pure helpers (Node tests); the phone storage is in
// useBirthYear.js. Later the year comes from the Supabase profile.

// The years offered at check-in, oldest first, and the one the picker starts
// on. youngest / oldest: ages, from the festival year.
export function birthYearChoices(year, { youngest = 6, oldest = 90, start = 20 } = {}) {
  const years = [];
  for (let y = year - oldest; y <= year - youngest; y++) years.push(y);
  return { years, initial: year - start };
}

const validYear = (y) => Number.isInteger(y) && y >= 1900 && y <= 2100;

// What was saved on the phone: { birthYear, asked }. Anything broken counts
// as not asked yet.
export function readAge(raw) {
  try {
    const data = JSON.parse(raw);
    if (data?.asked !== true) return { birthYear: null, asked: false };
    return { birthYear: validYear(data.birthYear) ? data.birthYear : null, asked: true };
  } catch {
    return { birthYear: null, asked: false };
  }
}

// What to save. birthYear null = „Sari”: the age stays unknown, not asked again.
export const writeAge = (birthYear) => JSON.stringify({ birthYear: validYear(birthYear) ? birthYear : null, asked: true });

// Ask at check-in unless the year is known or the person already answered
// (or skipped). Until the phone storage is read, ask: a wrong age is worse
// than a second question.
export const askAge = ({ loaded, asked, birthYear }) => !loaded || (!asked && birthYear == null);
