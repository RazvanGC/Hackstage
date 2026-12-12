// Vegetația: coroanele copacilor ca 2 straturi (umbră + lumină) ridicate la
// înălțimi diferite. Căile sunt statice; doar translația (din înălțime) se
// animă, deci sute de copaci costă două drawPath-uri pe cadru.
import { Skia } from '@shopify/react-native-skia';
import { PALMS, TREES } from '../data/geometry';

export const TREE_HEIGHTS = { low: 7, high: 11, palm: 14 };

export function buildVegetationPaths() {
  const low = Skia.PathBuilder.Make();
  const high = Skia.PathBuilder.Make();
  TREES.forEach((t) => {
    low.addCircle(t.x, t.y, t.r);
    high.addCircle(t.x - t.r * 0.22, t.y - t.r * 0.25, t.r * 0.58);
  });

  // Palmieri: stea cu 6 frunze
  const palms = Skia.PathBuilder.Make();
  PALMS.forEach((p) => {
    const n = 6;
    palms.moveTo(p.x + p.r, p.y);
    for (let i = 1; i <= n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2;
      const r = i % 2 ? p.r * 0.35 : p.r;
      palms.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
    }
    palms.close();
  });

  return { low: low.build(), high: high.build(), palms: palms.build() };
}
