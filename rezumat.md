# NIBIRU Heatmap — ce face aplicația acum

Stare la 12 decembrie 2026, branch `Razvan`. Branch-ul conține munca întregii echipe: `main`, `kaan`, `Marius`, `adriana`, `Alexis` și `alexia` sunt toate incluse, până la ultimul commit al fiecăruia.

## Pe scurt

Aplicație mobilă (Expo SDK 58, React Native; merge și în browser) pentru vizitatorii complexului NIBIRU din Costinești. Îți arată în timp real cât de aglomerat e fiecare loc, te duce unde vrei pe o hartă 3D, îți face planul serii și îți arată ce se întâmplă live pe scene.

Are patru taburi (Acasă, Hartă, Zone, Cont), un buton „+” pentru filmat preview-uri și un panou web pentru organizator.

## Ce date sunt reale și ce e simulat

| Parte | Acum |
| --- | --- |
| Conturi, postări, like-uri, comentarii, notificări, profil | Reale dacă Supabase e configurat în `.env.local`. Fără el, aplicația merge pe date demo locale. |
| Aglomerația pe Acasă și Zone | Din Supabase (ping-uri de locație agregate) dacă e configurat. Altfel, simulată, cu prognoză calculată pe telefon. |
| Harta (aglomerație, cozi, prieteni, petreceri, autobuze, trenuri) | **Simulată**: un scenariu de seară, 18:00–02:00. Nu citește încă date reale. |
| Amplasarea clădirilor și a magazinelor pe hartă | **Aproximativă** (67 de locuri). Refacerea pe coordonatele oficiale de pe nibiru.net e în lucru și nu e inclusă încă. |
| Programul concertelor | Parțial inventat pentru demo, marcat ca atare în cod. |

## Autentificare

- Login și înregistrare cu email și parolă, prin Supabase. Mesajele de eroare sunt în română.
- **Mod demo local** („Continuă în modul demo local” pe ecranul de login): intri fără cont, pe date demo, fără nimic sincronizat. Butonul apare doar în development, când Supabase nu e configurat sau cu `EXPO_PUBLIC_DEMO_MODE=1`. Un build de producție cu Supabase cere mereu cont.
- Fără `.env.local`, login-ul cu email afișează „Conexiunea la Supabase nu este configurată.”

## Acasă

- **Story-uri pe locuri**: un rând de cercuri (Nibiru oficial, Promenada, Berăria, Arena…), cele live marcate. Tap deschide viewer-ul, cu like, comentarii și un buton de mers care deschide traseul pe hartă.
- **„Seara ta”** (planul serii, detaliat mai jos).
- **Concerte**: ce e acum și ce urmează, cu preț și link spre bilete pe nibiru.net; le poți salva.
- **Idei între concerte**: activități din complex (tiroliană, padel, gaming…), cu „Vreau să merg”.
- **Mâncare și băuturi**: ordonate după coada cea mai scurtă. Tap deschide locul pe hartă.
- **Festivaluri**: Galaxia, Nebula X, K-Pop Days, cu link spre bilete.
- **Feed de postări**: like (și dublu-tap), comentarii, salvare, distribuire.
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
- „Când să mergi”: ora recomandată de sosire pentru seturile și activitățile tale salvate.
- Un loc de mâncare se deschide pe hartă; o zonă își deschide story-urile.
- Cu Supabase, prognoza vine din măsurătorile reale (și o funcție programată care o recalculează). Fără el scrie clar „Date simulate · nu reflectă aglomerația reală”.

## Cont

- Profil: nume, gusturi muzicale, interese, artiști favoriți.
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
- **Amplasarea de pe hartă nu e încă cea oficială** (în lucru).
- **Check-in-ul automat din locație** nu există; apeși „Am ajuns”.
- **Prognoza din Supabase a Adrianei** cere migrația `20261213000200_forecast_write.sql` și funcția `crowd-forecast` instalate în proiectul Supabase.
- **Push notifications** și locația în fundal cer un development build, nu merg în Expo Go.
- **Nu există `.env.local` pe acest calculator**, deci tot ce ține de Supabase a fost verificat aici doar în modul demo.

## Cum o pornești

```bash
npm install
npx expo start --go   # telefon, cu Expo Go
npx expo start        # apoi „w” pentru browser
```

Verificări: `npx eslint src tests`, `node --test tests/*.test.mjs` (82 de teste), `npm run check:map`.

Documentație detaliată: `docs/MAP_ARCHITECTURE.md` (harta), `docs/HANDOFF.md` (Journey și restul), `supabase/ACCOUNT.md` (activarea backend-ului), `README.md` (ML).
