import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bookmark,
  CalendarDays,
  Camera,
  ChevronRight,
  Compass,
  Images,
  Music2,
  Pencil,
  Settings,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { VisitAdvice } from '../../components/VisitAdvice';
import { useProfile } from '../../state/ProfileState';
import { useUploads } from '../../state/moments';
import { useEvents, useFestivals } from '../../data/hooks';
import { openNibiru } from '../../lib/links';
import { ActivityList } from '../../components/Activities';
import { interests } from '../../data/activities';
import BookmarkButton from '../../components/BookmarkButton';
import { signOut, useAuth } from '../../context/AuthContext';
import { Button, Label, StageSummary, s } from '../../components/ProfileUI';
import { FESTIVAL, areaById, EVENTS } from '../../data/mock';
import { confirm, editions, insights, genres, toggle } from '../../data/profile';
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
  const { events } = useProfile();
  const available = events.filter((set) => set.live || set.ended || profile.seen.includes(set.id));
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
      {(intro || edit) && (
        <>
          <Label style={s.heading}>Ce îți place în afara muzicii?</Label>
          <Choices
            options={Object.keys(interests)}
            label={(id) => interests[id]}
            values={draft.interests ?? []}
            change={update('interests')}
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
          <StageSummary stats={insights(draft, events)} />
          <Label style={s.muted}>
            {available.length
              ? 'Alege seturile văzute. Se confirmă și participarea la festival.'
              : 'Nu sunt încă seturi cu ora de început confirmată care să fi început.'}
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
          onPress={() =>
            save(confirm({ ...draft, saved: profile.saved, visited: profile.visited ?? [] }))
          }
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

const titles = {
  intro: 'Personalizează profilul',
  edit: 'Editează profilul',
  seen: 'Seturi văzute',
  history: 'Festivalurile mele',
  saved: 'Salvate',
  activities: 'Activități',
  program: 'Program',
  picks: 'Pentru tine',
  settings: 'Setări',
};

function Row({ icon: Icon, title, detail = '', onPress }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
    >
      <Icon color={c.text} size={20} strokeWidth={1.8} />
      <Label style={[styles.rowTitle, { flex: 1 }]}>{title}</Label>
      {!!detail && <Label style={s.muted}>{detail}</Label>}
      <ChevronRight color={c.textMuted} size={17} />
    </Pressable>
  );
}

function Concert({ item, close }) {
  const title = item.artist || item.name;
  const action = item.live
    ? 'Vezi live'
    : item.price
      ? 'Bilete · ' + item.price + ' RON'
      : 'Vezi festivalul';
  function show() {
    if (!item.live) return openNibiru(item.url);
    close();
    router.push({ pathname: '/stage/[id]', params: { id: item.areaId } });
  }
  return (
    <View style={styles.concert}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={action + ' · ' + title}
        onPress={show}
        style={({ pressed }) => [styles.concertBody, pressed && { opacity: 0.72 }]}
      >
        <Image source={item.poster} contentFit="cover" style={styles.poster} />
        <View style={{ flex: 1, gap: 3 }}>
          <Label style={styles.rowTitle}>{title}</Label>
          <Label style={styles.small}>
            {item.when || item.dates} · {item.area?.name || areaById('arena').name}
          </Label>
          {!!item.reason && <Label style={styles.small}>{item.reason}</Label>}
          <Label style={styles.link}>
            {action} {item.live ? '›' : '↗'}
          </Label>
        </View>
      </Pressable>
      <BookmarkButton item={item} />
    </View>
  );
}

function StageHighlight({ stats, onPress }) {
  const { leaders, total } = stats;
  const first = leaders[0];
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.group}>
      <Image source={areaById(first.id).cover} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient colors={['#08081199', '#090710ec']} style={styles.highlight}>
        <View style={styles.between}>
          <Label style={styles.eyebrow}>
            {total === 1
              ? 'Prima ta scenă'
              : leaders.length > 1
                ? 'Scene la egalitate'
                : 'Scena ta'}{' '}
            · {FESTIVAL}
          </Label>
          <ChevronRight size={19} color={c.text} />
        </View>
        <Label style={styles.hero}>{leaders.map((stage) => stage.name).join(' + ')}</Label>
        <Label>
          {total === 1
            ? 'Un set văzut'
            : (leaders.length > 1 ? 'La fiecare · ' : '') +
              first.count +
              ' din ' +
              total +
              ' seturi văzute'}
        </Label>
      </LinearGradient>
    </Pressable>
  );
}

export default function AccountScreen() {
  const { user, guest, exitGuest } = useAuth();
  return user ? <Account key={user.id} user={user} guest={guest} exitGuest={exitGuest} /> : null;
}

function Account({ user, guest, exitGuest }) {
  const insets = useSafeAreaInsets();
  const uploads = useUploads();
  // Albumele publicului sunt ale organizatorilor; în demo rămân vizibile, ca să poată fi arătate.
  const organizer = user.role === 'organizer' || !!user.demo || !!guest || __DEV__;
  const events = useEvents();
  const festivals = useFestivals();
  const {
    active,
    profile,
    stats,
    busy,
    failed,
    retry,
    save: commit,
    configured,
    advice,
  } = useProfile();
  const [mode, open] = useState('');
  const [message, setMessage] = useState('');
  const close = () => open('');
  async function logout() {
    close();
    // Local demo: back to the login screen, there is no session to sign out of.
    if (guest) return exitGuest();
    try {
      await signOut();
    } catch {
      close();
      setMessage('Deconectarea a eșuat. Încearcă din nou.');
    }
  }
  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => setMessage(''), 1800);
    return () => clearTimeout(timeout);
  }, [message]);

  if (!active)
    return (
      <View style={[styles.content, { paddingTop: insets.top + 24 }]}>
        <Label style={s.heading}>Profilul meu</Label>
        <Label style={styles.name}>{user.user_metadata?.display_name || user.email}</Label>
        <Label style={s.muted}>
          {!configured
            ? 'Conexiunea la Supabase nu este configurată.'
            : failed || 'Se încarcă profilul…'}
        </Label>
        {failed && <Button onPress={retry}>Reîncearcă</Button>}
        {!!message && <Label>{message}</Label>}
        <Button onPress={logout}>Deconectează-te</Button>
      </View>
    );

  async function save(next) {
    if (await commit(next)) {
      close();
      setMessage('Profil salvat');
    }
  }

  const catalog = [...events, ...festivals];
  const saved = catalog.filter((item) => profile.saved.includes(item.id));
  const picks = stats.picks.map((pick) => ({
    ...events.find((event) => event.id === pick.id),
    reason: pick.reason,
  }));
  const list =
    mode === 'saved' ? saved : mode === 'picks' ? picks : catalog.filter((item) => !item.ended);
  const { planned, suggestions } = stats.activities;
  const preference = [
    ...profile.genres,
    ...(profile.interests ?? []).map((id) => interests[id]),
  ].join(' · ');
  const initials = profile.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase();
  const activity = suggestions[0];
  return (
    <View style={styles.screen}>
      <ScrollView
        style={{ marginBottom: Math.max(insets.bottom, 12) + 78 }}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: 20 }]}
      >
        <View style={styles.between}>
          <Label style={s.heading}>Profilul meu</Label>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Setări"
            style={styles.icon}
            onPress={() => open('settings')}
          >
            <Settings size={22} color={c.text} />
          </Pressable>
        </View>
        <View style={styles.identity}>
          <LinearGradient
            colors={[c.pink, c.blue]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatar}
          >
            <Label style={[s.ink, styles.initials]}>{initials}</Label>
          </LinearGradient>
          <View style={{ flex: 1, gap: 4 }}>
            <Label style={styles.name}>{profile.name}</Label>
            <Label style={styles.small} numberOfLines={1} adjustsFontSizeToFit>{guest && !user.local ? 'Mod demo local' : user.email}</Label>
            {!!preference && (
              <Label style={styles.small} numberOfLines={2}>
                {preference}
              </Label>
            )}
            <Pressable accessibilityRole="button" onPress={() => open('edit')} style={styles.edit}>
              <Pencil size={14} color={c.blue} />
              <Label style={styles.link}>Editează profilul</Label>
            </Pressable>
          </View>
        </View>

        {!profile.ready && (
          <View style={[styles.group, styles.welcome]}>
            <Label style={s.heading}>Ce ai chef să faci la Nibiru?</Label>
            <Label style={s.muted}>
              Alege muzica și activitățile care îți plac pentru sugestii personale.
            </Label>
            <View style={s.row}>
              <Button primary disabled={busy} onPress={() => open('intro')}>
                Alege preferințe
              </Button>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                style={styles.edit}
                onPress={() => save(confirm(profile))}
              >
                <Label>Mai târziu</Label>
              </Pressable>
            </View>
          </View>
        )}
        <VisitAdvice advice={advice} />
        {!!stats.total && <StageHighlight stats={stats} onPress={() => open('seen')} />}
        <View style={styles.group}>
          <Row
            icon={Bookmark}
            title="Salvate"
            detail={profile.saved.length ? String(profile.saved.length) : ''}
            onPress={() => open('saved')}
          />
          <Row icon={CalendarDays} title="Program" onPress={() => open('program')} />
          <Row
            icon={Compass}
            title="Activități"
            detail={planned.length ? planned.length + ' în plan' : ''}
            onPress={() => open('activities')}
          />
        </View>
        <View style={styles.group}>
          <Row
            icon={Camera}
            title="Momentele tale"
            detail={uploads.length ? uploads.length + (uploads.length === 1 ? ' poză' : ' poze') : 'Încarcă poze'}
            onPress={() => router.push('/moments')}
          />
          {!!uploads.length && (
            <Row icon={Sparkles} title="Seara ta, Wrapped" detail="Nou" onPress={() => router.push('/moments')} />
          )}
          {organizer && (
            <Row
              icon={Images}
              title="Poze de la public"
              detail="Organizatori"
              onPress={() => router.push('/moments?view=organizer')}
            />
          )}
        </View>
        {!!picks.length && (
          <View>
            <View style={styles.between}>
              <Label style={s.heading}>Pentru tine</Label>
              {picks.length > 1 && (
                <Pressable
                  accessibilityRole="button"
                  style={styles.edit}
                  onPress={() => open('picks')}
                >
                  <Label style={styles.link}>Vezi toate</Label>
                </Pressable>
              )}
            </View>
            <Concert item={picks[0]} close={close} />
          </View>
        )}
        {!picks.length && profile.ready && !!activity && (
          <Pressable
            accessibilityRole="button"
            onPress={() => open('activities')}
            style={styles.concert}
          >
            <Image style={styles.poster} source={areaById(activity.areaId).cover} />
            <View style={{ flex: 1, gap: 5 }}>
              <Label style={styles.rowTitle}>{activity.name}</Label>
              <Label style={styles.small}>{activity.reason}</Label>
              <Label style={styles.link}>Vezi activități ›</Label>
            </View>
          </Pressable>
        )}
        <View style={styles.group}>
          {!stats.total && (
            <Row icon={Music2} title="Seturi văzute" detail="Adaugă" onPress={() => open('seen')} />
          )}
          <Row
            icon={Ticket}
            title="Festivalurile mele"
            detail={profile.attended.length ? String(profile.attended.length) : 'Adaugă'}
            onPress={() => open('history')}
          />
        </View>
        <Pressable accessibilityRole="button" style={[styles.edit, { minHeight: 44 }]} onPress={logout}>
          <Label style={{ color: '#ff949c' }}>Deconectează-te</Label>
        </Pressable>
      </ScrollView>

      <Modal
        visible={!!mode}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={close}
      >
        <View style={styles.screen}>
          <View
            style={[
              styles.content,
              styles.between,
              { paddingTop: insets.top + 6, paddingBottom: 8 },
            ]}
          >
            <Label accessibilityRole="header" style={s.heading}>
              {titles[mode]}
            </Label>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Închide"
              onPress={close}
              style={[styles.icon, styles.pressed]}
            >
              <X color={c.text} size={19} />
            </Pressable>
          </View>
          <ScrollView
            key={mode}
            automaticallyAdjustKeyboardInsets
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
          >
            {['edit', 'intro', 'seen', 'history'].includes(mode) && (
              <Editor mode={mode} profile={profile} save={save} cancel={close} busy={busy} />
            )}
            {mode === 'activities' && <ActivityList />}
            {mode === 'saved' && !!planned.length && <ActivityList savedOnly />}
            {mode === 'saved' && !profile.saved.length && (
              <>
                <Label style={s.muted}>
                  Aici găsești concertele, festivalurile și activitățile pe care le salvezi.
                </Label>
                <View style={s.row}>
                  <Button primary onPress={() => open('program')}>
                    Explorează programul
                  </Button>
                </View>
              </>
            )}
            {mode === 'program' && (
              <Label style={s.muted}>Orele concertelor sunt afișate în ora României.</Label>
            )}
            {['saved', 'picks', 'program'].includes(mode) &&
              list.map((item) => <Concert key={item.id} item={item} close={close} />)}
            {mode === 'settings' && (
              <>
                <Label>{guest && !user.local ? 'Mod demo local' : user.email}</Label>
                <Label style={s.muted}>
                  {guest
                    ? 'Preferințele și salvările rămân doar pe acest dispozitiv.'
                    : 'Preferințele și salvările sunt sincronizate cu contul tău.'}
                </Label>
                <Pressable accessibilityRole="button" style={styles.edit} onPress={logout}>
                  <Label style={{ color: '#ff949c' }}>Deconectează-te</Label>
                </Pressable>
              </>
            )}
          </ScrollView>
        </View>
      </Modal>
      {!!message && (
        <View pointerEvents="none" style={[styles.toast, { bottom: insets.bottom + 96 }]}>
          <Label accessibilityLiveRegion="polite">{message}</Label>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.bg },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20, gap: 16 },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 44,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatar: {
    height: 74,
    width: 74,
    borderRadius: 37,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontSize: 26, fontFamily: fonts.extrabold },
  name: { fontFamily: fonts.extrabold, fontSize: 25 },
  edit: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: 7,
  },
  link: { fontFamily: fonts.bold, color: c.blue, fontSize: 14 },
  small: { fontSize: 14, color: c.textMuted },
  icon: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  group: { backgroundColor: c.surface, borderRadius: 20, overflow: 'hidden' },
  welcome: { padding: 16, gap: 10 },
  highlight: { padding: 17, gap: 5 },
  eyebrow: { color: c.pink, fontFamily: fonts.extrabold, fontSize: 14 },
  hero: { fontFamily: fonts.extrabold, fontSize: 24 },
  menuRow: {
    paddingHorizontal: 16,
    minHeight: 56,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    paddingVertical: 8,
  },
  rowTitle: { flexShrink: 1, fontSize: 16, fontFamily: fonts.bold },
  pressed: { backgroundColor: c.surfaceRaised },
  concert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: c.surface,
    borderRadius: 18,
    padding: 12,
  },
  concertBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  poster: { width: 64, height: 88, borderRadius: 10 },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: c.surfaceRaised,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
});
