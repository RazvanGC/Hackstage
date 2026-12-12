import Placeholder from '../../components/Placeholder';

// Owner: Hartă. Home opens this tab with ?area=<id> to focus an area.
export default function MapScreen() {
  return (
    <Placeholder
      title="Hartă live"
      owner="Hartă"
      items={[
        'Harta festivalului cu heatmap de aglomerare pe zone',
        'Pentru fiecare zonă: gen muzical, vibe, aglomerare acum + prognoză ML',
        'Primește parametrul ?area=<id> de la Home și centrează zona',
      ]}
    />
  );
}
