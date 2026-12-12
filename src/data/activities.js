// Activities are ideas from the venue guide, not scheduled events or reservations.
export const interests = {
  thrill: 'Adrenalină',
  sport: 'Sport',
  games: 'Gaming și VR',
  art: 'Artă și explorare',
  comedy: 'Comedie și spectacole',
  screen: 'Filme și meciuri',
  food: 'Gustări și shopping',
  family: 'În familie',
  night: 'Petreceri și afterparty',
  chill: 'Relaxare',
};

/** @type {Array<[string, string, Array<[string,string,string,boolean?]>]>} */
const groups = [
  [
    'thrill',
    'parc',
    [
      ['zip', 'Tiroliană', 'Traversează parcul de sus.'],
      ['wheel', 'Roata panoramică', 'Privește parcul de la 40 de metri.'],
      ['fly', 'Fly Tour', 'Încearcă o tură la înălțime.'],
      ['pendulum', 'Pendul', 'O atracție pentru amatorii de senzații tari.'],
      ['carousel', 'Carusele', 'Alege un carusel din parc.'],
      ['cars', 'Mașinuțe electrice', 'Provoacă-ți prietenii la o tură.'],
    ],
  ],
  [
    'sport',
    'promenada',
    [
      ['padel', 'Padel', 'Strânge echipa pentru un meci pe unul dintre cele două terenuri.'],
      ['basket', 'Baschet', 'Joacă un meci în aer liber.'],
      ['roller', 'Roller Rink', 'Încearcă pista de role.'],
    ],
  ],
  [
    'games',
    'promenada',
    [
      ['gaming', 'Gaming Café', 'Alege un joc împreună cu prietenii.'],
      ['vr', 'Simulatoare VR', 'Explorează o lume virtuală.'],
    ],
  ],
  [
    'art',
    'planete',
    [['museum', 'Muzeul Planetelor', 'Descoperă planetele la o plimbare în aer liber.']],
  ],
  [
    'art',
    'promenada',
    [
      [
        'mina',
        'MINA',
        'Explorează proiecțiile imersive. Printre temele prezentate s-a numărat lumea recifelor de corali.',
        true,
      ],
      ['books', 'Librăria Bookzone', 'Răsfoiește câteva cărți între concerte.'],
    ],
  ],
  [
    'comedy',
    'thefool',
    [
      ['standup', 'Stand-up', 'Ia o pauză de comedie la The Fool.', true],
      ['roast', 'Roast battles', 'Urmărește un duel de replici.', true],
      ['mic', 'Open mic', 'Descoperă noi voci de comedie.', true],
    ],
  ],
  [
    'comedy',
    'promenada',
    [
      ['circus', 'Circ și acrobații', 'Urmărește artiștii de pe Promenadă.', true],
      ['street', 'Spectacole stradale', 'Descoperă show-urile în aer liber.', true],
    ],
  ],
  [
    'screen',
    'promenada',
    [
      ['cinema', 'Cinema în aer liber', 'Filme pe ecranul uriaș din Piațeta Nibiru.', true],
      [
        'football',
        'Fotbal pe ecran gigant',
        'Urmărește un meci alături de alți suporteri în Piațeta Nibiru.',
        true,
      ],
    ],
  ],
  [
    'food',
    'promenada',
    [
      ['food', 'Pauză de gustări', 'Alege burgeri, seafood sau gelato.'],
      ['pizza', 'Pizza Show', 'Urmărește spectacolul preparării unei pizza.', true],
      ['fashion', 'Fashion District', 'Descoperă magazinele și brandurile de lifestyle.'],
    ],
  ],
  [
    'night',
    'promenada',
    [
      ['afterparty', 'Afterparty pe Center Stage', 'Rămâi la dans după ultimul concert.', true],
      ['openair', 'DJ set pe Promenadă', 'Dansează în aer liber, printre lumini.', true],
    ],
  ],
  [
    'night',
    'beraria',
    [['beergarden', 'Seară la Berărie', 'Muzică live și bere rece în grădina cu 1.000 de locuri.']],
  ],
  [
    'chill',
    'promenada',
    [
      ['stroll', 'Plimbare pe Promenadă', 'Ia-o la pas printre lumini, terase și magazine.'],
      ['lawn', 'Pauză pe peluze', 'Întinde-te pe iarbă între două concerte.'],
      ['gelato', 'Gelato și cafea', 'O pauză dulce, departe de aglomerație.'],
    ],
  ],
  ['family', 'hype', [['play', 'Hype Play', 'Explorează spațiul de joacă interactiv.']]],
  [
    'family',
    'promenada',
    [
      ['workshop', 'Ateliere creative', 'Creează ceva împreună cu cei mici.', true],
      ['science', 'Experimente științifice', 'Descoperiți știința prin joacă.', true],
      ['magic', 'Magie', 'Urmăriți un spectacol de magie.', true],
      ['puppets', 'Teatru de păpuși', 'O poveste pentru cei mici.', true],
      ['parade', 'Parade cu personaje', 'Întâlniți personajele în paradă.', true],
    ],
  ],
];

export const activities = groups.flatMap(([category, areaId, entries]) =>
  entries.map(([id, name, description, scheduled = false]) => ({
    id: 'activity-' + id,
    category,
    areaId,
    name,
    description,
    scheduled,
    url: category === 'comedy' ? 'https://nibiru.net/despre' : 'https://nibiru.net/promenada',
  })),
);

export function activityPlan({ interests: chosen = [], saved = [], visited = [] }) {
  const planned = activities.filter(
    (item) => saved.includes(item.id) && !visited.includes(item.id),
  );
  const history = activities.filter((item) => visited.includes(item.id));
  const ranked = activities
    .filter((item) => !saved.includes(item.id) && !visited.includes(item.id))
    .map((item) => {
      const likes = chosen.includes(item.category);
      const tried = history.find((other) => other.category === item.category);
      const wants = planned.find((other) => other.category === item.category);
      const reason = likes
        ? 'Ai ales „' + interests[item.category] + '”.'
        : tried
          ? 'Ai încercat deja ' + tried.name + '.'
          : wants
            ? 'Ai în plan ' + wants.name + '.'
            : 'Idee de explorat';
      return { ...item, reason, score: Number(likes) * 4 + Number(!!tried) * 2 + Number(!!wants) };
    })
    .sort((a, b) => b.score - a.score);
  // One idea per interest before repeating a category.
  const relevant = ranked[0]?.score ? ranked.filter((item) => item.score) : ranked;
  const diverse = relevant.filter(
    (item, index) => relevant.findIndex((other) => other.category === item.category) === index,
  );
  const suggestions = [...diverse, ...relevant.filter((item) => !diverse.includes(item))].slice(
    0,
    3,
  );
  return { planned, history, suggestions };
}

export function changeActivity(profile, id) {
  const visited = profile.visited ?? [];
  const done = visited.includes(id);
  return {
    ...profile,
    saved: done ? [...new Set([...profile.saved, id])] : profile.saved.filter((key) => key !== id),
    visited: done ? visited.filter((key) => key !== id) : [...visited, id],
  };
}
