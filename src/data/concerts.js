// Shared schedule for Home and Account. Genres are local editorial tags.
export const NIBIRU_URL = 'https://nibiru.net';

export const CONCERTS = [
  {
    id: 'irina-rimes',
    artist: 'Irina Rimes',
    areaId: 'promenada',
    genre: 'Pop',
    when: 'Acum',
    live: true,
    url: NIBIRU_URL,
  },
  {
    id: 'luis-gabriel',
    artist: 'Luis Gabriel',
    areaId: 'beraria',
    genre: 'Petrecere',
    when: 'Azi · 23:30',
    price: 79,
    url: `${NIBIRU_URL}/berarie`,
  },
  {
    id: 'iuly-neamtu',
    artist: 'Iuly Neamțu',
    areaId: 'beraria',
    genre: 'Petrecere',
    when: '4 iulie',
    price: 79,
    url: `${NIBIRU_URL}/berarie`,
  },
  {
    id: 'leo-balkan-fire',
    artist: 'Leo de la Roșiori',
    areaId: 'arena',
    genre: 'Petrecere',
    when: '19 august',
    price: 99,
    url: NIBIRU_URL,
  },
];
