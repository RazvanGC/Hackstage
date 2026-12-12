# Activarea profilului și a prognozelor

1. În Supabase Authentication activează Email. Verifică Site URL și linkul de confirmare. Utilizatorul se conectează cu adresa confirmată și parola, iar aplicația folosește sesiunea Supabase existentă.
2. Rulează migrările lipsă în ordine, în SQL Editor sau cu Supabase CLI. Prima creează zonele, istoricul aglomerației și infrastructura preview-urilor. A doua creează profilurile și orele seturilor. Nu rula din nou migrări deja aplicate.
3. Activează extensia pg_cron și programează o singură dată colectarea măsurătorilor agregate dacă nu există deja o sarcină echivalentă.

```sql
select cron.schedule('crowd-snapshot', '*/10 * * * *', 'select public.take_crowd_snapshot()');
```

4. În Table Editor completează `festival_set_times` numai cu ore confirmate. Pentru fiecare set, folosește `set_id` și `area_id` din catalogul de mai jos. Introdu `starts_at` și `ends_at` cu dată, oră și fus orar. Pentru evenimentele care se termină după miezul nopții folosește data următoare.

| set_id | area_id |
| --- | --- |
| irina-rimes | promenada |
| luis-gabriel | beraria |
| iuly-neamtu | beraria |
| leo-balkan-fire | arena |

5. Configurează variabilele publice din `.env.example` în `.env.local` și repornește Expo. Folosește doar cheia publicabilă. Pentru verificare autentifică-te, salvează un set, reîncarcă aplicația și verifică dintr-un alt cont că salvarea este privată.

## Cum se calculează „Când să mergi”

Aplicația citește datele la deschidere, la revenirea în prim-plan și o dată pe minut. Folosește ultimele 3–7 măsurători la 10 minute din crowd_snapshots, cu cel puțin o valoare pozitivă. Ultima măsurătoare trebuie să aibă cel mult 15 minute. Golurile mai mari de 15 minute întrerup seria. Un proiect fără participanți sau fără măsurători nu furnizează o prognoză.

Panta regresiei liniare se aplică ultimei ocupări măsurate, cu înjumătățirea variației după 30 de minute. Sunt comparate momentele de acum și peste 15, 30, 45 și 60 de minute. Recomandarea este o oră de sosire în România. Nu presupune acces la poziția utilizatorului. Pentru seturi se păstrează o marjă de 5 minute înainte de început când este posibil. Diferențele sub 3 puncte procentuale nu justifică așteptarea.

Seturile salvate au prioritate, apoi artiștii favoriți, activitățile salvate, genurile și interesele. Activitățile care depind de un program necunoscut sunt omise. Prognoza estimează aglomerația, fără să confirme accesul. Profilurile locale de test nu se importă în cont.

## Stocarea profilului

Aplicația folosește exclusiv Supabase Auth. Dacă API-ul răspunde cu PGRST205 pentru festival_profiles, profilul se păstrează în user_metadata.festival_profile din Supabase Auth. Aceste metadate sunt editabile de utilizator și pot fi incluse în token. Nu le folosi pentru autorizare sau informații secrete. La autentificare sau reîncărcare după migrare, prima salvare preia opțiunile din metadate și creează rândul din tabel. Din acel moment tabelul este sursa profilului.

RLS verifică auth.uid() și exclude sesiunile anonime. O eroare de acces sau de rețea nu comută pe metadate. Tabelul oferă control concurent prin revision. Înainte de migrare, verificarea versiunii din metadate nu poate garanta atomicitatea a două salvări simultane.
