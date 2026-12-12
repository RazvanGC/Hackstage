// Plain data about the festival, without images, so it can also be imported
// from Node (tests/account.test.mjs). mock.js adds covers, crowd and the rest.
export const FESTIVAL = 'Nibiru 2027';

export const VENUES = [
  { id: 'promenada', name: 'Promenada Nibiru' },
  { id: 'beraria', name: 'Berăria Nibiru' },
  { id: 'arena', name: 'Nibiru Arena' },
  { id: 'parc', name: 'Parcul de distracții' },
  { id: 'planete', name: 'Muzeul Planetelor' },
  { id: 'thefool', name: 'The Fool' },
  { id: 'hype', name: 'Hype Play' },
];

export const venueById = (id) => VENUES.find((v) => v.id === id);
export const venueName = (id) => venueById(id)?.name;
