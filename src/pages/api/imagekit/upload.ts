import type { APIRoute } from 'astro';
import { verifyAdminSession } from '../../../lib/firebase/verifyAdmin';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const POST: APIRoute = async ({ request, locals }) => {
  const env = locals.runtime?.env as Record<string, string | undefined> | undefined;
  const admin = await verifyAdminSession(request, env as Record<string, string> | undefined);
  if (!admin.verified) return Response.json({ error: 'Sesi pengelola tidak valid. Silakan masuk kembali.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });

  const privateKey = env?.IMAGEKIT_PRIVATE_KEY;
  if (!privateKey) return Response.json({ error: 'ImageKit belum dikonfigurasi di Cloudflare Pages. Tambahkan secret IMAGEKIT_PRIVATE_KEY.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_IMAGE_SIZE + 64 * 1024) return Response.json({ error: 'Ukuran foto maksimal 5 MB.' }, { status: 413 });

  try {
    const data = await request.formData();
    const file = data.get('file');
    const folder = data.get('folder');
    if (!(file instanceof File) || !ALLOWED_TYPES.has(file.type) || file.size === 0 || file.size > MAX_IMAGE_SIZE) {
      return Response.json({ error: 'Pilih foto JPG, PNG, atau WebP maksimal 5 MB.' }, { status: 400 });
    }
    const allowedFolder = folder === 'umkm-dadapayu' || (typeof folder === 'string' && /^padukuhan\/[a-z0-9-]{1,80}$/.test(folder));
    if (!allowedFolder) return Response.json({ error: 'Folder unggahan tidak diizinkan.' }, { status: 400 });

    const upload = new FormData();
    upload.set('file', file, file.name);
    upload.set('fileName', file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-120) || 'foto');
    upload.set('folder', folder as string);
    upload.set('useUniqueFileName', 'true');
    const response = await fetch('https://upload.imagekit.io/api/v1/files/upload', {
      method: 'POST',
      headers: { Authorization: `Basic ${btoa(`${privateKey}:`)}` },
      body: upload,
    });
    const result = await response.json().catch(() => ({})) as { fileId?: string; url?: string; name?: string; message?: string };
    if (!response.ok || !result.fileId || !result.url) return Response.json({ error: result.message || 'ImageKit gagal menyimpan foto.' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    return Response.json({ success: true, fileId: result.fileId, url: result.url, name: result.name }, { headers: { 'Cache-Control': 'no-store, private' } });
  } catch {
    return Response.json({ error: 'Foto gagal diunggah. Periksa koneksi lalu coba lagi.' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
};
