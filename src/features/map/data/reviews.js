// Review-uri DEMONSTRATIVE (spec. §07). Criteriile diferă pe categorie:
//   restaurante: mâncare, preț, servire, curățenie, atmosferă
//   scene:       atmosferă, sunet, experiență
//   toalete:     curățenie, consumabile, întreținere
// Autorii sunt fictivi. Review-urile reale vor veni din backend.

export const CRITERIA = {
  food: ['Mâncare', 'Preț', 'Servire', 'Curățenie', 'Atmosferă'],
  bar: ['Băuturi', 'Preț', 'Servire', 'Atmosferă'],
  cafe: ['Cafea', 'Preț', 'Servire', 'Atmosferă'],
  stage: ['Atmosferă', 'Sunet', 'Experiență'],
  music: ['Atmosferă', 'Sunet', 'Experiență'],
  show: ['Atmosferă', 'Sunet', 'Experiență'],
  wc: ['Curățenie', 'Consumabile', 'Întreținere'],
  shop: ['Produse', 'Preț', 'Servire'],
  attraction: ['Distracție', 'Preț', 'Siguranță'],
  gaming: ['Distracție', 'Preț', 'Siguranță'],
  sport: ['Teren', 'Echipament', 'Organizare'],
};

const AUTHORS = ['Ana', 'Mihai', 'Elena', 'Tudor', 'Bianca', 'Cosmin', 'Irina', 'Sebi'];

const TEXTS = {
  food: ['Porții mari și a mers repede.', 'Bun, dar la vârf se așteaptă.', 'Recomand, gustul e top.'],
  bar: ['Cocktailuri bune, barmani rapizi.', 'Aglomerat după concert, altfel ok.'],
  cafe: ['Cafea foarte bună, loc liniștit.', 'Perfect pentru o pauză.'],
  stage: ['Sunet excelent în față.', 'Atmosferă incredibilă la headliner!', 'Prea aglomerat lângă scenă.'],
  music: ['DJ-ul a ridicat toată promenada.', 'Vibe foarte bun spre miezul nopții.'],
  show: ['Am râs non-stop.', 'Merită văzut măcar o dată.'],
  wc: ['Curat și a mers repede.', 'Lipsea săpunul la un moment dat.', 'Ok pentru festival.'],
  shop: ['Prețuri ok, staff de treabă.', 'Am găsit tot ce căutam.'],
  attraction: ['Distracție maximă!', 'Coada a meritat.'],
  gaming: ['Simulatoarele sunt super.', 'Bun pentru grupuri.'],
  sport: ['Teren bine întreținut.', 'Se rezervă greu seara.'],
};

function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h >>> 0) % 1000) / 1000;
  };
}

// Review-uri deterministe per POI (același POI → aceleași review-uri).
export function reviewsFor(poi) {
  const criteria = CRITERIA[poi.category];
  if (!criteria) return null;
  const rand = seeded(poi.id);
  const texts = TEXTS[poi.category] || TEXTS.food;
  const base = poi.details?.rating ?? 4.3;
  const items = Array.from({ length: 3 }, (_, i) => ({
    id: `${poi.id}-r${i}`,
    author: AUTHORS[Math.floor(rand() * AUTHORS.length)],
    ago: `acum ${1 + Math.floor(rand() * 5)} ${rand() > 0.5 ? 'ore' : 'zile'}`,
    rating: Math.max(3, Math.min(5, Math.round(base + (rand() - 0.5) * 1.6))),
    text: texts[i % texts.length],
  }));
  const scores = criteria.map((c) => ({
    label: c,
    value: Math.max(3, Math.min(5, Math.round((base + (rand() - 0.55) * 0.9) * 10) / 10)),
  }));
  return { average: base, count: 40 + Math.floor(rand() * 400), scores, items };
}
