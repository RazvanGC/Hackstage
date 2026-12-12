// Upload a local file (camera / picker URI) to a Supabase Storage bucket, with
// progress. Path must start with the user's id (storage policies check it).
import { File, UploadType } from 'expo-file-system';
import { SUPABASE_URL, SUPABASE_KEY, ensureSession } from './supabase';

export function mimeFor(uri) {
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase();
  return (
    { mp4: 'video/mp4', mov: 'video/quicktime', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[
      ext
    ] ?? 'application/octet-stream'
  );
}

export async function uploadFile(bucket, path, uri, { mimeType = mimeFor(uri), onProgress } = {}) {
  const session = await ensureSession();
  if (!session) throw new Error('Trebuie să fii logat ca să încarci fișiere.');
  const file = new File(uri);
  if (!file.exists) throw new Error('Fișierul nu mai există pe telefon.');
  const res = await file.upload(`${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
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
  return path;
}

// "<uid>/<timestamp>-<random>.<ext>"
export const userPath = (uid, ext) => `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
