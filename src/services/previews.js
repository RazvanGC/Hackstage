// Short video previews: upload to Supabase Storage, list the active ones
// (last 30 min), live updates through Supabase Realtime.
// Without Supabase configured, previews stay on the device (demo mode) and
// the list shows the mock lives.
import { useEffect, useSyncExternalStore } from 'react';
import { File, UploadType } from 'expo-file-system';
import { supabase, ensureSession, publicUrl, SUPABASE_URL, SUPABASE_KEY } from '../lib/supabase';
import { LIVES, ME } from '../data/mock';

export const PREVIEW_BUCKET = 'previews';
export const MAX_PREVIEW_SECONDS = 15;
export const MIN_PREVIEW_SECONDS = 2;
export const PREVIEW_TTL_MIN = 30;
export const MAX_CAPTION = 150;

// ---- mapping -----------------------------------------------------------------
// Shape used by the UI:
// { id, areaId, user, videoUrl, thumb, caption, durationS, createdAt, expiresAt, viewers? }
const fromRow = (r) => ({
  id: r.id,
  areaId: r.area_id,
  user: r.author_handle ?? 'anonim',
  videoUrl: publicUrl(PREVIEW_BUCKET, r.video_path),
  thumb: publicUrl(PREVIEW_BUCKET, r.thumb_path),
  caption: r.caption ?? '',
  durationS: r.duration_s,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
});

const fromMock = (l) => ({
  id: l.id,
  areaId: l.areaId,
  user: l.user,
  videoUrl: null,
  thumb: l.thumb,
  caption: '',
  durationS: null,
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + PREVIEW_TTL_MIN * 60_000).toISOString(),
  viewers: l.viewers,
});

export function timeAgo(iso) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return 'acum';
  if (min < 60) return `acum ${min} min`;
  return `acum ${Math.floor(min / 60)} h`;
}

const isActive = (p) => new Date(p.expiresAt).getTime() > Date.now();

// ---- store -------------------------------------------------------------------
let state = { items: supabase ? [] : LIVES.map(fromMock), loading: !!supabase, error: null };
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const setState = (patch) => {
  state = { ...state, ...patch };
  emit();
};
const upsert = (p) => {
  const items = [p, ...state.items.filter((x) => x.id !== p.id)].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  setState({ items });
};

export async function refreshPreviews() {
  if (!supabase) return;
  const { data, error } = await supabase
    .from('previews')
    .select('*')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) setState({ loading: false, error: error.message });
  else setState({ loading: false, error: null, items: data.map(fromRow) });
}

let channel = null;
let pruneTimer = null;
function connect() {
  if (supabase && !channel) {
    refreshPreviews();
    channel = supabase
      .channel('previews-feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'previews' }, ({ new: row }) =>
        upsert(fromRow(row))
      )
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'previews' }, ({ old }) =>
        setState({ items: state.items.filter((x) => x.id !== old.id) })
      )
      .subscribe();
  }
  // Drop expired previews from the list without waiting for a reload.
  if (!pruneTimer) {
    pruneTimer = setInterval(() => {
      const items = state.items.filter(isActive);
      if (items.length !== state.items.length) setState({ items });
    }, 30_000);
  }
}
function disconnect() {
  if (channel) supabase.removeChannel(channel);
  channel = null;
  clearInterval(pruneTimer);
  pruneTimer = null;
}

const subscribe = (l) => {
  listeners.add(l);
  if (listeners.size === 1) connect();
  return () => {
    listeners.delete(l);
    if (listeners.size === 0) disconnect();
  };
};
const getState = () => state;

// Active previews, newest first: { items, loading, error }.
export function usePreviews() {
  const s = useSyncExternalStore(subscribe, getState, getState);
  useEffect(() => {
    if (supabase) refreshPreviews();
  }, []);
  return s;
}

// ---- upload ------------------------------------------------------------------
async function uploadFile(path, uri, mimeType, session, onProgress) {
  const file = new File(uri);
  if (!file.exists) throw new Error('Fișierul video nu mai există pe telefon.');
  const res = await file.upload(`${SUPABASE_URL}/storage/v1/object/${PREVIEW_BUCKET}/${path}`, {
    httpMethod: 'POST',
    uploadType: UploadType.BINARY_CONTENT,
    mimeType,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      apikey: SUPABASE_KEY,
      'Content-Type': mimeType,
      'cache-control': '3600',
      'x-upsert': 'false',
    },
    onProgress: ({ bytesSent, totalBytes }) => totalBytes && onProgress?.(bytesSent / totalBytes),
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`Upload eșuat (${res.status}). ${res.body?.slice(0, 160) ?? ''}`);
  }
}

// Uploads the clip + thumbnail and creates the preview row.
// onProgress(0–1). Returns the preview in UI shape.
export async function uploadPreview({ videoUri, thumbUri, durationS, areaId, areaSource, caption, coords, onProgress, localOnly = false }) {
  const text = (caption ?? '').trim().slice(0, MAX_CAPTION);

  if (!supabase || localOnly) {
    // Demo mode: keep it local so the flow can be shown without a backend.
    const p = {
      id: `local-${Date.now()}`,
      areaId,
      user: ME.handle.replace('@', ''),
      videoUrl: videoUri,
      thumb: thumbUri,
      caption: text,
      durationS,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + PREVIEW_TTL_MIN * 60_000).toISOString(),
    };
    upsert(p);
    onProgress?.(1);
    return p;
  }

  const session = await ensureSession();
  if (!session) throw new Error('Nu te-am putut autentifica. Verifică internetul.');

  const ext = videoUri.toLowerCase().endsWith('.mov') ? 'mov' : 'mp4';
  const mime = ext === 'mov' ? 'video/quicktime' : 'video/mp4';
  const base = `${session.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const videoPath = `${base}.${ext}`;
  const thumbPath = thumbUri ? `${base}.jpg` : null;

  await uploadFile(videoPath, videoUri, mime, session, (p) => onProgress?.(p * 0.9));
  let thumbOk = false;
  if (thumbPath) {
    try {
      await uploadFile(thumbPath, thumbUri, 'image/jpeg', session);
      thumbOk = true;
    } catch (e) {
      console.warn('[previews] thumbnail upload failed:', e.message);
    }
  }
  onProgress?.(0.95);

  const { data, error } = await supabase
    .from('previews')
    .insert({
      area_id: areaId,
      area_source: areaSource,
      video_path: videoPath,
      thumb_path: thumbOk ? thumbPath : null,
      caption: text || null,
      duration_s: durationS,
      lat: coords?.latitude ?? null,
      lng: coords?.longitude ?? null,
      author_handle: ME.handle.replace('@', ''), // TODO: from profiles once Account has login
    })
    .select()
    .single();

  if (error) {
    supabase.storage.from(PREVIEW_BUCKET).remove([videoPath, thumbPath].filter(Boolean));
    throw new Error(`Nu am putut salva preview-ul: ${error.message}`);
  }

  // Free the phone's cache; the clip now lives in Storage.
  try {
    new File(videoUri).delete();
  } catch {}

  const p = fromRow(data);
  upsert(p);
  onProgress?.(1);
  return p;
}
