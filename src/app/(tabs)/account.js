import { useEffect, useRef, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { signOut, useAuth } from '../../context/AuthContext';
import { loadAccount, saveAccount } from '../../services/db';
import { Button, Label, StageSummary, s } from '../../components/ProfileUI';
import { FESTIVAL, areaById } from '../../data/mock';
import { confirm, editions, initial, insights, past, toggle, upcoming } from '../../data/profile';
import { colors as c, fonts } from '../../theme';

const storagePrefix = 'nibiru.account.demo.v1';
const genres = [...new Set([...upcoming, ...past].map((set) => set.genre))];

function Choices({ options, values, change, label = (value) => value }) {
  return (
    <View style={s.row}>
      {options.map((value) => (
        <Button
          key={value}
          selected={values.includes(value)}
          onPress={() => change(toggle(values, value))}
        >
          {label(value)}
        </Button>
      ))}
    </View>
  );
}

function Editor({ mode, profile, save, cancel, busy }) {
  const [draft, setDraft] = useState(profile);
  const update = (field) => (value) => setDraft((current) => ({ ...current, [field]: value }));
  const intro = mode === 'intro';
  const edit = mode === 'edit';
  return (
    <View style={{ gap: 16 }}>
      {edit && (
        <>
          <Label style={s.heading}>Nume afișat</Label>
          <TextInput
            accessibilityLabel="Nume afișat"
            value={draft.name}
            onChangeText={update('name')}
            maxLength={50}
            style={[
              s.text,
              {
                backgroundColor: c.surfaceRaised,
                padding: 14,
                borderRadius: 12,
              },
            ]}
          />
        </>
      )}
      {(edit || intro) && (
        <>
          <Label style={s.heading}>Ce muzică asculți?</Label>
          <Choices options={genres} values={draft.genres} change={update('genres')} />
        </>
      )}
      {edit && (
        <>
          <Label style={s.heading}>Artiști favoriți</Label>
          <Choices
            options={upcoming.map((item) => item.id)}
            values={draft.favorites}
            change={update('favorites')}
            label={(id) => upcoming.find((item) => item.id === id).artist}
          />
        </>
      )}
      {(intro || mode === 'history') && (
        <>
          <Label style={s.heading}>La ce festivaluri ai fost?</Label>
          <Choices
            options={editions}
            values={draft.attended}
            change={(attended) => {
              setDraft({
                ...draft,
                attended,
                seen: attended.includes(FESTIVAL) ? draft.seen : [],
              });
            }}
          />
          {profile.seen.length > 0 && (
            <Label style={s.muted}>
              Dacă scoți {FESTIVAL}, se șterg și seturile văzute acolo la salvare.
            </Label>
          )}
        </>
      )}
      {mode === 'seen' && (
        <>
          <Label style={s.heading}>Am fost · {FESTIVAL}</Label>
          <Label style={s.muted}>
            Alege seturile văzute. Se confirmă și participarea la festival.
          </Label>
          <Choices
            options={past.map((item) => item.id)}
            values={draft.seen}
            change={update('seen')}
            label={(id) => {
              const set = past.find((item) => item.id === id);
              return set.artist + ' · ' + areaById(set.stageId).name;
            }}
          />
        </>
      )}
      <View style={s.row}>
        <Button primary disabled={busy || !draft.name.trim()} onPress={() => save(confirm(draft))}>
          Salvează
        </Button>
        <Button disabled={busy} onPress={intro ? () => save(confirm(profile)) : cancel}>
          {intro ? 'Mai târziu' : 'Anulează'}
        </Button>
      </View>
    </View>
  );
}

function Program({ profile, picks, save, busy }) {
  const [all, setAll] = useState(false);
  return (
    <View style={s.section}>
      <Label style={s.heading}>{all ? 'Program demo · în seara asta' : 'Pentru tine'}</Label>
      {!all && !picks.length && (
        <Label style={s.muted}>Explorează programul și salvează ce vrei să vezi.</Label>
      )}
      {(all ? upcoming : picks).map((set) => {
        const saved = profile.saved.includes(set.id);
        return (
          <View key={set.id} style={s.line}>
            <Label style={{ color: c.blue }}>
              {set.time} / {areaById(set.stageId).name} · {set.genre}
            </Label>
            <Label style={s.heading}>{set.artist}</Label>
            {!!set.reason && <Label>{set.reason}</Label>}
            <View style={s.row}>
              <Button
                selected={saved}
                disabled={busy}
                onPress={() => save({ ...profile, saved: toggle(profile.saved, set.id) }, false)}
              >
                {saved ? 'Salvat · elimină' : 'Salvează setul'}
              </Button>
            </View>
          </View>
        );
      })}
      <View style={s.row}>
        <Button onPress={() => setAll(!all)}>
          {all ? 'Înapoi la sugestii' : 'Explorează programul'}
        </Button>
      </View>
      {!!profile.saved.length && (
        <Label style={{ color: c.blue }}>
          De văzut · {FESTIVAL} ·{' '}
          {upcoming
            .filter((set) => profile.saved.includes(set.id))
            .map((set) => set.artist)
            .join(', ')}
        </Label>
      )}
    </View>
  );
}

export default function AccountScreen() {
  const { user } = useAuth();
  if (!user) return null;
  return <Account key={user.uid} user={user} />;
}

function Account({ user }) {
  const storageKey = storagePrefix + ':' + user.uid;
  const insets = useSafeAreaInsets();
  const scroll = useRef(null);
  const [data, setData] = useState(null);
  const [mode, setMode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    // This phone first; a new phone gets the copy saved in Supabase.
    AsyncStorage.getItem(storageKey)
      .then(async (raw) => (raw ? JSON.parse(raw) : await loadAccount()))
      .then((stored) => {
        if (live) setData(stored ?? initial);
      })
      .catch(() => {
        if (live) setMessage('Nu am putut încărca profilul.');
      });
    return () => {
      live = false;
    };
  }, [retry, storageKey]);

  useEffect(() => {
    if (message !== 'Salvat pe acest dispozitiv') return;
    const timeout = setTimeout(() => setMessage(''), 1800);
    return () => clearTimeout(timeout);
  }, [message]);

  if (!data)
    return (
      <View style={{ padding: 32, marginTop: insets.top }}>
        <Label>{message || 'Se încarcă profilul…'}</Label>
        {!!message && (
          <Button
            onPress={() => {
              setMessage('');
              setRetry(retry + 1);
            }}
          >
            Reîncearcă
          </Button>
        )}
      </View>
    );

  const id = data.active;
  const profile = data[id];
  const stats = insights(profile);
  const editor = profile.ready ? mode : 'intro';
  const other = id === 'demo' ? 'newcomer' : 'demo';
  function open(next) {
    setMode(next);
    setMessage('');
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  async function persist(next, top = true) {
    if (busy) return;
    setBusy(true);
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(next));
      // Name + genres go to the profile (recommendations use them); offline is fine.
      saveAccount(next).catch((e) => console.warn('[account] sync failed:', e?.message ?? e));
      setData(next);
      if (top) open('');
      if (next.active !== id) setExpanded(false);
      else setMessage('Salvat pe acest dispozitiv');
    } catch {
      setMessage('Salvarea a eșuat. Încearcă din nou.');
    } finally {
      setBusy(false);
    }
  }
  const save = (next, top) => persist({ ...data, [id]: next }, top);
  const names = upcoming
    .filter((set) => profile.favorites.includes(set.id))
    .map((set) => set.artist);
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + 120,
          width: '100%',
          maxWidth: 680,
          alignSelf: 'center',
          gap: 22,
        }}
      >
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Label style={{ color: c.pink, fontFamily: fonts.extrabold }}>NIBIRU / PROFIL</Label>
          {!mode && (
            <Button disabled={busy} onPress={() => persist({ ...data, active: other })}>
              {id === 'demo' ? 'Profil nou' : 'Profil demo'}
            </Button>
          )}
        </View>
        <View style={s.row}>
          <View
            style={{
              backgroundColor: c.blue,
              borderRadius: 30,
              width: 56,
              height: 56,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Label style={[s.heading, s.ink]}>
              {profile.name
                .split(/\s+/)
                .slice(0, 2)
                .map((word) => word[0])
                .join('')
                .toUpperCase()}
            </Label>
          </View>
          <Label style={[s.title, { flex: 1 }]}>{profile.name}</Label>
        </View>
        {!stats.total && !mode && (
          <Label>
            {profile.genres.length
              ? 'Ai ales ' + profile.genres.join(', ') + '.'
              : 'Alege muzica pe care o asculți și îți sugerăm primul set.'}
          </Label>
        )}
        {editor ? (
          <Editor
            key={id + editor}
            mode={editor}
            profile={profile}
            save={save}
            busy={busy}
            cancel={() => open('')}
          />
        ) : (
          <>
            {!!stats.total && <StageSummary stats={stats} edit={() => open('seen')} />}
            <View style={s.row}>
              <Button primary onPress={() => open('edit')}>
                Editează profilul
              </Button>
            </View>
            <Program key={id} profile={profile} picks={stats.picks} save={save} busy={busy} />
            {!stats.total && <StageSummary stats={stats} edit={() => open('seen')} />}
            <View style={s.section}>
              <Label style={s.heading}>Gusturile mele</Label>
              <Label style={s.muted}>Genuri alese · atinge pentru a edita</Label>
              <View style={s.row}>
                {profile.genres.map((genre) => (
                  <Button key={genre} selected onPress={() => open('edit')}>
                    {genre}
                  </Button>
                ))}
                <Button onPress={() => open('edit')}>+ Preferințe</Button>
              </View>
              {!!names.length && <Label>Artiști favoriți · {names.join(', ')}</Label>}
              {!!stats.total && (
                <Label style={{ color: c.blue }}>
                  Seturi văzute la Nibiru ·{' '}
                  {Object.entries(stats.observed)
                    .map(([genre, count]) => genre + ' × ' + count)
                    .join('   ')}
                </Label>
              )}
            </View>
            <View style={s.section}>
              <Label style={s.heading}>Festivalurile mele</Label>
              {profile.attended.slice(0, expanded ? undefined : 3).map((edition) => (
                <View key={edition} style={s.line}>
                  <Label>{edition}</Label>
                  {edition === FESTIVAL && !!stats.total && (
                    <Label style={s.muted}>
                      {stats.total === 1 ? 'Un set văzut' : stats.total + ' seturi văzute'}
                    </Label>
                  )}
                </View>
              ))}
              <View style={s.row}>
                <Button onPress={() => open('history')}>+ Adaugă sau editează ediții</Button>
                {profile.attended.length > 3 && (
                  <Button onPress={() => setExpanded(!expanded)}>
                    {expanded ? 'Restrânge' : 'Vezi toate'}
                  </Button>
                )}
              </View>
            </View>
          </>
        )}
        <Label style={s.muted}>Demo local · Scenele, artiștii și programul sunt ilustrative.</Label>
        <View style={s.line}>
          <Label style={s.muted}>Cont · {user.email}</Label>
          <View style={s.row}>
            <Button disabled={busy} onPress={() => signOut().catch(() => setMessage('Deconectarea a eșuat. Încearcă din nou.'))}>
              Deconectează-te
            </Button>
          </View>
        </View>
      </ScrollView>
      {!!message && (
        <View
          style={{
            position: 'absolute',
            top: insets.top + 10,
            alignSelf: 'center',
          }}
        >
          <Button onPress={() => setMessage('')}>{message} ×</Button>
        </View>
      )}
    </View>
  );
}
