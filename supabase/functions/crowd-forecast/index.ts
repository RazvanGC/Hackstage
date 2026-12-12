import { withSupabase } from 'npm:@supabase/server@1';
import bundle from '../../../src/ml/generated/crowd-models-10.json' with { type: 'json' };
import { forecastSnapshots } from '../../../src/ml/supabaseForecast.js';

export default {
  fetch: withSupabase({ auth: 'secret' }, async (request, { supabaseAdmin }) => {
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
    const now = Date.now();
    const [venues, snapshots, schedule] = await Promise.all([
      supabaseAdmin.from('venues').select('id,capacity,active').eq('active', true),
      supabaseAdmin.from('crowd_snapshots').select('area_id,taken_at,people,crowd')
        .gte('taken_at', new Date(now - 90 * 60000).toISOString())
        .lte('taken_at', new Date(now).toISOString()),
      supabaseAdmin.from('festival_set_times').select('area_id,starts_at,ends_at')
        .lte('starts_at', new Date(now + 135 * 60000).toISOString())
        .gte('ends_at', new Date(now - 60 * 60000).toISOString()),
    ]);
    for (const result of [venues, snapshots, schedule]) {
      if (result.error) {
        console.error('Forecast inputs unavailable:', result.error.message);
        return Response.json({ error: 'Forecast inputs unavailable' }, { status: 500 });
      }
    }
    try {
      const { rows, unavailable } = forecastSnapshots(bundle, venues.data, snapshots.data, schedule.data, now);
      if (rows.length) {
        const { error } = await supabaseAdmin.rpc('write_crowd_forecasts', { forecast_rows: rows });
        if (error) throw error;
      }
      return Response.json({ written: rows.length, unavailable });
    } catch (error) {
      console.error('Forecast job failed:', error);
      return Response.json({ error: 'Forecast job failed' }, { status: 500 });
    }
  }),
};
