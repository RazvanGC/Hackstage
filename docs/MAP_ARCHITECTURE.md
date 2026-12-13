# NIBIRU Live Map — ghid pentru echipă

Harta interactivă din specificația „NIBIRU Live Map" (12 decembrie 2026). E un **modul** al aplicației
Hackstage, nu o aplicație separată: are ruta `/map` și folosește bara de navigație comună.

> Toate datele dinamice (aglomerație, cozi, prieteni, review-uri, line-up) sunt **simulate** și marcate
> „DEMO" în interfață. Geometria e reconstruită după harta oficială 2026 și nu are precizie metrică.

---

## Cum pornești

```bash
npm install            # copiază automat public/canvaskit.wasm (Skia pentru web)
npx expo start         # apoi: i = iOS, a = Android, w = web
```

- Merge în **Expo Go** (Skia, Reanimated, Gesture Handler sunt incluse în Expo Go SDK 58).
- Pe web, Skia rulează prin WebAssembly (`public/canvaskit.wasm`, ignorat în git și generat la `npm install`).
  Dacă lipsește: `npx setup-skia-web public`.
- Deschide tab-ul **Hartă** din bara de jos (sau direct `/map`).

### Ce poți arăta la demo

1. Harta pornește de sus (2D) și „zboară" în 3D.
2. Butonul ▶ din panoul de jos rulează scenariul 18:00 → 02:00; poți trage de cronologie.
   Momente cheie: 19:30 Promenada se umple · 21:00 concert · 22:30 final (fluxul trece pe alei, la mâncare,
   la toalete) · 00:00 petrecere la Piațeta · 02:00 plecare (acces aglomerat).
3. Tap pe un pin → bottom sheet cu detalii pe categorie, feedback rapid, review-uri.
4. „Traseu" → rută pe graful pietonal propriu; schimbă modul („Evită aglomerația", „Accesibil").
5. Tap pe un prieten → „Întâlnire" propune un punct de întâlnire și trasează drumul.
6. ✨ (stânga butonului de straturi) → recomandări explicabile („De ce: …").
7. Straturi → pornește/oprește heatmap, cozi, prieteni etc.; Festival ↔ Resort; Noapte ↔ Zi.

### Gesturi

| Gest | Efect |
| --- | --- |
| 1 deget | deplasare, cu inerție |
| pinch | zoom în jurul degetelor |
| rotire cu 2 degete | rotație (după un prag de 7°, ca zoom-ul să nu rotească harta) |
| 2 degete în sus/jos | înclinare (doar în 3D) |
| tap | selectează pin / prieten / clădire |
| rotița mouse-ului (web) | zoom în jurul cursorului |

---

## Arhitectura pe scurt

```
src/app/(tabs)/map.js           tab-ul Hartă (doar re-exportă ecranul)
src/features/map/
  constants.js                  sistemul de coordonate, limite cameră, praguri LOD, interval simulare
  data/       DATE STATICE      geometrie, POI-uri, zone, graf pietonal, prieteni, moduri, review-uri
  sim/        SIMULARE          scenariul 18:00–02:00 → un "snapshot" (aceeași stare pentru toate straturile)
  logic/      LOGICĂ PURĂ       niveluri, distanțe, rutare, recomandări, căutare, scenă, hit-test
  engine/     RANDARE           cameră, gesturi, straturi Skia (teren, 3D, heatmap, markere, traseu)
  ui/         INTERFAȚĂ         ecranul, bara de sus, controale, panouri, bottom sheet-uri
```

**Fluxul de date (într-o singură direcție):**

```
useSimulation ──► snapshot ─┐
stare UI (filtru, straturi, ├──► logic/scene.js ──► engine/MapCanvas (desenează)
selecție, traseu, LOD) ─────┘
tap ──► logic/hitTest.js ──► selecție ──► bottom sheet
```

**De ce e fluid (60 FPS):**

- Totul se desenează cu **Skia** pe GPU, într-un singur `<Canvas>`. Vectorii rămân clari la orice zoom.
- Camera (pan / zoom / rotație / înclinare) sunt **shared values** Reanimated; gesturile rulează pe UI thread.
  React nu re-randează nimic când miști harta.
- Terenul e un `SkPicture` înregistrat **o singură dată**. Clădirile 3D se regenerează doar când se schimbă
  rotația/înclinarea, heatmap-ul doar când se schimbă ora simulată.
- Markerele sunt „billboard": toate folosesc aceeași matrice inversă a camerei → zero calcule per marker pe cadru.

**Camera 3D:** ortografică înclinată (axonometrică). Ridicarea la înălțimea `z` e o simplă translație în
lume (`heightOffset`), deci extrudarea clădirilor și a copacilor e ieftină și fără artefacte de perspectivă.
Formulele sunt documentate în `engine/camera.js`.

---

## Ce face fiecare fișier

### Rute și integrare

| Fișier | Rol |
| --- | --- |
| `src/app/(tabs)/map.js` | Tab-ul „Hartă”. Doar re-exportă `MapScreen`; acceptă `?area=<id>` de la Home. |
| `src/app/_layout.js` | Adăugat `GestureHandlerRootView` (necesar pentru gesturi) și tranziție `fade` între ecrane. |
| `src/components/TabBar.js` | Bara de tab-uri a aplicației (a echipei); harta lasă loc pentru ea jos. |
| `features/map/integration/appAreas.js` | Traduce id-urile din Home (`promenada`, `beraria`, `kfc`…) în selecții pe hartă. |
| `src/theme.js` | Adăugat `crowdColors` (verde → roșu intens + gri), refolosibile în alte ecrane. |
| `eslint.config.js` | Generat de `npx expo lint` (config-ul standard Expo). |
| `package.json` | Dependențe noi (prin `expo install`): Skia, Reanimated, Worklets, Gesture Handler, react-dom/react-native-web. Scripturi: `check:map`, `map:icons`, `map:snapshot`, `postinstall` (wasm Skia). |

### `src/features/map/` — rădăcină

| Fișier | Rol |
| --- | --- |
| `constants.js` | Limitele lumii, scara (1 u ≈ 0,5 m), viteza de mers, limitele camerei, pragurile LOD, intervalul simulării. **Citește-l primul.** |

### `data/` — date statice (aici adaugi locații, zone, alei)

| Fișier | Rol |
| --- | --- |
| `geometry.js` | Harta de bază construită din `official/venue.js`: teren (mare, plajă, complex, peluze, terase, alei, piațete, nisip, perimetre), clădirile oficiale extrudate (`{ id: nib-xxx, poly, h, color, poiId, name }`, culoare după categoria oficială), copaci oficiali, planete, decor (cale ferată OSM, corturi, parcare, etichete pe sol). |
| `official/projection.js` | Proiecția GPS → unități de lume (1 u = 0,5 m, axe rotite 20°) și inversa; tot aici se proiectează și poziția GPS reală a unui utilizator. |
| `official/venue.js` | **GENERAT** de `scripts/build-official-map.mjs` — clădiri, suprafețe, copaci, planete, standuri (API), contur, context OSM. Nu se editează de mână. |
| `shapes.js` | Generatoare de forme + `obb()` (dreptunghiul orientat al unei amprente) și `frameMap()` (mută un desen dintr-un cadru în altul). |
| `pois.js` | Toate punctele de interes (207): cele curate (id-uri stabile, detalii scrise de mână) + toate standurile oficiale + clădirile oficiale cu nume (BAR 01–16, Top-up 01–16, MAI…). Câmpul `official` = id stand / clădire; x/y se iau de acolo la import, `zoneId` se calculează. Exportă și `POI_BY_BUILDING`. |
| `categories.js` | Categoriile (etichetă, culoare, iconiță, filtru) și filtrele rapide din bara de sus. |
| `zones.js` | Zonele de aglomerație (acoperă tot complexul): centru, rază, capacitate, grup de scenariu. |
| `walkGraph.js` | Rețeaua pietonală pe aleile oficiale: noduri cu id-uri stabile + puncte intermediare `<a>-<b>-<k>` (A* pe suprafețele oficiale), muchii (`sand`, `restricted`, `id`). Nicio muchie nu traversează o clădire (verificat). |
| `friends.js` | Poziția ta (`ME`) și prietenii simulați, cu itinerarii pe noduri ale grafului. |
| `modes.js` | Festival Mode / Resort Mode (multiplicatori de aglomerație, locații închise) și lista de festivaluri. |
| `reviews.js` | Review-uri demonstrative deterministe, cu criterii diferite pe categorie. |

### `sim/` — simularea (singura parte care se înlocuiește cu backend-ul real)

| Fișier | Rol |
| --- | --- |
| `scenario.js` | Curbele de ocupare pe grupuri (exact Figura 6 din spec + completări), momentele poveștii, ferestre fără date, evenimente (toaletă în igienizare, val de oameni la mâncare, întâlnire între prieteni). Interpolare cosinus (fără salturi). |
| `crowd.js` | Ocuparea fiecărei zone la ora `t` + tendința. Funcții *worklet*: aceeași cod pentru heatmap (UI thread) și pentru carduri (JS). |
| `friends.js` | Poziția prietenilor la ora `t`: stau, apoi merg pe graf ca să ajungă la timp la următoarea oprire. |
| `simulation.js` | `buildSnapshot(t, mode, feedback)` → **o singură stare** cu zone, cozi, toalete, line-up, prieteni, tendințe. Aplică și feedback-ul comunității (expiră după 30 min). |
| `useSimulation.js` | Hook: ceasul simulării, play/pause, salt animat, feedback. Expune `simT` (shared value) pentru heatmap-ul animat. |

### `logic/` — funcții pure (ușor de testat)

| Fișier | Rol |
| --- | --- |
| `levels.js` | Praguri și etichete: aglomerație (Liber → Densitate foarte ridicată), timp de așteptare (Redus → Foarte ridicat), culorile heatmap-ului. |
| `geo.js` | Distanțe, conversie în metri/minute, formatare, punct-în-poligon, zona unui punct, normalizare diacritice. |
| `routing.js` | Dijkstra pe graful pietonal, 4 moduri: rapid, evită aglomerația, scurt, accesibil. Calculează timp, distanță, aglomerația medie. |
| `recommendations.js` | Recomandări pe reguli simple, fiecare cu motiv vizibil; alternativă apropiată; punct de întâlnire. |
| `search.js` | Căutare locală în POI-uri, prieteni, zone (tolerantă la diacritice). |
| `scene.js` | Din snapshot + stare UI → lista exactă de desenat (markere, compact/complet, etichete, prieteni grupați, inel de selecție). |
| `hitTest.js` | La tap: proiectează markerele pe ecran și alege cel atins; altfel verifică acoperișurile clădirilor. |

### `engine/` — randarea

| Fișier | Rol |
| --- | --- |
| `camera.js` | Matematica camerei (worklet-uri): matricea de sol, matricea billboard, proiecție/inversă, încadrare. |
| `useCamera.js` | Starea camerei (shared values) + acțiuni animate: `setMode('2d'/'3d')`, `flyTo`, `zoomBy`, `zoomAt`, `resetNorth`, `fitSite`, `fitBounds`. |
| `useMapGestures.js` | Gesturile (RNGH v3): pan cu inerție, pinch, rotație, înclinare, tap. |
| `MapCanvas.js` | Compune toate straturile într-un `<Canvas>` Skia, în ordinea din spec (sol → heatmap → traseu → vegetație → clădiri → markere). |
| `MapCanvasLoader.js` / `.web.js` | Pe nativ exportă canvas-ul direct; pe web încarcă întâi CanvasKit (wasm), apoi canvas-ul. |
| `basePicture.js` | Terenul static (desenat o dată): sol, mare cu valuri, plajă, peluze, alei, terenuri, cale ferată, umbre, etichete pe sol. |
| `extrusion.js` | Clădirile 3D (pereți umbriți după soare, sortați în adâncime) + planetele (sfere) + baza „dioramei". |
| `vegetation.js` | Coroanele copacilor/palmierilor ca straturi ridicate (2 drawPath-uri pentru sute de copaci). |
| `heatmap.js` | Heatmap-ul: gradienți radiali per zonă, culoarea/raza după ocupare, decupat la zona pietonală. |
| `markers.js` | Pini (complet / compact), badge-uri de coadă, LIVE, prieteni, poziția ta, etichete de zonă, inel de selecție. |
| `RouteLayer.js` | Linia traseului cu glow și liniuțe animate. |
| `SkyBackground.js` | Cerul cosmic (gradient, stele, planeta roz). |
| `palette.js` | Paletele Noapte / Zi și funcția de umbrire a pereților. |
| `skiaUtils.js` | Utilitare Skia (căi din poligoane, paint-uri). |
| `iconPaths.js` | **Generat** de `scripts/extract-map-icons.js` — iconițe lucide ca text SVG pentru Skia. Nu edita manual. |

### `ui/` — interfața

| Fișier | Rol |
| --- | --- |
| `MapScreen.js` | Orchestratorul: stare UI, cameră, simulare, scenă, selecție, traseu, panouri; zoom cu rotița pe web. |
| `TopBar.js` | Căutare, recomandări, straturi, filtre rapide, comutator 3D/2D, eveniment activ. |
| `MapControls.js` | Busolă (tap = nord), zoom ±, centrare pe tine. |
| `TimeControl.js` | Simulatorul temporal (play, cronologie cu cele 6 momente, ticker) + `Legend`. |
| `BottomSheet.js` | Bottom sheet generic cu două poziții și glisare. |
| `details/PoiDetails.js` | Conținutul pentru un POI: statistici, acțiuni, secțiuni pe categorie, feedback, review-uri, proveniența datelor. |
| `details/sections.js` | Secțiunile pe categorie: program, toaletă inteligentă, restaurant (+ alternativă), atracție, servicii, feedback, review-uri. |
| `details/FriendDetails.js` | Conținutul pentru un prieten: distanță, timp, traseu, întâlnire, notă de confidențialitate. |
| `RouteCard.js` | Cardul de traseu și alegerea modului. |
| `SearchPanel.js` | Căutare + „Pentru tine acum" (recomandări explicabile). |
| `LayersSheet.js` | Straturi, Festival/Resort, festival activ, Noapte/Zi. |
| `kit.js` | Componente UI comune (butoane, chip-uri, tag-uri, statistici). |

### Scripturi

| Fișier | Rol |
| --- | --- |
| `scripts/extract-map-icons.js` | Regenerează `engine/iconPaths.js`. Adaugă numele iconiței în listă și rulează `node scripts/extract-map-icons.js`. |
| `scripts/check-map-data.mjs` | Verifică integritatea datelor (POI-uri în zone valide, graf conex, rute posibile, curbe complete) + precizia față de harta oficială, muchii fără clădiri, amprente convexe, referințele Home/Journey. Rulează `npm run check:map`. |
| `scripts/build-official-map.mjs` | Regenerează `data/official/venue.js` din `scripts/official-data/` (rulează `node scripts/build-official-map.mjs`). |
| `scripts/map-snapshot.mjs` | Capturi automate ale hărții pe web + măsurare FPS (pentru verificări rapide de design). |

---

## Rețete rapide

**Adaug o locație:** în `data/pois.js`, un obiect nou cu `id` unic, `category` din `categories.js`, `x`,`y`
(coordonate de pe hartă), `zoneId` din `zones.js`, `lod` (0/1/2) și `details`. Dacă are coadă: `queue: { max, rate }`.
Rulează `npm run check:map`.

**Adaug o clădire:** clădirile vin din harta oficială (vezi „Harta oficială” mai jos). Pentru un obiect de
scenă care nu e în datele oficiale: `extra(id, parts)` în `data/models.js` (amprenta se calculează din piese),
poligoane **convexe**, culori din `engine/palette.js → roofs`.

**Schimb povestea demo:** `sim/scenario.js` (curbe, momente, evenimente). Totul se actualizează automat.

**Conectez date reale:** înlocuiește `sim/simulation.js → buildSnapshot` cu date din backend care respectă
aceeași formă (vezi mai jos). UI-ul și harta nu trebuie modificate.

### Contracte de date (forma snapshot-ului)

```js
{
  t, clock, story, mode,
  zones:   { [zoneId]: { occ: 0..1 | null, trend: 'up'|'down'|'stable', people } },
  pois:    { [poiId]: { visible, status: 'open'|'closed'|'cleaning', statusNote,
                        queue: { people, wait, trend, adjustedByReports } | null,
                        now, next,                      // scene
                        cleanliness, lastCleanedMin, reports,   // toalete
                        seatsFree, feedback: [...], updatedAgo } },
  friends: [{ id, name, initials, color, sharing, x, y, zoneId, moving, updatedAgo }],
  trending: [zoneId], notices: [string], me: { x, y },
}
```

---

## Limitări cunoscute

- Geometria vine din harta oficială (GPS); țărmul, plaja și calea ferată din OpenStreetMap. Gara reală e la ~1 km
  sud, în afara hărții: pinul „Spre Gara Costinești” stă pe nodul `stationS`, lângă calea ferată, la marginea
  complexului (ca să se vadă în vederea implicită), iar `stationN` e capătul aleii spre gară.
- Cozile, aglomerația, prietenii, review-urile sunt simulate determinist; nu există backend.
- Accesibilitatea aleilor (`sand`) și punctele de întâlnire sunt propuneri, nu informații confirmate.
- Rating-urile și line-up-urile sunt fictive; prezența operatorilor trebuie validată pe sezon.

---

## Etapa 2.0 (în lucru) — fișiere noi

| Fișier | Rol |
| --- | --- |
| `data/shapes.js` | Generatoare de forme (dreptunghiuri, poligoane, arce) refolosite de geometrie și modele. |
| `data/models.js` | Modele 3D din piese (z0/z1, emisiv, neon): Arena, Central Stage, Berăria, Lidl, Hype, gara, intrări, turnul de cădere liberă, roata panoramică. |
| `data/stageZones.js` | Zonele din fața scenelor (aproape / central / spate / lateral / VIP) cu densitate și acces proprii. |
| `data/transport.js` | Stații, linii de autobuz NIBIRU, trenuri DEMO. |
| `sim/livePulse.js` | Simularea semnalelor AI: petreceri spontane care apar, cresc și dispar (gen probabil + încredere). |
| `sim/transport.js` | Curse, ETA, întârzieri, ocupare, autobuze în mișcare, tabela gării. |
| `sim/meetSession.js` + `useMeetSession.js` | Sesiunea Smart Meet / navigare: poziții raportate vs. reale, abateri, semnal pierdut, recalculare cu anti-oscilație. |
| `logic/meet.js` | Punctul optim T(P) = max(T_i(P)) pe graf; moduri: optim, la jumătate, către prieten, la mine, fix. |
| `logic/festival.js` | Ora de plecare spre artist (cu aglomerația prognozată), zona accesibilă, activități între concerte. |
| `integration/contracts.js` | Contractele de date cu modulele echipei (AI, profil, social, transport, notificări, recap). |
| `integration/mockProviders.js` | Mock-uri pentru profil, program, Live Pulse. |
| `integration/assistantActions.js` | Acțiuni pentru asistentul AI (JSON Schema, cu confirmare la navigare/invitații). |
| `integration/demoAssistant.js` | Asistent DEMO pe reguli (ex. „Unde se pune house?"). |
| `integration/mapEvents.js` | Evenimente pentru notificări + deep link-uri `nibiruheatmap://map?...`. |
| `integration/locationHistory.js` | Istoricul zilei pentru Daily Recap (doar cu acord, ștergibil). |
| `engine/OverlayLayer.js` | Discuri de coadă, zonele scenei, traseul istoric, zona evidențiată. |
| `ui/MeetPanel.js`, `ui/FestivalPanel.js`, `ui/useMapEventFeed.js`, `ui/details/ActivityDetails.js`, `ui/details/TransportDetails.js` | UI-ul pentru Smart Meet, festival, notificări, Live Pulse și transport. |

## Redesign „hartă curată” (după review-ul agenților)

| Fișier | Rol |
| --- | --- |
| `logic/declutter.js` | Așează markerele fără suprapuneri, în spațiul ecranului, după ce camera se oprește. Ordinea priorităților: selecție → tu → scene → Live Pulse → prieteni → etichete de zonă → POI-uri. La suprapunere, un marker își pierde întâi eticheta, apoi e ascuns. Scenele și selecția se arată mereu. |
| `integration/notificationPrefs.js` | Preferințele de notificare pe tipuri. Autobuzele, aglomerația și zonele în creștere sunt **oprite implicit**; harta emite doar ce a activat utilizatorul (Straturi → Notificări). |
| `ui/NotificationToast.js` | Previzualizarea unei notificări, cu buton de închidere; tap pe ea deschide locul sau traseul. |

**Niveluri de zoom (`logic/scene.js`):**
- **0 · vedere de ansamblu:** scenele (disc cu gradient; inelul pulsează când e live), Piațeta, poziția ta, prietenii ca puncte mici, cea mai puternică petrecere spontană, câteva etichete de zonă.
- **1 · mediu:** POI-urile apar ca puncte. Inelul punctului are culoarea cozii. Minutele de așteptare apar doar la cele mai lungi 3 cozi (≥ 10 min).
- **2 · aproape:** insigne complete, cu timpi de așteptare.
- **3 · foarte aproape:** apar și etichetele, toate supuse aceluiași declutter.

**Interfață:**
- bara de sus are 2 rânduri;
- în dreapta e o singură coloană: busolă, 3D/2D, heatmap pornit/oprit (long-press deschide Straturi), „la mine”;
- jos e bara compactă „Acum”, care se extinde la tap;
- bara de tab-uri se ascunde cât timp e deschis un panou.

**Heatmap:**
- zonele libere sunt aproape transparente; „fără date” rămâne hașurat;
- noaptea culorile se combină cu `Screen`, ziua cu `Multiply`;
- contururile punctate au fost scoase.

## Runda QA + modele 3D

**Filtre de categorie** (Toalete, Mâncare, Servicii…):
- arată toate potrivirile, indiferent de zoom (`categoryFocus` în `logic/scene.js`);
- potrivirile au prioritate 700 la declutter, deci câștigă în fața etichetelor de zonă și pot sta lângă „Tu”;
- camera încadrează potrivirile (`changeFilter` în `MapScreen.js`), dar nu se depărtează sub `fit × 1.15` (vezi `fitBounds(rect, pad, minFactor)` în `engine/useCamera.js`);
- Live Pulse apare doar la filtrele „Toate” și „Muzică”.

**Foi de jos** (`ui/BottomSheet.js`): în poziția peek, conținutul primește spațiu suplimentar jos, ca tot ce e în foaie să poată fi derulat fără să tragi de mâner.

**Smart Meet / navigare** (`sim/meetSession.js`):
- `toDest` ține drumul real rămas până la destinație. În timpul unei abateri, rândul „Tu” arată distanța reală, nu doar ocolul.
- `acceptAlternative(s, ctx)`: când un punct fix devine periculos de aglomerat, butonul „Mută la cel mai apropiat punct liniștit” îl mută cu acordul tău la cel mai apropiat nod public, accesibil, dintr-o zonă calmă.
- `MeetPanel` are o înălțime maximă; lista participanților și tabelul „De ce acest punct?” se derulează.

**Busola** readuce centrul vizibil în interiorul complexului, ca să nu rămână „cer” gol sub hartă.

**Modele 3D** (`data/models.js`, `engine/extrusion.js`, `engine/palette.js`):
- `top` pe o piesă: acoperișuri în pantă, conuri, domuri;
- `layer`: sortare în adâncime pe grupuri, ca piesele să nu se mai vadă una prin alta la rotire;
- `wallColors`: culori diferite pe fiecare latură (umbrele, corturi);
- `BEAMS`: fascicule de lumină, desenate doar în 3D;
- culorile sunt transmise ca numere, nu ca text, ceea ce face redesenarea mai rapidă;
- `ENGINE_LOFT = false` (sus în `models.js`) înlocuiește acoperișurile în pantă cu trepte, dacă e nevoie de performanță.

**Prieteni mai vizibili** (`engine/markers.js` → `FriendMarker`, `logic/declutter.js`, `logic/scene.js`):
- pin-avatar mare la orice zoom (fără punctele mici din vederea de ansamblu): disc în culoarea prietenului, pe un picior alb, cu aură colorată și inel care pulsează (mai puternic când merge); punct verde = în mișcare;
- prenumele apare într-o pastilă de la zoom mediu, la selecție sau cu filtrul „Prieteni”; dacă sub pin nu e loc, pastila trece în dreapta capului (`nameSide: 'right'`);
- la declutter prietenii nu se ascund niciodată (prioritate 850, `must`); ei ascund POI-urile de sub ei, nu invers;
- se desenează deasupra POI-urilor și petrecerilor; filtrul „Prieteni” încadrează camera pe tine și pe prietenii care partajează.

## Story-uri pe hartă + anticipare din „go there”

| Fișier | Rol |
| --- | --- |
| `integration/placeStories.js` | Leagă un POI de „aria” aplicației: potrivire exactă (`appAreas.js`), aceeași zonă sau cea mai apropiată arie (sub ~85 m, afișată ca „din apropiere”). `useTopStories(poi)` întoarce cele mai apreciate story-uri: live-urile primele, apoi după like-uri. |
| `integration/goingIntents.js` | Intenții „go there”. `recordGoThere()` se apelează la „Traseu”, „Pornește navigarea” și la butonul de mers din story-uri/preview-uri (`/map?area=…&go=1`, care deschide direct traseul). `useGoingCounts()` combină Supabase (view-ul `poi_going_now`), intenția ta locală și, fără backend, vizitatori simulați (marcați „estimare”). `forecastArrivals()` estimează cum va arăta locul peste ~8 min: ocuparea zonei și coada. |
| `ui/details/PlaceSocial.js` | `ArrivalsForecast`: cardul din foaia locului, cu propunere de alternativă când locul se aglomerează. `TopStories`: rândul de story-uri; tap deschide viewer-ul `/stage/[id]`. |
| `supabase/migrations/20261214000000_go_intents.sql` | Tabela `go_intents` (RLS: fiecare își inserează și își citește doar intențiile proprii) + view-ul agregat `poi_going_now`: persoane distincte, după ultima destinație din ultimele 25 de minute. |

**Calibrare:** `PEOPLE_PER_INTENT = 6` (un utilizator al aplicației ≈ 6 participanți), iar jumătate din cei care vin ajung la coadă. Se ajustează când există date reale din `location_pings`.

---

## Harta oficială NIBIRU — pipeline-ul de date

Harta e acum **precisă geografic**: clădirile, suprafețele, copacii, planetele și standurile vin din harta
oficială (nibiru.net/harta), cu coordonate GPS reale.

```
scripts/official-data/            date brute (DOAR date: JSON, nimic executabil)
  features.json                   GeoJSON: 749 obiecte — clădiri nib-xxx (clasa P/P+1/P+2, height_m, model),
                                  suprafețe (iarbă, terasă, alee, piațetă, beton, nisip, șine), obiecte 3D (copaci, sfere, cupole)
  entities.json                   standurile din API-ul hărții (public_id, nume, categorie, tip, lat/lng)
  building-meta.json              nib-xxx → slug (= public_id al standului), nume, categorie din legendă
  osm-context.json                țărm, plajă, cale ferată (© OpenStreetMap contributors, ODbL)
        │  node scripts/build-official-map.mjs
        ▼
src/features/map/data/official/venue.js   (GENERAT, se comite)
        │
        ├─ data/geometry.js    teren + BUILDINGS (culoare după categorie, poiId) + copaci + planete + decor
        ├─ data/models.js      modele 3D puse pe amprentele oficiale (obb / frameMap)
        └─ data/pois.js        POI-uri: x/y = poziția oficială (eroare 0,07 u = 4 cm — rotunjirea)
```

**Proiecția** (`data/official/projection.js`): echirectangulară locală în jurul originii (28,642° E, 43,9655° N),
rotită cu 20° (orientarea dominantă a clădirilor, ca standurile să fie paralele cu axele), ×2 u/m, decalaj 150 m.
`toWorld(lng, lat)` / `toLngLat(x, y)` — eroare sub 1 cm pe tot complexul (530 × 355 m). Complexul ocupă
x 47–1128, y 49–818 (harta veche desenată de mână era de ~1,35× prea mare).

**Tipuri de clădiri** (`kind`, calculat în generator): `area` (perimetrele: arena, grădina de bere, Hype Play,
camping, parcări, stația de autobuz — desenate pe sol cu contur roz), `court` (terenuri cu marcaje), `track`
(pista mașinuțelor), `wheel` (roata panoramică: bază + `WHEELS`), `stage` (scenele, cu model), `gate` (porțile),
`solid` (restul, extrudate). Amprentele extrudate trec prin învelitoarea convexă (cerința motorului).

**Modele 3D pe amprentele oficiale** (`data/models.js`):
- Arena (Scena 02, nib-189), Central Stage (nib-350) și Lidl (nib-053) păstrează desenele detaliate; `place()`
  le mută cu `frameMap` (translație + rotație + scalare pe axe, înălțimi × `sz`) exact pe amprenta oficială.
- Porțile (nib-156/008), The Fool (cort dungat), Space Theater (sală + bandă LED + cupolă), turnurile Lidl
  (tiroliana), cortul medical, Scena 01, Fly Tower, Enterprise — construite din `obb()` al amprentei.
- Piese fără clădire oficială (`EXTRA_PIECES`): aripile LED și regia arenei, turnul de lumini, pavilioanele
  Hype Play, cupolele roz, umbrelele din grădina de bere (doar în afara aleilor), copertinele stației.

**Ce s-a re-derivat** (id-urile au rămas aceleași, deci prietenii, scenariul, Home, Journey funcționează):
zonele (`zones.js`, centre pe locurile reale; `z-wc-arena` a dispărut — harta oficială are doar 2 toalete),
graful (`walkGraph.js`), zonele scenelor (`stageZones.js`, Central Stage în cadrul rotit al scenei), transportul
(stația de vest în zona „Bus Stop” nib-401), Live Pulse, `WORLD`/`SITE` (`constants.js`), `CENTER_BOUNDS`.
Home (`integration/appAreas.js`): `trevi` → Treevi / Bao House, `baneasa` → Shaormeria Băneasă, `splendid` →
Splendid Chicken, `cartofisserie` → Cartofisserie (standurile reale, nu „cel mai apropiat de același tip”).

**Categorii** (legenda oficială → aplicație): food → `food`, coffee → `cafe` (filtru nou **Cafea**), nightlife →
`bar`, shopping → `shop`, beauty → `beauty` (filtru nou **Beauty**), activities → `sport`/`gaming`/`attraction`,
entertainment → `attraction`/`music`/`gaming`, health → `firstAid`, government/financial → `info`,
transport → `entrance`. Branduri cunoscute: `lod` 1; restul: `lod` 2. Cozile standurilor generate sunt
deterministe (hash pe id) și marcate ca demo.

**Actualizare** când se schimbă harta oficială: exportă din nou cele trei fișiere JSON în `scripts/official-data/`
(doar date), rulează `node scripts/build-official-map.mjs`, apoi `npm run check:map` — verificatorul spune ce
POI / nod / muchie nu mai e valid (ex. un stand mutat peste o alee).

Neacoperite intenționat: entitățile API de tip `agent` / `hub` (duplicate sau grupări, fără stand propriu),
`grm` (duplicat „Grim”), `padel-court-2` (inclus în „Terenuri de padel”), `scena` / `scena-2` (sunt Arena și
Scena 01 din grădina de bere).
