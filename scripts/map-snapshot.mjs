// Capturi automate ale hărții pe web + FPS în timpul animațiilor de cameră.
// Folosire: node scripts/map-snapshot.mjs [folder] [pași,separați,prin,virgulă]
// Pașii folosesc window.__nibiru (expus doar în dev, pe web, de MapScreen).
// Necesită Chrome și puppeteer-core (nu e dependență a proiectului):
//   npm i --no-save puppeteer-core && npx expo start --web  →  npm run map:snapshot
let puppeteer;
try {
  puppeteer = (await import('puppeteer-core')).default;
} catch {
  console.error('Lipsește puppeteer-core. Rulează: npm i --no-save puppeteer-core');
  process.exit(1);
}

const outDir = process.argv[2] || 'map-snapshots';
(await import('node:fs')).mkdirSync(outDir, { recursive: true });
const only = process.argv[3] ? process.argv[3].split(',') : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=metal', '--enable-gpu-rasterization'],
});
const page = await browser.newPage();
await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto('http://localhost:8081/map', { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => !!window.__nibiru, { timeout: 60000 });
await sleep(3500);

const fps = (ms = 1200) =>
  page.evaluate(
    (ms) =>
      new Promise((res) => {
        let n = 0;
        let worst = 0;
        let last = performance.now();
        const t0 = last;
        const tick = (t) => {
          n++;
          worst = Math.max(worst, t - last);
          last = t;
          if (t - t0 < ms) requestAnimationFrame(tick);
          else res({ fps: Math.round((n * 1000) / (t - t0)), worstFrameMs: Math.round(worst) });
        };
        requestAnimationFrame(tick);
      }),
    ms
  );

const run = async (name, code, wait = 1400) => {
  if (only && !only.includes(name)) return;
  if (code) await page.evaluate(code);
  await sleep(wait);
  await page.screenshot({ path: `${outDir}/${name}.png` });
  console.log('shot', name);
};

const N = 'window.__nibiru';
await run('01-intro');
if (!only || only.includes('perf')) {
  await page.evaluate(`${N}.camera.actions.setMode('2d')`);
  console.log('FPS 3D→2D transition', JSON.stringify(await fps(1000)));
  await sleep(300);
  await page.evaluate(`${N}.camera.actions.setMode('3d')`);
  console.log('FPS 2D→3D transition', JSON.stringify(await fps(1000)));
  await page.evaluate(`${N}.camera.actions.zoomBy(2.2)`);
  console.log('FPS zoom', JSON.stringify(await fps(700)));
  await page.evaluate(`${N}.camera.actions.fitSite('3d', 800)`);
  await sleep(900);
  await page.evaluate(`${N}.sim.togglePlay()`);
  console.log('FPS while simulation plays', JSON.stringify(await fps(1500)));
  await page.evaluate(`${N}.sim.togglePlay()`);
  console.log('FPS idle (pulse anims)', JSON.stringify(await fps(1000)));
}
await run('02-zoom-food', `${N}.camera.actions.flyTo(850, 600, 2.8)`);
await run('03-concert-2100', `${N}.sim.jumpTo(180)`, 1600);
await run('04-after-concert-2230', `${N}.sim.jumpTo(275)`, 1600);
await run('05-sheet-wc', `${N}.select({type:'poi', id:'wc-north'})`, 1600);
await run('06-sheet-stage', `${N}.select({type:'poi', id:'arena'})`, 1600);
await run('07-route', `(() => { const p = {x: 896, y: 990}; ${N}.startRoute(p, 'Toalete Arena', 'wc-arena'); })()`, 1800);
await run('08-2d', `${N}.changeViewMode('2d')`, 1500);
await run('09-day', `${N}.setTheme('day')`, 1200);
await run('10-night-friends', `(() => { ${N}.setTheme('night'); ${N}.changeViewMode('3d'); ${N}.setFilter('friends'); ${N}.select({type:'friend', id:'andrei'}); })()`, 1800);

await run('11-search', `(() => { ${N}.setFilter('all'); ${N}.select(null); ${N}.setPanel('search'); })()`, 1200);
await run('12-layers', `${N}.setPanel('layers')`, 1200);
await run('13-legend', `(() => { ${N}.setPanel('legend'); ${N}.camera.actions.fitSite('3d', 600); })()`, 1200);
await run('14-closeup', `(() => { ${N}.setPanel(null); ${N}.camera.actions.flyTo(1060, 680, 5); })()`, 1500);
await run('15-food-filter', `(() => { ${N}.setFilter('food'); ${N}.camera.actions.flyTo(840, 600, 2.6); })()`, 1500);
await run('16-midnight-party', `(() => { ${N}.setFilter('all'); ${N}.sim.jumpTo(362); ${N}.camera.actions.fitSite('3d', 600); })()`, 1800);
console.log(logs.filter((l) => !l.includes('React DevTools')).slice(-30).join('\n'));
await browser.close();
