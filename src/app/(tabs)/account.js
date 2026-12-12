import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pencil } from 'lucide-react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useProfile } from '../../state/ProfileState';
import { useEvents, useFestivals } from '../../data/hooks';
import { openNibiru } from '../../lib/links';
import BookmarkButton from '../../components/BookmarkButton';
import { signOut } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { useAuth } from '../../context/AuthContext';
import { Button, Label, StageSummary, s } from '../../components/ProfileUI';
import { FESTIVAL, areaById, EVENTS } from '../../data/mock';
import { confirm, editions, genres, past, toggle } from '../../data/profile';
import { colors as c, fonts } from '../../theme';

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
  const { active } = useProfile();
  const available = active === 'demo' ? past : past.filter((set) => set.live);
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
          <Choices
            options={[...new Set([...genres, ...profile.genres])]}
            values={draft.genres}
            change={update('genres')}
          />
        </>
      )}
      {edit && (
        <>
          <Label style={s.heading}>Artiști favoriți</Label>
          <Choices
            options={EVENTS.map((item) => item.id)}
            values={draft.favorites}
            change={update('favorites')}
            label={(id) => EVENTS.find((item) => item.id === id).artist}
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
            options={available.map((item) => item.id)}
            values={draft.seen}
            change={update('seen')}
            label={(id) => {
              const set = available.find((item) => item.id === id);
              return set.artist + ' · ' + areaById(set.areaId).name;
            }}
          />
        </>
      )}
      <View style={s.row}>
        <Button
          primary
          disabled={busy || !draft.name.trim()}
          onPress={() => save(confirm({ ...draft, saved: profile.saved }))}
        >
          Salvează
        </Button>
        <Button disabled={busy} onPress={intro ? () => save(confirm(profile)) : cancel}>
          {intro ? 'Mai târziu' : 'Anulează'}
        </Button>
      </View>
    </View>
  );
}

function Program() {
  const events = useEvents();
  const festivals = useFestivals();
  const { profile, stats } = useProfile();
  const [tab, setTab] = useState(
    stats.picks.length ? 'Pentru tine' : profile.saved.length ? 'Salvate' : 'Program',
  );
  const catalog = [...events, ...festivals];
  const saved = catalog.filter((item) => profile.saved.includes(item.id));
  const picks = stats.picks.map((pick) => ({
    ...events.find((item) => item.id === pick.id),
    reason: pick.reason,
  }));
  const items = tab === 'Salvate' ? saved : tab === 'Program' ? catalog : picks;
  return (
    <View style={s.section}>
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: c.surfaceRaised,
          borderRadius: 18,
          padding: 4,
        }}
      >
        {['Pentru tine', 'Program', 'Salvate'].map((label) => {
          const selected = tab === label;
          return (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setTab(label)}
              style={{
                flex: 1,
                minHeight: 44,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 15,
                backgroundColor: selected ? c.blue : 'transparent',
              }}
            >
              <Label
                style={{
                  fontSize: 13,
                  fontFamily: fonts.extrabold,
                  color: selected ? c.bg : c.text,
                }}
              >
                {label}
              </Label>
            </Pressable>
          );
        })}
      </View>
      {!items.length && (
        <Label style={s.muted}>
          {tab === 'Salvate'
            ? 'Salvează concerte și festivaluri din Acasă sau din Program.'
            : 'Explorează programul și salvează ce vrei să vezi.'}
        </Label>
      )}
      {items.map((item) => (
        <View
          key={item.id}
          style={{
            padding: 12,
            borderRadius: 20,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Image
              source={item.poster}
              contentFit="cover"
              style={{ width: 84, height: 108, borderRadius: 12 }}
            />
            <View style={{ flex: 1, gap: 5, justifyContent: 'center' }}>
              <Label style={{ color: item.live ? c.pink : c.blue, fontFamily: fonts.bold }}>
                {item.live ? '● LIVE' : item.when || item.dates}
              </Label>
              <Label style={s.heading}>{item.artist || item.name}</Label>
              <Label style={s.muted}>{item.area?.name || areaById('arena').name}</Label>
              {!!item.reason && <Label style={{color:c.blue,fontSize:14}}>{item.reason}</Label>}
            </View>
          </View>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Button
              primary
              onPress={() =>
                item.live
                  ? router.push({ pathname: '/stage/[id]', params: { id: item.areaId } })
                  : openNibiru(item.url)
              }
            >
              {item.live
                ? 'Vezi live'
                : item.price
                  ? 'Bilete · ' + item.price + ' RON ↗'
                  : 'Vezi festivalul ↗'}
            </Button>
            <BookmarkButton item={item} />
          </View>
        </View>
      ))}
    </View>
  );
}

export default function AccountScreen() {
  const { user } = useAuth();
  if (!user) return null;
  return <Account key={user.uid} user={user} />;
}

function Account({ user }) {
  const insets = useSafeAreaInsets();
  const scroll = useRef(null);
  const {
    active: id,
    profile,
    stats,
    busy,
    failed,
    retry,
    save: commit,
    switchProfile,
  } = useProfile();
  const [mode, setMode] = useState('');
  const [message, setMessage] = useState('');
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => setMessage(''), 1800);
    return () => clearTimeout(timeout);
  }, [message]);

  if (!id)
    return (
      <View style={{ padding: 32, marginTop: insets.top }}>
        <Label>{failed ? 'Nu am putut încărca profilul.' : 'Se încarcă profilul…'}</Label>
        {failed && <Button onPress={retry}>Reîncearcă</Button>}
      </View>
    );
  const editor = profile.ready ? mode : 'intro';

  function open(next) {
    setMode(next);
    setMessage('');
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  async function save(next) {
    if (await commit(next)) {
      open('');
      setMessage('Salvat pe acest dispozitiv');
    }
  }
  const names = EVENTS.filter((set) => profile.favorites.includes(set.id)).map((set) => set.artist);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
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
          gap: 16,
        }}
      >
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Label style={{ color: c.pink, fontFamily: fonts.extrabold }}>
            {id === 'demo' ? 'NIBIRU / DEMO' : 'NIBIRU / CONT'}
          </Label>
          {!mode && (
            <Button
              disabled={busy}
              onPress={async () => {
                if (await switchProfile()) {
                  setExpanded(false);
                  open('');
                }
              }}
            >
              {id === 'demo' ? 'Contul meu' : 'Profil demo'}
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
          <View style={{ flex: 1, gap: 3 }}>
            <Label style={s.title}>{profile.name}</Label>
            <Label style={s.muted}>{id === 'demo' ? 'Istoric demonstrativ' : user.email}</Label>
          </View>
          {!editor && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Editează profilul"
              onPress={() => open('edit')}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? c.blue : c.pink,
              })}
            >
              <Pencil size={19} color={c.onAccent} />
            </Pressable>
          )}
        </View>
        {!stats.total && !mode && !stats.picks.length && (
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
            <Program key={id} />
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
        <Label style={s.muted}>
          Programul din Acasă · simulare 1 iulie 2027. Preferințele se păstrează pe acest
          dispozitiv.
        </Label>
        <View style={s.line}>
          <Label style={s.muted}>Cont conectat · {user.email}</Label>
          <View style={s.row}>
            <Button
              disabled={busy}
              onPress={() =>
                signOut(auth).catch(() => setMessage('Deconectarea a eșuat. Încearcă din nou.'))
              }
            >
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
