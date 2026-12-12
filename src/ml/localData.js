import { forecastLocation, snapshotHistories } from './forecast';
import bundle from './generated/crowd-models.json';
import scenarios from './generated/demo-observations.json';

export const modelLocations = bundle.locations;

export function forecastHistories(histories) {
  return Object.fromEntries(bundle.locations.map((location) => [
    location.id,
    forecastLocation(bundle, location.id, histories[location.id]),
  ]));
}

export function simulatedHistories(scenario) {
  if (!scenarios[scenario]) throw new Error(`Scenariu necunoscut: ${scenario}.`);
  return snapshotHistories(scenarios[scenario]);
}
