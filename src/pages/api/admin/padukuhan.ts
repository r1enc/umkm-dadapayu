import type { APIRoute } from 'astro';
import { firestoreCreate, firestoreData, firestoreDelete, firestoreErrorResponse, firestoreGet, firestoreList, firestoreUpdate } from '../../../lib/firebase/firestoreRest';
import { verifyAdminSession } from '../../../lib/firebase/verifyAdmin';
import { cleanSection, CONTENT_SECTIONS, PADUKUHAN } from '../../../lib/padukuhan';
import { isNetlifyPreview } from '../../../lib/netlifyPreview';

async function authorize(request: Request, locals: App.Locals) {
  const admin = await verifyAdminSession(request, locals.runtime?.env as Record<string, string> | undefined);
  if (admin.verified) return { ok: true as const, admin };
  return { ok: false as const, response: Response.json({ error: admin.error }, { status: admin.status, headers: { 'Cache-Control': 'no-store' } }) };
}
const knownId = (id: unknown): id is string => typeof id === 'string' && PADUKUHAN.some((item) => item.id === id);

export const GET: APIRoute = async ({ request, locals }) => {
  const auth = await authorize(request, locals); if (!auth.ok) return auth.response;
  try {
    const [registry, drafts, published] = await Promise.all([firestoreList(request, auth.admin, 'padukuhan'), firestoreList(request, auth.admin, 'padukuhan_data'), firestoreList(request, auth.admin, 'padukuhan_public')]);
    const identities = new Map<string, any>(registry.map((item) => [item.id, item] as [string, any]));
    const data = new Map<string, any>(drafts.map((item) => [item.id, item] as [string, any]));
    const live = new Map<string, any>(published.map((item) => [item.id, item] as [string, any]));
    return Response.json({ padukuhan: PADUKUHAN.map((item) => ({ ...item, ...(identities.get(item.id) || {}), content: (data.get(item.id) as any)?.content || {}, workflow: (data.get(item.id) as any)?.workflow || { status: 'belum-diisi', verified: false }, updatedAt: (data.get(item.id) as any)?.updatedAt || '', hasPublished: live.has(item.id), publishedAt: live.get(item.id)?.updatedAt || '' })) }, { headers: { 'Cache-Control': 'no-store, private' } });
  } catch (error) { return firestoreErrorResponse(error); }
};

export const POST: APIRoute = async ({ request, locals }) => {
  const auth = await authorize(request, locals); if (!auth.ok) return auth.response;
  try {
    let created = 0;
    for (const item of PADUKUHAN) {
      try { await firestoreGet(request, auth.admin, 'padukuhan', item.id); }
      catch (error: any) {
        if (error?.status !== 404) throw error;
        await firestoreCreate(request, auth.admin, 'padukuhan', { ...item, availability: 'unavailable' }, item.id); created++;
      }
    }
    return Response.json({ success: true, created, total: PADUKUHAN.length });
  } catch (error) { return firestoreErrorResponse(error); }
};

export const PUT: APIRoute = async ({ request, locals }) => {
  const auth = await authorize(request, locals); if (!auth.ok) return auth.response;
  try {
    const body = await request.json() as any;
    if (!knownId(body.id)) return Response.json({ error: 'Padukuhan tidak dikenal.' }, { status: 400 });
    const id = body.id as string;
    let existing: any = {};
    try { existing = firestoreData(await firestoreGet(request, auth.admin, 'padukuhan_data', id)); } catch (error: any) { if (error?.status !== 404) throw error; }
    let content = existing.content && typeof existing.content === 'object' ? existing.content : {};
    let workflow = existing.workflow && typeof existing.workflow === 'object' ? existing.workflow : { status: 'draft', verified: false };
    const now = new Date().toISOString();

    if (body.action === 'save') {
      if (!CONTENT_SECTIONS.includes(body.section)) return Response.json({ error: 'Bagian data tidak dikenal.' }, { status: 400 });
      const cleaned = cleanSection(body.section, body.data);
      content = { ...content, [body.section]: cleaned };
      workflow = { ...workflow, status: 'draft', verified: false, source: String(body.source || '').slice(0, 500), period: String(body.period || '').slice(0, 80), updatedBy: auth.admin.email, updatedAt: now };
    } else if (body.action === 'remove') {
      if (!CONTENT_SECTIONS.includes(body.section)) return Response.json({ error: 'Bagian data tidak dikenal.' }, { status: 400 });
      content = { ...content, [body.section]: null };
      workflow = { ...workflow, status: 'draft', verified: false, updatedBy: auth.admin.email, updatedAt: now };
    } else if (body.action === 'submit') {
      if (!CONTENT_SECTIONS.some((section) => hasContent(content[section]))) return Response.json({ error: 'Simpan setidaknya satu bagian sebelum meminta verifikasi.' }, { status: 400 });
      if (!String(workflow.source || '').trim() || !String(workflow.period || '').trim()) return Response.json({ error: 'Isi sumber data dan tahun/periode sebelum verifikasi.' }, { status: 400 });
      workflow = { ...workflow, status: 'review', verified: false, updatedBy: auth.admin.email, updatedAt: now };
    } else if (body.action === 'verify') {
      if (workflow.status !== 'review') return Response.json({ error: 'Kirim draft untuk verifikasi terlebih dahulu.' }, { status: 400 });
      if (!String(workflow.source || '').trim()) return Response.json({ error: 'Isi sumber data sebelum verifikasi.' }, { status: 400 });
      if (!String(workflow.period || '').trim()) return Response.json({ error: 'Isi tahun/periode data sebelum verifikasi.' }, { status: 400 });
      workflow = { ...workflow, status: 'verified', verified: true, verifiedBy: auth.admin.email, verifiedAt: now, updatedBy: auth.admin.email, updatedAt: now };
    } else if (body.action === 'publish') {
      if (workflow.status !== 'verified' || !workflow.verified) return Response.json({ error: 'Tandai data terverifikasi sebelum publikasi.' }, { status: 400 });
      const safe = Object.fromEntries(Object.entries(content).filter(([key, value]) => CONTENT_SECTIONS.includes(key as any) && hasContent(value)));
      if (!Object.keys(safe).length) return Response.json({ error: 'Isi setidaknya satu bagian sebelum publikasi.' }, { status: 400 });
      let previous: any = {};
      try { previous = firestoreData(await firestoreGet(request, auth.admin, 'padukuhan_public', id)); } catch (error: any) { if (error?.status !== 404) throw error; }
      await upsert(request, auth.admin, 'padukuhan_public', id, { id, name: PADUKUHAN.find((item) => item.id === id)!.name, content: safe, status: 'published', source: workflow.source, period: workflow.period, updatedAt: now, verifiedAt: workflow.verifiedAt });
      const retained = collectAssetIds(safe);
      const old = collectAssetIds(previous.content || {});
      const orphanedAssets: string[] = [];
      const env = locals.runtime?.env as Record<string, string> | undefined;
      for (const publicId of old) if (!retained.has(publicId)) {
        try { await deletePadukuhanAsset(publicId, id, env); } catch { orphanedAssets.push(publicId); }
      }
      workflow = { ...workflow, status: 'published', publishedAt: now, updatedAt: now };
      await upsert(request, auth.admin, 'padukuhan_data', id, { id, content, workflow, updatedAt: now });
      return Response.json({ success: true, workflow, orphanedAssets });
    } else if (body.action === 'deletePhoto') {
      const publicId = body.publicId;
      if (typeof publicId !== 'string' || !publicId.startsWith(`padukuhan/${id}/`)) return Response.json({ error: 'Foto tidak valid.' }, { status: 400 });
      let live: any = {};
      try { live = firestoreData(await firestoreGet(request, auth.admin, 'padukuhan_public', id)); } catch (error: any) { if (error?.status !== 404) throw error; }
      if (collectAssetIds(live.content || {}).has(publicId)) return Response.json({ error: 'Foto masih dipakai oleh halaman publik. Terbitkan perubahan terlebih dahulu.' }, { status: 409 });
      content = removePhotoReference(content, publicId);
      workflow = { ...workflow, status: 'draft', verified: false, updatedBy: auth.admin.email, updatedAt: now };
      await upsert(request, auth.admin, 'padukuhan_data', id, { id, content, workflow, updatedAt: now });
      try { await deletePadukuhanAsset(publicId, id, locals.runtime?.env as Record<string, string> | undefined); return Response.json({ success: true }); }
      catch { return Response.json({ success: true, orphaned: true }, { status: 207 }); }
    } else if (body.action === 'unpublish') {
      await firestoreDelete(request, auth.admin, 'padukuhan_public', id).catch((error: any) => { if (error?.status !== 404) throw error; });
      workflow = { ...workflow, status: workflow.verified ? 'verified' : 'draft', publishedAt: null, updatedAt: now };
    } else return Response.json({ error: 'Aksi tidak dikenal.' }, { status: 400 });

    await upsert(request, auth.admin, 'padukuhan_data', id, { id, content, workflow, updatedAt: now });
    return Response.json({ success: true, workflow });
  } catch (error) { return error instanceof Error && !(error as any).status ? Response.json({ error: error.message }, { status: 400 }) : firestoreErrorResponse(error); }
};

async function upsert(request: Request, admin: any, collection: string, id: string, data: Record<string, unknown>) {
  try { await firestoreGet(request, admin, collection, id); await firestoreUpdate(request, admin, collection, id, data); }
  catch (error: any) { if (error?.status !== 404) throw error; await firestoreCreate(request, admin, collection, data, id); }
}
function hasContent(value: any): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some((item) => hasContent(item));
  return Object.entries(value).some(([key, item]) => key !== 'fotoPublicId' && (item !== '' && item !== null && item !== undefined && (typeof item !== 'object' || hasContent(item))));
}
function collectAssetIds(value: any, found = new Set<string>()): Set<string> {
  if (!value || typeof value !== 'object') return found;
  if (Array.isArray(value)) { for (const item of value) collectAssetIds(item, found); return found; }
  for (const [key, item] of Object.entries(value)) {
    if (key === 'fotoPublicId' && typeof item === 'string' && item) found.add(item);
    else collectAssetIds(item, found);
  }
  return found;
}
function removePhotoReference(value: any, publicId: string): any {
  if (Array.isArray(value)) return value.map((item) => removePhotoReference(item, publicId));
  if (!value || typeof value !== 'object') return value;
  const result = { ...value };
  if (result.fotoPublicId === publicId) { result.fotoPublicId = ''; result.foto = ''; }
  for (const [key, item] of Object.entries(result)) if (key !== 'fotoPublicId' && key !== 'foto') result[key] = removePhotoReference(item, publicId);
  return result;
}
async function deletePadukuhanAsset(publicId: string, id: string, env?: Record<string, string>) {
  if (import.meta.env.DEV || isNetlifyPreview) throw new Error('Penghapusan foto dinonaktifkan pada lingkungan lokal/preview.');
  if (!publicId.startsWith(`padukuhan/${id}/`) || !/^padukuhan\/[a-z0-9-]+\/[a-zA-Z0-9_-]{1,160}$/.test(publicId)) throw new Error('ID foto tidak berada pada folder padukuhan yang sesuai.');
  const apiSecret = env?.CLOUDINARY_API_SECRET; const apiKey = env?.CLOUDINARY_API_KEY;
  const cloudName = env?.PUBLIC_CLOUDINARY_CLOUD_NAME || import.meta.env.PUBLIC_CLOUDINARY_CLOUD_NAME || 'desa-dadapayu';
  if (!apiSecret || !apiKey) throw new Error('Kredensial Cloudinary belum tersedia.');
  const timestamp = Math.floor(Date.now() / 1000);
  const bytes = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`));
  const signature = Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const form = new FormData(); form.set('public_id', publicId); form.set('api_key', apiKey); form.set('timestamp', String(timestamp)); form.set('signature', signature);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`, { method: 'POST', body: form });
  const result = await response.json() as { result?: string };
  if (!response.ok || !['ok', 'not found'].includes(result.result || '')) throw new Error('Cloudinary belum menghapus foto lama.');
}
