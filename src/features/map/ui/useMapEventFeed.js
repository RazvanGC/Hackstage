// Observă starea hărții și emite evenimentele pentru notificări (integration/mapEvents.js).
// Returnează lista evenimentelor (pentru panoul de straturi) și ultimul eveniment
// important (previzualizat ca "toast" — livrarea reală e a modulului de notificări).
import { useEffect, useRef, useState } from 'react';
import { MAP_EVENT_TYPES as T, mapEvents } from '../integration/mapEvents';
import { poiById } from '../data/pois';
import { zoneById } from '../data/zones';
import { dist, walkMinutes } from '../logic/geo';
import { BUS_STOPS } from '../data/transport';
import { nextBuses } from '../sim/transport';
import { formatClock } from '../sim/scenario';
import { isEnabled } from '../integration/notificationPrefs';

const TOAST_TYPES = new Set([T.partySpontaneous, T.artistDeparture, T.meetDestinationChanged, T.busApproaching, T.friendNearby, T.trainDeparture]);

export function useMapEventFeed({ snapshot, plan, session, prefs }) {
  const [events, setEvents] = useState(() => mapEvents.history());
  const [toast, setToast] = useState(null);
  const lastVersion = useRef(null);
  const lastLog = useRef(null);
  const lastSessionId = useRef(null);
  const nearFriends = useRef(new Set()); // prietenii deja în rază (notificăm doar la intrare)
  const prefsRef = useRef(prefs);
  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);
  // Emite doar tipurile pe care utilizatorul le-a activat (preferințe de notificare).
  const emit = (type, ev) => (isEnabled(prefsRef.current, type) ? mapEvents.emit(type, ev) : null);

  useEffect(
    () =>
      mapEvents.on((e) => {
        setEvents(mapEvents.history());
        if (TOAST_TYPES.has(e.type)) setToast(e);
      }),
    []
  );

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(id);
  }, [toast]);

  // Evenimente din simularea generală (o dată pe minut simulat)
  useEffect(() => {
    const { t, me } = snapshot;
    snapshot.activities
      .filter((a) => a.status === 'live')
      .forEach((a) => {
        const poi = a.poiId ? poiById[a.poiId] : null;
        emit(T.partySpontaneous, {
          key: a.id,
          t,
          title: 'Petrecere spontană detectată',
          body: `${a.type}${poi ? ` · ${poi.name}` : ''} · ${a.genre} (probabil) · ${Math.ceil(walkMinutes(dist(me, a)))} min de mers`,
          link: { activity: a.id },
          payload: { activityId: a.id },
        });
      });
    snapshot.trending.slice(0, 2).forEach((id) =>
      emit(T.zoneTrending, {
        key: `${id}-${Math.floor(t / 60)}`,
        t,
        title: 'Zonă în creștere',
        body: `${zoneById[id].name}: popularitatea crește`,
        link: { zone: id },
      })
    );
    Object.entries(snapshot.zones).forEach(([id, z]) => {
      if ((z.occ ?? 0) >= 0.88 && z.trend === 'up')
        emit(T.crowdRising, { key: `${id}-${Math.floor(t / 90)}`, t, title: 'Aglomerație în creștere', body: `${zoneById[id].name} devine foarte aglomerată`, link: { zone: id } });
    });
    const nowNear = new Set(snapshot.friends.filter((f) => f.sharing && f.x != null && dist(f, me) < 70).map((f) => f.id));
    snapshot.friends
      .filter((f) => nowNear.has(f.id) && !nearFriends.current.has(f.id))
      .forEach((f) =>
        emit(T.friendNearby, {
          key: `${f.id}-${t}`,
          t,
          title: 'Prieten în apropiere',
          body: `${f.name.split(' ')[0]} e la mai puțin de 40 m de tine`,
          link: { friend: f.id },
        })
      );
    nearFriends.current = nowNear;
    // autobuzul care se apropie de stația cea mai apropiată de tine
    const stop = [...BUS_STOPS].sort((a, b) => dist(a, me) - dist(b, me))[0];
    const bus = nextBuses(stop.id, t, 1)[0];
    if (bus && bus.eta <= 3)
      emit(T.busApproaching, {
        key: bus.id,
        t,
        title: `${bus.line.id} se apropie`,
        body: `${bus.line.name} ajunge în ${Math.max(1, Math.round(bus.eta))} min la ${stop.name} · ocupare ${bus.occupancyLabel.toLowerCase()}`,
        link: { poi: stop.poiId },
      });
    if (plan?.pick && plan.minutesUntilLeave <= 5 && plan.minutesUntilLeave >= -10)
      emit(T.artistDeparture, {
        key: plan.slot.artist,
        t,
        title: `E timpul să pleci spre ${plan.slot.artist}`,
        body: `${plan.walk} min până la „${plan.pick.zone.label.toLowerCase()}” · începe la ${formatClock(plan.slot.start)}`,
        link: { stageZone: plan.pick.zone.id },
      });
  }, [snapshot, plan]);

  // Evenimente din sesiunea Smart Meet / navigare
  useEffect(() => {
    if (!session) {
      lastVersion.current = null;
      lastLog.current = null;
      return;
    }
    if (session.id !== lastSessionId.current) {
      // sesiune nouă (ex. a înlocuit-o pe cea veche): pornim curat
      lastSessionId.current = session.id;
      lastVersion.current = null;
      lastLog.current = null;
    }
    if (session.kind === 'meet' && lastVersion.current == null) {
      const names = session.participants.filter((p) => !p.isMe).map((p) => p.name.split(' ')[0]).join(', ');
      emit(T.meetInvite, { key: session.id, t: snapshot.t, title: 'Invitație Smart Meet', body: `Trimisă către ${names}`, link: { meet: session.id } });
    }
    const v = session.dest?.version;
    if (v && lastVersion.current && v !== lastVersion.current && session.kind === 'meet') {
      emit(T.meetDestinationChanged, {
        key: `${session.id}-v${v}`,
        t: snapshot.t,
        title: 'Punct de întâlnire actualizat',
        body: `${session.dest.label} (v${v}) — aceeași versiune pentru toți participanții`,
        link: { meet: session.id },
      });
    }
    if (v) lastVersion.current = v;
    const top = session.log[0];
    if (top && top !== lastLog.current && /recalculat|abătut/i.test(top.text)) {
      emit(T.routeRecalculated, { key: `${session.id}-${top.sec}`, t: snapshot.t, title: 'Traseu recalculat', body: top.text, link: { meet: session.id } });
    }
    lastLog.current = top;
  }, [session, snapshot.t]);

  return { events, toast, dismissToast: () => setToast(null) };
}
