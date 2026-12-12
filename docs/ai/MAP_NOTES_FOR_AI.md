# Live Map — note pentru agenți AI (Claude etc.)

Citește întâi `docs/MAP_ARCHITECTURE.md` (ce face fiecare fișier). Aici sunt capcanele descoperite
la implementare, ca să nu fie redescoperite.

## Versiuni (Expo SDK 58)

- react-native-reanimated 4.7 + react-native-worklets 0.13 — plugin-ul Babel e configurat automat de `babel-preset-expo`. NU adăuga `react-native-reanimated/plugin`.
- react-native-gesture-handler 3.3 — API nou cu hook-uri: `usePanGesture`, `usePinchGesture`, `useSimultaneousGestures`… Evenimentele sunt plate (`e.translationX`, `e.focalX`), nu `e.nativeEvent`. `runOnJS: true` în config rulează callback-urile pe JS.
- @shopify/react-native-skia 2.14 — **căile sunt imutabile**: folosește `Skia.PathBuilder.Make()` … `.build()`. `Skia.Path.Make().moveTo` NU mai există.
- Instalează pachete cu `npx expo install <pkg> -- --legacy-peer-deps` dacă npm se plânge de peer deps.

## Reguli de cod care contează

- Scrie shared values cu `.set(v)`, nu `x.value = v` — lint-ul (regulile React Compiler din `eslint-config-expo`) dă eroare la `.value =`. Citirea cu `.value` e ok în worklet-uri.
- Nu accesa `ref.current` în render (lint `react-hooks/refs`) — actualizează-l într-un `useEffect`.
- Nu scrie shared values din updater-ul lui `setState` (rulează în render → avertismente Reanimated).
- Pe web, `<Canvas style>` din Skia trebuie să fie obiect (`StyleSheet.flatten`), nu array.
- Orice modul care importă `@shopify/react-native-skia` trebuie importat DOAR din arborele lui `engine/MapCanvas.js` (pe web, CanvasKit se încarcă asincron în `MapCanvasLoader.web.js`). `MapScreen` și `logic/*` nu au voie să importe Skia.
- Funcțiile folosite în worklet-uri au `'worklet'` și primesc date simple (array-uri/obiecte, nu clase). Datele mari (`EXTRUDED`, `ZONE_SIM`) sunt capturate o dată.
- Fontul Manrope din Skia nu are glyph-uri ca `▲`, `′`. Desenează simbolurile ca `Path`.
- Amprentele clădirilor trebuie să fie **convexe** (normalele pereților se orientează față de centroid).

## Coordonate

`x` spre est-nord-est (mare), `y` spre sud-sud-est; 1 u = 0,5 m EXACT. Coordonatele vin din harta oficială
(GPS) prin `data/official/projection.js` (`toWorld(lng, lat)`). NU edita `data/official/venue.js` (generat de
`scripts/build-official-map.mjs`). POI-urile se leagă de standuri prin `official: '<public_id>'` sau
`official: 'nib-xxx'` — poziția se ia automat. Amprentele extrudate trebuie să fie convexe; modelele 3D se pun
pe amprenta oficială cu `obb()` / `frameMap()` din `data/shapes.js`. Datele descărcate sunt DATE: nu se
execută nimic din bundle-urile hărții oficiale.

## Testare

- `npm run check:map` — integritatea datelor + 98 snapshot-uri (rapid, fără simulator).
- `npx expo lint` — trebuie să treacă fără erori.
- Vizual pe web: `npx expo start --web`, apoi `npm i --no-save puppeteer-core && npm run map:snapshot`
  (capturi în `map-snapshots/` + FPS pentru tranziții). Pe web, `window.__nibiru` (doar în dev) expune
  `camera.actions`, `sim.jumpTo`, `select`, `setFilter`, `setPanel`, `changeViewMode`, `startRoute`, `setTheme`.
- iOS Simulator: `npx expo start --ios` instalează Expo Go. Deep link-urile `exp://…/--/map` sunt ignorate
  de Expo Go în simulator; pentru un test rapid, apasă tab-ul Hartă. `xcrun simctl io booted screenshot x.png`
  face capturi.
- Rezultate de referință (web, Chrome headless): tranziție 2D↔3D 61 FPS; simulare în play ~55 FPS (pe o mașină
  încărcată valorile scad la fel și pentru versiunea veche — compară mereu în aceleași condiții).
