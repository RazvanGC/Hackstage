import test from 'node:test';
import assert from 'node:assert/strict';
import { activities, activityPlan, changeActivity, interests } from '../src/data/activities.js';
import { initial, insights } from '../src/data/profile.js';
import { venueById } from '../src/data/venues.js';

test('each interest has discoverable activities with unique IDs and known locations', () => {
  assert.equal(new Set(activities.map(item => item.id)).size, activities.length);
  for (const item of activities) assert.ok(venueById(item.areaId));
  for (const category of Object.keys(interests)) {
    const { suggestions } = activityPlan({ interests: [category] });
    assert.ok(suggestions.length > 0 && suggestions.length <= 3);
    assert.ok(suggestions.every(item => item.category === category));
  }
});

test('older profiles still work, multiple interests get distinct suggestions', () => {
  assert.equal(activityPlan({}).suggestions[0].reason, 'Idee de explorat');
  const plan = activityPlan({ interests:['sport','family','games'] });
  assert.equal(new Set(plan.suggestions.map(item=>item.category)).size,3);
});

test('planning and confirming are reversible, persistent and independent from music', () => {
  const id = 'activity-padel';
  const profile = {...initial.newcomer,saved:['irina-rimes',id]};
  const plan = insights(profile).activities;
  assert.equal(plan.planned[0].id,id);
  assert.equal(plan.history.length,0);
  assert.match(plan.suggestions[0].reason,/Padel/);
  const completed = JSON.parse(JSON.stringify(changeActivity(profile,id)));
  const stats = insights(completed);
  assert.equal(stats.total,0);
  assert.equal(stats.activities.history[0].id,id);
  assert.equal(stats.activities.planned.length,0);
  assert.ok(stats.activities.suggestions.every(item=>item.id!==id));
  assert.deepEqual(completed.saved,['irina-rimes']);
  assert.deepEqual(changeActivity(completed,id),profile);
});
