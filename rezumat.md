# NIBIRU Heatmap — ce face aplicația acum

Stare la 12 decembrie 2026, branch `Razvan`. Branch-ul conține munca întregii echipe: `main`, `kaan`, `Marius`, `adriana`, `Alexis` și `alexia` sunt toate incluse, până la ultimul commit al fiecăruia.

## Pe scurt

Aplicație mobilă (Expo SDK 58, React Native; merge și în browser) pentru vizitatorii complexului NIBIRU din Costinești. Îți arată în timp real cât de aglomerat e fiecare loc, te duce unde vrei pe o hartă 3D, îți face planul serii și îți arată ce se întâmplă live pe scene.

Are patru taburi (Acasă, Hartă, Zone, Cont), un buton „+” pentru filmat preview-uri și un panou web pentru organizator.

## Ce date sunt reale și ce e simulat

| Parte | Acum |
| --- | --- |
| Conturi, like-uri, comentarii, profil | Reale dacă Supabase e configurat în `.env.local`. Fără el, conturi locale pe telefon și date demo. |
| Postări, story-uri, notificări | Cele reale din Supabase, **plus conținutul demo, mereu**: fiecare loc are poze și story-uri și pe un cont real, cât timp baza de date e goală. |
| Aglomerația pe Acasă și Zone | Măsurătorile din Supabase unde există; unde lipsesc, seara simulată, cu prognoză calculată pe telefon (nu mai apare „Indisponibil”). |
| Harta (aglomerație, cozi, prieteni, petreceri, autobuze, trenuri) | **Simulată**: un scenariu de seară, 18:00–02:00, pornit la 22:15 ca restul aplicației. |
| Amplasarea clădirilor și a magazinelor pe hartă | **Cea oficială**, de pe harta NIBIRU: 207 locuri, 29 de zone, 227 de clădiri (`scripts/build-official-map.mjs`). |
| Programul concertelor | Artiștii anunțați pentru 2027 și cei din sezonul 2026; datele neanunțate și orele din seara demo sunt inventate, marcate în `src/data/concerts.js`. |
| Itinerariile altor vizitatori, ratingul locurilor | Demo (`src/data/itineraries.js`); votul tău se păstrează pe telefon. |

## Autentificare

- Login și înregistrare cu email și parolă, prin Supabase. Mesajele de eroare sunt în română.
- **Mod demo local** („Continuă în modul demo local” pe ecranul de login): intri fără cont, pe date demo, fără nimic sincronizat. Butonul apare doar în development, când Supabase nu e configurat sau cu `EXPO_PUBLIC_DEMO_MODE=1`. Un build de producție cu Supabase cere mereu cont.
- Fără `.env.local`, login-ul merge pe **conturi locale** (ținute pe telefon). Ecranul de login arată patru conturi de test, cu o apăsare: vizitator nou, vizitator cu profil, minor, organizator (`src/services/localAccounts.js`).
- Demo-ul pornește cu un profil completat (Pop, Petrecere, concerte salvate), ca toate cardurile personale să aibă ce arăta.

## Acasă

- **Story-uri pe locuri**: un rând de cercuri (Nibiru oficial, Promenada, Berăria, Arena…), cele live marcate. Fiecare scenă, bar și atracție are story-ul ei, în care postează cei de acolo. Viewer-ul are aglomerația locului, like, comentarii și „Du-mă acolo” (traseu pe hartă). Între două locuri, ecranul se întoarce ca un cub (ca pe Instagram): la finalul unui story, la tap pe margine sau la swipe.
- **„Seara ta”** (planul serii, detaliat mai jos).
- **Ce se întâmplă acum** (feedul, imediat sub „Seara ta”): barurile mici, cafenelele, magazinele și locurile de mâncare unde s-a strâns lumea — scenele mari rămân în story-uri. Un card pe loc, cu pozele comunității prin care dai swipe. Locurile sunt ordonate după cât de apreciate sunt și câtă lume e acolo; pozele, după cât de proaspete sunt, câte like-uri au și câți au spus „Vreau să merg”. Like pe poza curentă, distribuire, traseu.
- Printre cardurile feedului, din ce în ce mai jos: **Pentru tine** (recomandări), **Itinerarii de la alți vizitatori**, **Idei între concerte**, **Festivaluri**, **Concerte**, **Mâncare și băuturi**.
- **Itinerarii de la alți vizitatori**: serile făcute de alții, pas cu pas. Le dai like sau dislike; cele mai apreciate stau primele, iar votul tău urcă sau coboară ratingul fiecărui loc din itinerar. Tap pe o oprire pornește traseul.
- **Idei între concerte**: activități din complex (tiroliană, padel, gaming…), amestecate cu idei de moment: scena unde urmează un concert, locul unde se strânge lumea, un restaurant cu coadă scurtă. „Vreau să merg” pune ideea în plan și pornește traseul pe hartă.
- **Concerte**: ce e acum și ce urmează în sezonul 2027 (Center Stage, Berăria, festivalurile din Arena), cu preț și link spre bilete pe nibiru.net; le poți salva.
- **Mâncare și băuturi**: ordonate după coada cea mai scurtă, cu rating. Tap deschide locul pe hartă.
- **Festivaluri**: Galaxia, Nebula X, K-Pop Days, cu link spre bilete.
- **Căutare** (lupa): locuri, mâncare, concerte, activități; ține cont de vârstă.
- **Notificări** (clopoțelul): listă cu citit/necitit.

## „Seara ta” (Journey)

- Apeși „Am ajuns” și primești traseul serii, fără întrebări. Singura întrebare, o singură dată: vârsta.
- Planul alege activități, muzică și mâncare la ore cu coadă mică și aglomerație redusă. Dă prioritate locurilor nevizitate și ține concertele salvate ca puncte fixe.
- Regulile de vârstă filtrează ce se propune (de exemplu alcoolul și ora de final).
- Concertele cu bilet separat arată prețul și starea biletelor; un concert sold out nu se propune.
- Pe fiecare pas: „Du-mă acolo”, „Schimbă” (2–3 variante) și „Sari”. Ecranul de traseu arată toată seara ca o cronologie, cu pașii făcuți bifați.
- Planul se reface singur când întârzii, sari un pas sau o zonă se umple. Primești o notificare înainte de fiecare pas.
- Timpii de mers dintre pași sunt calculați pe aleile reale ale hărții, nu în linie dreaptă.
- La final apare rezumatul serii.

## Harta live

**Navigare și aspect**
- Hartă 3D înclinată, cu trecere în 2D, rotire, zoom și busolă. Temă de noapte și de zi; mod Festival și mod Resort.
- Clădiri 3D pentru repere: Arena, Central Stage, Berăria, Hype, parcul de distracții, gara, porțile.
- Harta rămâne curată la orice zoom: de departe vezi scenele și prietenii, de aproape apar toate locurile, cu timpii de așteptare. Markerele nu se suprapun.

**Ce vezi pe ea**
- **Heatmap de aglomerație**, pornit sau oprit dintr-un buton. Straturi separate pentru petreceri, cozi, prieteni, toalete și transport.
- **Locuri**, cu filtre: Muzică, Mâncare, Baruri, Toalete, Shopping, Distracție, Prieteni, Servicii, Zone liniștite. Un filtru arată toate potrivirile și încadrează camera pe ele.
- **Prieteni** care își partajează locația: pin cu inițiale și prenume, mereu vizibil.
- **Live Pulse**: petreceri spontane detectate, cu genul muzical probabil.
- **Cronologie**: derulezi seara de la 18:00 la 02:00 și vezi cum se schimbă aglomerația.

**Când apeși pe un loc**
- Coada în minute, aglomerația zonei, distanța și timpul pe jos, rating.
- **Anticipare din „go there”**: câți oameni au apăsat „Mergi” spre acel loc și cum va arăta peste ~8 minute; dacă se aglomerează, propune o alternativă.
- **Cele mai apreciate story-uri** de acolo sau din apropiere.
- Detalii pe tip de loc: program de scenă, toalete (curățenie, consumabile), meniu și prețuri, plecări de tren și autobuz.
- Poți raporta ce vezi (coadă mare, închis…) și da o notă.

**Trasee și întâlniri**
- **Traseu** până la orice loc, în patru variante: cel mai rapid, cel mai puțin aglomerat, cel mai scurt, accesibil. Apoi navigare pas cu pas.
- **Smart Meet**: alege punctul de întâlnire cu un prieten, în cinci moduri (cel mai rapid punct, la jumătate, merg eu, vine el, punct fix). Punctul se mută dacă se schimbă condițiile.
- **Group Meet**: același lucru pentru până la 5 persoane, cu explicația „De ce acest punct?”.
- Dacă punctul fix devine foarte aglomerat, îl poți muta la cel mai apropiat loc liniștit.

**Festival**
- Pentru artistul favorit: când să pleci ca să prinzi loc, în ce zonă din fața scenei și ce poți face până atunci.

**Căutare și asistent**
- Cauți locuri și prieteni. Asistentul răspunde la întrebări simple („unde e cea mai liberă toaletă?”) și poate porni un traseu sau o întâlnire, cu confirmarea ta.

**Notificări ale hărții**
- Apar ca previzualizări cu buton de închidere. Cele despre autobuze, aglomerație și zone în creștere sunt oprite implicit; le pornești din Straturi → Notificări.

## Zone

- Lista zonelor și a locurilor de mâncare, cu ocuparea în procente și nivelul (Liniștit, Moderat…), pentru acum, +30 și +60 de minute.
- Filtre: Toate, Zone, Mâncare, Pentru tine, plus filtre pe gen și interese.
- „Pentru tine”: locuri recomandate după gusturile tale; preferințele se editează direct aici.
- „Când să mergi”: ora recomandată de sosire pentru seturile și activitățile tale salvate. Dacă n-ai ales încă nimic, arată ce e popular în seara asta.
- Un loc de mâncare se deschide pe hartă; o zonă își deschide story-urile.
- Cu Supabase, prognoza vine din măsurătorile reale (și o funcție programată care o recalculează). Fără el scrie clar „Date simulate · nu reflectă aglomerația reală”.

## Cont

- Profil: nume, gusturi muzicale (12 genuri), interese (10, de la adrenalină la relaxare), artiști favoriți.
- Concerte și activități salvate; statistici personale.
- Setări și deconectare. În demo scrie „Mod demo local”.
- Cu Supabase, profilul se sincronizează între dispozitive.

## „+” — preview-uri

- Filmezi un clip scurt dintr-un loc și îl publici ca preview, legat de zona în care ești.
- Ecranul de preview-uri le derulează pe verticală, cu aglomerația locului și butonul de mers pe hartă.
- În demo, preview-ul rămâne doar pe telefonul tău.

## Panoul organizatorului (`/organizer`, doar web)

- Harta zonelor cu ocuparea de acum și peste 30 și 60 de minute.
- Alerte pentru zonele care se umplu, mesaje trimise pe zonă, încărcarea planificată din traseele „Seara ta”.
- Incidente și starea biletelor (un concert marcat sold out nu mai e propus vizitatorilor).
- Cere rol de organizator; în demo are scenarii simulate (Lejer, Mixt, Aglomerat).

## Locație și prognoză

- Cu cont real și acordul tău, telefonul trimite ping-uri de locație; aplicația vede doar totaluri pe zonă, niciodată persoane.
- Prognoza de aglomerație (30 și 60 de minute) și recomandările rulează pe telefon, dintr-un model antrenat în `backend/`.

## Ce nu e gata

- **Harta nu e legată de date reale.** Aglomerația, cozile și prietenii de pe hartă sunt simulate, chiar și cu Supabase configurat.
- **Anticiparea din „go there” numără acum doar intenția ta plus vizitatori simulați.** Migrația `20261214000000_go_intents.sql` trebuie aplicată în Supabase ca să numere oameni reali.
- **Check-in-ul automat din locație** nu există; apeși „Am ajuns”.
- **Prognoza din Supabase a Adrianei** cere migrația `20261213000200_forecast_write.sql` și funcția `crowd-forecast` instalate în proiectul Supabase.
- **Push notifications** și locația în fundal cer un development build, nu merg în Expo Go.
- **În Supabase lipsesc tabelele** `festival_profiles`, `festival_set_times` (migrația `20261212010000_account_timing.sql`) și `go_intents`. Până se aplică, profilul se ține în metadatele contului, iar orele concertelor vin din datele demo.
- **Contul de organizator real** are nevoie de `app_metadata.role = 'organizer'`, pus din panoul Supabase.
- **Story-urile cu tranziția-cub și feedul pe locuri** au fost verificate în browser; pe iOS și Android încă nu.
- **Harta și restul aplicației au simulări separate de aglomerație**: același loc poate arăta alt procent pe hartă decât în Zone.

## Cum o pornești

```bash
npm install
npx expo start --go   # telefon, cu Expo Go
npx expo start        # apoi „w” pentru browser
```

Verificări: `npx eslint src tests`, `node --test tests/*.test.mjs` (89 de teste), `npm run check:map`.

Documentație detaliată: `docs/MAP_ARCHITECTURE.md` (harta), `docs/HANDOFF.md` (Journey și restul), `supabase/ACCOUNT.md` (activarea backend-ului), `README.md` (ML).
