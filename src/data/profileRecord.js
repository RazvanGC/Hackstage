const fields = {
  genres: 'genres',
  interests: 'interests',
  favorites: 'favorites',
  saved: 'saved_ids',
  seen: 'seen_ids',
  attended: 'attended',
  visited: 'visited',
};

function unique(values) {
  if (!Array.isArray(values) || values.some((value) => typeof value !== 'string'))
    throw new Error('Invalid profile');
  return [...new Set(values)];
}

export function fromRow(row, user) {
  if (row && row.user_id !== user.id) throw new Error('Profile mismatch');
  const profile = {
    name:
      row?.display_name ||
      user.user_metadata?.display_name ||
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split('@')[0] ||
      'Fan nou',
    ready: row?.ready ?? false,
  };
  for (const [key, column] of Object.entries(fields)) profile[key] = unique(row?.[column] ?? []);
  return { profile, revision: row?.revision ?? 0 };
}

export function toRow(profile, uid, revision) {
  const row = {
    user_id: uid,
    display_name: profile.name.trim(),
    ready: profile.ready,
    revision,
  };
  for (const [key, column] of Object.entries(fields)) row[column] = unique(profile[key]);
  return row;
}
