# Handoff: Journey („Seara ta”) + ce mai are Alexis de făcut

Ultima actualizare: 12 decembrie 2026. Pentru sesiunea următoare de Claude Code și pentru Alexis.

## Context scurt

- Nibiru Heatmap: Expo SDK 58, React Native 0.88, **doar JavaScript**, testat în **Expo Go**. Rutele sunt în `src/app/` (expo-router).
- Repo `RazvanGC/Hackstage`, branch-ul de lucru `Alexis`. La 12.12 `Alexis` era sincronizat cu `origin/Alexis` și conținea tot `main`.
  - Verifică cu `git log origin/main --oneline -3` că fix-ul de TabBar (`27d27a8`) e și pe `main`.
  - Push-ul îl face Alexis din terminalul lui; sesiunea Claude nu se poate autentifica la GitHub.
- **Toate datele trec prin `src/data/hooks.js`.** Cu Supabase configurat (`.env.local`) vin din `AppState` (Marius); fără el, din `src/data/mock.js` plus ML-ul local al Adrianei (`src/ml`). Ecranele nu citesc niciodată direct din mock.
- Starea în memorie (like-uri, comentarii, salvări): `src/state/AppState.js`.
- Linkuri spre Nibiru (bilete etc.): `openNibiru(url)` din `src/lib/links.js`. **Nu vindem bilete în aplicație**, doar trimitem pe nibiru.net.
- Ceasul demo: datele pretind că e 1 iulie 2027, în jur de 22:15.

### Design (obligatoriu)
- Font Manrope; fundal negru; roz `#FFA0D1`; albastru secundar `#ADE2FF`; carduri `#111111` cu bordură `#292929`.
- Fără emoji, text minim, fără subtitluri explicative. Trebuie să arate ca parte din aplicația Nibiru.
- Iconițe din `lucide-react-native`, imagini cu `expo-image`.

### Reguli de cod
- Lint-ul folosește regulile React Compiler:
  - valorile `Animated` se țin în `useState(() => new Animated.Value(0))`, nu în `useRef().current`;
  - fără `setState` sincron în efecte;
  - fără `Date.now()` în render.
- Înainte să declari ceva terminat, rulezi `npx eslint src tests` și `node --test tests/*.test.mjs`. Nu `tests/*.mjs`: `tests/mobile-parity.mjs` e un script pentru testele Python ale Adrianei și așteaptă date pe stdin, deci rămâne blocat.
- Pachetele noi se instalează doar cu `npx expo install <pachet>`, după ce verifici documentația SDK 58: https://docs.expo.dev/versions/v58.0.0/ (vezi `AGENTS.md`).
- npm-ul e foarte lent pe mașina asta (~40KB/s). Instalează doar ce trebuie și urmărește dacă se blochează.

---

## Funcționalitatea: Journey („Seara ta”)

**Ideea:** omul ajunge la Nibiru fără niciun plan și nu trebuie să se gândească la nimic. Dă check-in și primește traseul serii, făcut pentru el:
- activități, muzică și mâncare, la ore potrivite (când e coadă mică și nu e aglomerat);
- unde mai sunt bilete, cu link spre nibiru.net;
- progresul serii.

Planul se reface când întârzie sau sare un pas, și învață din preferințele lui.

### Principii
1. **Fără întrebări.** Planul apare imediat după check-in, din ce știm deja: profil, like-uri, salvări, vârstă, ora curentă.
   - Singura întrebare permisă, o singură dată: vârsta, dacă lipsește.
2. **Explorare.** Nibiru vrea ca oamenii să treacă prin toate locurile. Planul dă un bonus locurilor nevizitate încă în ediția asta. Progresul arată și „locuri descoperite X/7”.
3. **Vârsta contează** (detalii mai jos).
4. **Concertele salvate sunt puncte fixe.** „Programul meu” nu mai e ecran separat; e partea fixă a traseului.
5. **Nibiru câștigă și el.** Traseele planificate arată unde vor merge oamenii, pentru panoul organizatorului. Planificatorul nu împinge oamenii în zone pline (îi echilibrează).
6. **Fără bilet nu e propus.** Pentru concertele care cer bilet separat (Berăria, Arena), pasul arată prețul, starea biletelor și butonul spre nibiru.net. Un concert sold out nu se propune.

### Fluxul pentru utilizator
1. Card pe Home, înainte de check-in: buton mare „Am ajuns”.
   - Mai târziu check-in-ul vine automat din locație, când intri în perimetru; depinde de coordonatele reale de la Razvan.
   - Salvăm `checkedInAt`.
2. Cardul „Seara ta” arată pasul următor:
   - ora și locul, cu poza locului;
   - un motiv scurt („Coadă mică”, „Se umple la 22:30”, „Nou pentru tine”);
   - acțiunile **Du-mă acolo**, **Schimbă** (2–3 variante) și **Sari**;
   - progresul.
3. Ecranul `src/app/journey.js` (`fullScreenModal`) arată tot traseul ca timeline. Pașii făcuți sunt bifați.
4. Un pas e făcut când apeși pe el. Mai târziu, automat, când stai câteva minute în zona lui.
5. Replanificarea se face la: sărit pas, schimbat pas, întârziere peste ~15 min, zonă care se umple.
6. Notificare locală înainte de fiecare pas („Pleacă spre Berăria în 5 min”).
7. La final, rezumatul serii (pași făcuți, locuri descoperite, ce ai ascultat). Îl va folosi Nibiru Wrapped.

### Vârsta
- **De unde o luăm:** din răspunsul de la check-in, salvat pe telefon (`src/journey/useBirthYear.js`, AsyncStorage pe cont).
  - `ME.birthYear` e `null`, iar `useMe()` dă `birthYear: null` și conturilor reale, ca să nu primească anul demo-ului.
  - Dacă lipsește, întreabă o singură dată la check-in (selector de an); „Sari” = vârstă necunoscută, nu se mai întreabă.
  - Mai târziu va fi în profilul din Supabase (`festival_profiles`, Alexia): `useBirthYear(me.birthYear)` folosește deja anul din profil când nu e răspuns pe telefon.
- **Grupe:** `<16`, `16–17`, `18–24`, `25–34`, `35+`.
- **Reguli stricte (filtre):**
  - Locațiile, evenimentele și ofertele pot avea `minAge`. Valorile reale **nu le știm**: lasă `minAge: null` și scrie `// TODO: de confirmat cu Nibiru`.
  - Nu inventa reguli legale în cod; tot ce ține de vârstă stă în date.
  - Ofertele cu alcool (de ex. URSUS la Berăria) nu apar niciodată sub 18 ani.
  - Ora de final a serii poate fi limitată pe grupă de vârstă, prin configurare (`ageRules` în date), implicit fără limită.
- **Reguli de preferință:** câte o pondere de pornire pe tip de activitate pentru fiecare grupă de vârstă, până când modelul ML învață din date reale. De exemplu, parcul de distracții și muzeul primesc pondere mai mare la cei mici.

### Datele de care are nevoie (lipsesc acum)
- **Programul serii.** `EVENTS` au doar text de afișat (`when: 'Azi · 23:30'`). Fă un fișier `src/data/schedule.js` **fără `require()` de imagini**, ca să meargă importat în testele Node (la fel ca `venues.js`). Fiecare activitate are:
  - `id`, `kind` (`concert` | `ride` | `show` | `museum` | `food` | `chill`)
  - `venueId`, `start`, `end` (minute de la miezul nopții sau ISO), `durationMin` pentru activitățile fără oră fixă
  - `genres[]`, `minAge`
  - `ticket: { required, price, url, status: 'available' | 'few' | 'soldout' | null }`
  - Exemplu: Promenada e inclusă în biletul de bază; Berăria și Arena cer bilet separat.
- **Programul locațiilor:** `hours` pe fiecare locație (Promenada deschide zilnic de la 17:00).
- **Timpii de mers între locații:** calculați din `x`/`y` (mock) până vin coordonatele reale. Funcție `walkMin(a, b)`.
- **Aglomerație și coadă la o anumită oră:** din `crowd[]` / `forecast{30,60}` / `wait` acum, din tabelul `forecasts` al Adrianei mai târziu. Funcție `crowdAt(placeId, minute)`.
- **Program inventat:** programul real complet nu-l avem. Pune un program plauzibil pentru seara demo (scenele, Parcul, The Fool, Muzeul Planetelor, mâncare), marcat clar ca mock. Păstrează artiștii reali deja folosiți: Irina Rimes, Luis Gabriel, Iuly Neamțu, Leo de la Roșiori.

### Arhitectura
```
src/data/schedule.js       programul serii, date simple (importabil în Node)
src/journey/score.js       scorul fiecărei activități
src/journey/planner.js     planEvening(...) și replan(...), funcții pure
src/journey/useJourney.js  sau starea în AppState: check-in, pași, semnale
src/app/journey.js         ecranul cu tot traseul
src/components/journey/    SearaTaCard, StepCard, SwapSheet, Progress
tests/journey.test.mjs     teste node --test pentru planner și score
```

**Planificatorul** (pur, determinist, nu știe nimic de React):
```js
planEvening({ now, until, me, schedule, places, crowdAt, walkMin, fixed, visited, done }) -> steps[]
replan(journey, { now, reason }) -> steps[]   // păstrează pașii făcuți și punctele fixe
alternatives(journey, stepId, n = 3) -> options[]
```
- Pune întâi punctele fixe: concertele salvate și cele cu scor foarte mare pentru care există bilet.
- Umple golurile greedy, ținând cont de timpul de mers și de programul locațiilor.
- Un singur pas de mâncare în intervalul de masă, dacă omul n-a mâncat încă. Pauzele scurte sunt permise.
- Fără suprapuneri. Nu trece de `until` (implicit închiderea, sau limita grupei de vârstă).
- Fiecare pas: `{ id, kind, refId, venueId, start, end, status: 'planned'|'done'|'skipped', reason, ticket? }`.

**Scorul** (aici intră ML-ul mai târziu):
```
score = potrivire(me, activitate) × (1 − penalizareAglomerație(crowdAt la ora pasului))
        + bonusExplorare(nevizitat) − costDrum(walkMin) − penalizareCoadă(wait)
```
- `potrivire` vine din genurile din profil, `ME.tastes`, like-uri și salvări pe locații sau artiști, plus ponderile pe grupa de vârstă.
- E o formulă simplă acum. Adriana o înlocuiește cu modelul ei, iar planificatorul nu se schimbă.

**Semnale pentru ML:** fiecare `accept`, `swap`, `skip`, `done`, `dwell` (cât a stat) se salvează ca `{ type, refId, at, context }` prin `hooks.js`.
- Acum stau în memorie. Marius le va pune în Supabase, în tabelele `journeys`, `journey_steps`, `journey_signals`.

**Notificări locale:** `expo-notifications`.
- Verifică în documentația SDK 58 ce funcționează în Expo Go: notificările locale da, push-ul de la server pe Android nu.
- Instalezi doar cu `npx expo install expo-notifications` și adaugi plugin-ul în `app.json` dacă documentația o cere.

**Du-mă acolo:** până e gata harta lui Razvan, arată minutele de mers și deschide tab-ul Hartă cu locația ca parametru. Nu edita `src/app/(tabs)/map.js` fără să-l anunți pe Razvan.

### Pe Home
- „Seara ta” vine imediat după stories și **înlocuiește** secțiunea „Pentru tine”.
- Recomandările de acolo devin variantele din „Schimbă”.
- Celelalte secțiuni rămân: Concerte, Mâncare și băuturi, Recente.

---

## Ce e de făcut, în ordine (Alexis)

**Stare la 13.12:** pașii 1–7 și 9 sunt făcuți; pasul 8 așteaptă piesele colegilor.
- Date: `src/data/schedule.js` (`SCHEDULE`, `PLACE_INFO` cu `hours`/`minAge`, `AGE_RULES`, `DEMO`), `src/data/timing.js` (`walkMin`, `crowdAt`, `waitAt`), `src/lib/clock.js` (ore ca minute; după miezul nopții continuă: 01:30 = 1530), `birthYear` în `ME`, `NIBIRU_URL` mutat în `venues.js`. Hook-uri noi: `useSchedule`, `usePlaces`, `useAgeRules`, `useTiming`.
- Planificator: `src/journey/score.js`, `src/journey/planner.js` (`planEvening`, `replan`, `alternatives`), 19 teste în `tests/journey.test.mjs`.
- Decizii: un concert salvat rămâne în plan chiar dacă e sold out (poate omul are bilet): pasul are motivul „Ai bilet? Mergi acolo” și `ticket.status: 'soldout'`, iar cardul arată „Sold out” în loc de butonul spre nibiru.net; concertele nesalvate durează cel mult 90 min în plan; bonusul de masă crește cât omul n-a mâncat; vârsta necunoscută primește doar activitățile fără limită; pașii săriți rămân în listă cu `status: 'skipped'`.
- Pasul 3 făcut: `src/journey/journey.js` (tranziții pure: `checkIn`, `markDone`, `skip`, `swap`, `accept`, `toggleFixed`, `refresh`, `logSignal`, plus `currentStep`, `progress`, `summary`), starea `journey` în `AppState`, hook-ul `src/journey/useJourney.js`. Pașii aleși de om (Schimbă, Du-mă acolo) au `locked: true` și rămân la replanificare. Ceasul demo: `useTiming().minuteNow()` pornește la 22:15 și merge în timp real; se apelează doar în handlere. „Făcut” nu replanifică (doar sărit, schimbat, întârziere, zonă plină).
- De legat mai târziu: interesele din `src/data/activities.js` (Account, Alexia) ar putea intra în `me.tastes` pentru scor.
- Pasul 4 făcut (necomis):
  - Home (12 dec.): „Seara ta” → „Pentru tine” (`components/home/ForYou.js`: recomandări ML + ce merită acum, biletul doar ca link secundar) → „Ce se întâmplă acum” (`components/home/LiveNow.js`: categorii, 4 locuri + „Vezi toate”, logica în `src/lib/homeFeed.js`). Concertele și festivalurile nu mai au secțiuni (sunt în aplicația Nibiru); itinerariile vizitatorilor sunt pe pagina „Seara ta” (`/journey`). Zone arată doar prognoza zonelor mari. Arată „Am ajuns”, apoi pasul următor (ora, poza, mersul, motivul, biletul), apoi rezumatul.
  - Ecranul `src/app/journey.js` (`fullScreenModal`): timeline, bifa pe cerc = făcut.
  - Componentele sunt în `src/components/journey/`: `CheckInCard`, `StepActions`/`StepMeta`, `StepRow`, `SwapSheet` (+ `useSwapSheet`), `Progress`, `Summary`, `useStepInfo`.
- Programul unic (cu acordul lui Alexis):
  - `CONCERTS` (`src/data/concerts.js`) are acum `date`, `start`/`end` (doar la concertele din seara asta, mock) și `tickets`.
  - `when` și `live` se calculează din ceasul demo (`src/data/demo.js`, `DEMO` mutat aici; `schedule.js` îl reexportă).
  - Concertele din seara asta intră în `SCHEDULE` direct din `CONCERTS`.
- Bookmark = punct fix:
  - `ProfileProvider` e acum în `src/app/_layout.js`, în jurul Stack-ului, nu doar în `(tabs)`.
  - `useJourney` trimite concertele salvate (`profile.saved`) ca `input.fixed`.
  - `BookmarkButton` folosește `useJourney().bookmark`: salvează în profil și, după check-in, replanifică.
  - `journey.fixed` rămâne pentru salvările făcute din journey.
  - Atenție: `ProfileProvider` remontează ce e sub el când se schimbă utilizatorul (`key={user.uid}`). Acum asta include tot Stack-ul, deci la login/logout navigarea pornește de la zero.
- Merge la 12.12 seara cu `main`, Kaan, Marius, Adriana și Alexia (Razvan nu). Decizii:
  - Auth: Supabase (Kaan/Marius) + modul demo local al Adrianei (`guest` = utilizatorul demo). Sesiunile anonime nu contează ca un cont.
  - Profil: v4 al Alexiei (`festival_profiles`). Fără Supabase sau pentru guest, profilul stă pe telefon (`src/services/localAccount.js`), cu orele din `CONCERTS` și ceasul demo.
  - Concertele (`useEvents`) vin din profil (Alexia): orele din `festival_set_times` cu Supabase, din `CONCERTS` fără. Journey ia orele tot din `CONCERTS`.
  - Prognoze: Supabase când e configurat, altfel ML-ul local al Adrianei (și în Zone).
  - De discutat în echipă: două modele paralele în baza de date, `areas` + `crowd_snapshots` (Alexia) și `venues` + `crowd_forecasts` (Marius).
  - `expo-dev-client` e acum în `package.json` (Marius): pentru Expo Go se pornește cu `npx expo start --go`.
- Pasul 5 făcut (13.12, cu acordul lui Alexis):
  - Funcții pure în `src/journey/journey.js`, testate:
    - `replanReason(j, { now, crowdAt, fixed })` întoarce `'late'`, `'full'` sau `null`;
    - `reminders(j, { now, walkMin })` calculează notificările.
  - **Întârziere** (`LATE_MIN` = 15): pasul curent trebuia să înceapă de 15 min și n-ai mai făcut nimic de atunci, sau i-a trecut ora de final. Un pas ales (Du-mă acolo, Schimbă, concert salvat) contează doar după ce i-a trecut ora.
  - **Zonă plină** (`FILLS`): orice pas viitor neales al cărui loc, la ora pasului, e acum la cel puțin 0.5 și cu cel puțin 0.2 peste aglomerația cu care a fost planificat.
    - Pasul ține `crowd` (aglomerația la planificare), ca să nu intre în buclă.
    - Nu doar pasul următor: în scenariul ML „Aglomerat” se umplu Promenada și mâncarea, nu Berăria.
  - `refresh` cu `'late'`/`'full'` pune `journey.replanned` și semnalul `replan`. Cardul arată „Traseu refăcut” până la următoarea acțiune.
  - `useTiming` ia aglomerația din `useAreas`/`useFood`: ML-ul local fără Supabase, live cu Supabase. Zone → „Aglomerat” se vede deci și în traseu.
  - `src/components/journey/JourneyWatcher.js` (fără UI, în `_layout.js`):
    - verifică o dată pe minut, la schimbarea datelor și la revenirea în aplicație;
    - cere permisiunea la „Am ajuns”;
    - ține notificările locale în sincron cu planul;
    - un tap pe notificare deschide `/journey`.
  - Notificarea: „Pleacă spre X în 5 min” vine la ora pasului minus drumul minus 5 min. Nu apare pentru același loc ca pasul dinainte sau pentru ore trecute.
  - Notificări în Expo Go (schimbat în codul lui Kaan/Marius, cu acord):
    - `notifications()` din `push.js` se încarcă și în Expo Go; `registerForPush()` iese imediat acolo;
    - canalul + permisiunea sunt în `allowNotifications()`, comun pentru push și local;
    - cele două warning-uri ale pachetului sunt ascunse în Expo Go;
    - funcțiile pentru journey sunt în `notifications.js`.
  - Dev: apăsare lungă pe titlul „Seara ta” = ceasul demo +15 min (`advanceDemoClock`, doar `__DEV__`).
  - Limitări:
    - replanificarea rulează doar cu aplicația deschisă;
    - pe Android, fără permisiunea de alarme exacte, notificările pot întârzia câteva minute.
- Pasul 6 făcut (13.12, cu acordul lui Alexis):
  - Filtrele (`minAge`, alcool) și ponderile pe grupe erau deja în planificator de la pasul 2; acum vine și vârsta reală.
  - Înainte, toți primeau anul 2004 din `ME` (și conturile Supabase, prin `...ME` din `useMe()`), deci întrebarea nu apărea niciodată.
  - `src/journey/age.js` (pur, testat): `birthYearChoices`, `readAge`/`writeAge`, `askAge`.
  - `src/journey/useBirthYear.js`: anul pe telefon, cheia `nibiru.journey.age.v1:<userId>`, comun tuturor ecranelor (store în modul). Până se citește din telefon, se întreabă (o vârstă greșită e mai rea decât o întrebare în plus).
  - `useJourney`: vârsta pentru planificator vine doar din `useBirthYear`; `needsAge`, `ageChoices`, `answerAge(an | null)`. `checkIn()` nu mai primește anul.
  - `src/components/journey/AgeSheet.js`: „Anul nașterii”, rotiță de ani (ScrollView cu snap, fără pachet nou), „Gata” și „Sari”. Deschis de `CheckInCard` (primește acum `journey`).
  - Și utilizatorul demo e întrebat. Pentru a vedea iar întrebarea: șterge datele aplicației (sau cheia din AsyncStorage).
  - Schimbat în codul lui Marius/Kaan, cu acord: o linie în `useMe()` (`birthYear: null` pentru conturile reale).
  - Lipsește: schimbarea anului din Cont (ecranul Alexiei).
- Pasul 7 făcut (13.12):
  - Butonul de căutare din header-ul Home deschide `src/app/search.js` (`fullScreenModal`, fade): câmp cu focus imediat, „Anulează”, rezultate pe secțiuni: Artiști, Locații, Evenimente, Mâncare și băuturi.
  - `src/lib/search.js` (pur, testat în `tests/search.test.mjs`): `buildIndex(...)` și `search(index, query, { age })`.
    - Fără diacritice și fără majuscule („neamtu” găsește „Iuly Neamțu”); fiecare cuvânt din căutare trebuie să se potrivească.
    - Ordinea: titlul începe cu textul, apoi un cuvânt din titlu, apoi în titlu, apoi în cuvinte-cheie (gen, locație, tip de mâncare).
    - Concertele cu artist apar o singură dată (la Artiști); concertele terminate și pașii de mâncare din program nu apar.
    - Vârsta ca în planificator: alcoolul (URSUS) doar de la 18 ani; vârsta necunoscută vede doar ce n-are limită.
  - Hook-ul `useSearch(query)` în `hooks.js`, din `useEvents`, `useAreas`, `useFood`, `SCHEDULE`, `FESTIVALS` și vârsta din `useBirthYear`.
  - Unde duce un rezultat (`open` în `search.js`): artist live → story-ul locației, altfel nibiru.net; locație și mâncare → Harta (`router.dismissTo`, ca în story); eveniment cu bilet separat sau festival → nibiru.net; restul → Harta.
  - Fără căutare goală cu sugestii sau istoric (text minim); se poate adăuga mai târziu.
- Pasul 9 făcut (13.12), panoul organizatorului:
  - Pagină web în aceeași aplicație: `npx expo start --web`, apoi `/organizer` (`src/app/organizer.js`). Pe telefon ruta duce la Home. Așa folosește aceleași hook-uri, ML-ul și planificatorul.
  - Acces: fără Supabase se deschide ca demo. Cu Supabase intră doar conturile cu `app_metadata.role = 'organizer'` (se setează din dashboard sau cu service role; utilizatorul nu și-l poate da singur).
    - `AuthContext` pune `role` pe `user` (o linie, în codul lui Kaan/Marius).
    - `AuthGuard` nu mai redirecționează pe `/organizer`. După login cu `?next=/organizer` te întoarce la panou.
  - Logica e pură, în `src/organizer/panel.js` (testată în `tests/organizer.test.mjs`): `fillAlerts`, `plannedLoad`, `simulateVisitors`, `withTickets`, plus tranzițiile `setTicket`, `sendMessage`, `advanceIncident`.
  - Datele trec prin `hooks.js`: `useOrganizer()` și `usePlannedLoad()`. Starea `organizer` stă în `AppState`, lângă `journey`.
  - Componentele sunt în `src/components/organizer/`. Ce conține panoul:
    - **Harta live**: schemă din `x`/`y`, cercuri cât geofence-ul (`geo.js`), culori ca în Zone (sub 50% / 75%), cu Acum, 30 sau 60 min. Click pe loc = îl selectezi și devine zona pentru mesaj. Se înlocuiește cu harta lui Razvan.
    - **Alerte**: Plin (≥85%), „Se umple la HH:MM” (în următoarea oră) și Aglomerat (≥65%, ca `crowdLabel`). Butonul „Mesaj” alege zona.
    - **Mesaj către zonă**: arată câți oameni primesc mesajul (aglomerație × `CAPACITY`). Deocamdată mesajul rămâne doar în panou.
    - **Incidente**: Preiau, apoi Rezolvat. Lista e mock (`src/data/organizer.js`) până există SOS-ul în aplicație (Alexia).
    - **În plan**: câți oameni au fiecare loc în traseu, pe jumătăți de oră, 20:00–02:00; locurile de mâncare sunt un singur rând. Acum sunt 500 de vizitatori simulați (vârste, gusturi, salvări, ore de sosire inventate), planificați cu planificatorul real, plus traseul tău după check-in. Eticheta „simulat” rămâne până vin traseele reale.
    - **Bilete**: Disponibile, Ultimele sau Sold out, pe evenimentele cu bilet separat. `useSchedule()` aplică starea, deci aplicația nu mai propune evenimentul.
  - Journey: un motiv nou de replanificare, `'soldout'`. E un pas viitor, neales de om, al cărui bilet a devenit sold out; pașii aleși și concertele salvate rămân. Cardul arată „Traseu refăcut”. `useJourney` arată pe pași starea curentă a biletului.
  - Modul demo: comutatorul Lejer, Mixt, Aglomerat din header e scenariul ML din Zone. Alertele apar la „Aglomerat”, pentru că ML-ul local nu trece de ~70%.
  - Ce lipsește pentru date reale (Marius, cu Supabase):
    - starea biletelor: tabel `ticket_status (activity_id, status, updated_at, updated_by)` sau o coloană în programul din baza de date, citită de `useSchedule`;
    - `zone_messages (id, zone_id, text, created_by, created_at)`, plus push către telefoanele din zonă după ultimul `location_pings` (Kaan);
    - `incidents (id, zone_id, kind, text, status, reporter, created_at)`, pe care le scrie SOS-ul Alexiei;
    - „În plan” dintr-un view peste `journey_steps`, în loc de `simulateVisitors`;
    - RLS pentru scriere: `(auth.jwt() -> 'app_metadata' ->> 'role') = 'organizer'`.
    - Până atunci, panoul web și telefonul nu împart starea. Sold out-ul ajunge în aplicație doar în același browser, iar mesajele nu ajung încă la nimeni.
  - Observat în „În plan”: planificatorul trimite mulți oameni la același loc de mâncare. Următorul pas firesc: încărcarea planificată să intre în `crowdAt`, ca planificatorul să echilibreze (principiul 5).
- Următorul: pasul 8 (depinde de piesele colegilor).

1. **Date pentru planificator.**
   - `src/data/schedule.js`: programul serii demo, `hours`, `minAge`, `ticket`.
   - `walkMin` și `crowdAt`.
   - `birthYear` în `ME`, `ageRules`.
   - Totul expus prin `hooks.js` (`useSchedule`, …).
2. **Scorul și planificatorul**, ca funcții pure, cu teste în `tests/journey.test.mjs`. Testele acoperă:
   - fără suprapuneri; respectă `until` și programul locațiilor;
   - filtrează după `minAge`; nu propune concerte sold out;
   - punctele fixe rămân; `replan` păstrează pașii făcuți;
   - bonusul de explorare schimbă ordinea.
3. **Starea journey-ului:** check-in, pași, făcut / sărit / schimbat, semnale, hook-ul `useJourney()`.
4. **Interfața:**
   - cardul „Seara ta” pe Home (înainte și după check-in);
   - ecranul `src/app/journey.js`, adăugat în Stack-ul din `src/app/_layout.js`;
   - sheet-ul „Schimbă”;
   - progresul (pași și locuri descoperite);
   - rezumatul de final.
5. **Replanificarea** (sărit pas, întârziere, zonă plină) și **notificările locale** înainte de fiecare pas.
6. **Vârsta:** întrebarea unică la check-in dacă lipsește, filtrele și ponderile pe grupe.
7. **Căutarea pe Home:** artiști, locații, restaurante, evenimente, din hook-urile existente. Butonul de căutare din header nu face nimic acum.
8. **Mai târziu, după ce vin piesele colegilor:**
   - **Razvan:** check-in automat și bifare automată prin geofence, cu coordonatele reale; „Du-mă acolo” pe hartă.
   - **Adriana:** scorul ML în locul formulei; prognoza reală în `crowdAt`.
   - **Marius:** journey-ul și semnalele în Supabase.
   - **kaan:** notificări de la server.
9. **Panoul organizatorului (web).** Conține:
   - harta live și alertele de umplere;
   - mesaje trimise doar unei zone;
   - incidentele raportate de oameni.

   Plus două lucruri noi venite din journey: câți oameni au fiecare loc în plan, pe ore, și bifa „mai sunt bilete / sold out” pe concert.
10. **Integrator pe `main`, tot timpul:** unește branch-urile colegilor și ține `hooks.js` ca punct comun pentru date.

Notă: Alexis a cerut ca deocamdată **să nu mai împărțim sarcini colegilor**. Planul general pe echipă (Marius: Supabase, kaan: auth și push, Adriana: ML, Alexia: Zone, SOS, profil, Razvan: Hartă) rămâne cel discutat anterior. Journey-ul îl face Alexis singur.
