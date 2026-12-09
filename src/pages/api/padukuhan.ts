import type { APIRoute } from 'astro';
import { firestoreDocumentData } from '../../lib/firebase/firestoreRest';
import { CONTENT_SECTIONS, PADUKUHAN } from '../../lib/padukuhan';

const root = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(import.meta.env.PUBLIC_FIREBASE_PROJECT_ID)}/databases/(default)/documents`;
async function list(collection: string) {
  const response = collection === 'padukuhan_public'
    ? await fetch(`${root}:runQuery`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ structuredQuery: { from: [{ collectionId: collection }], where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'published' } } } } }) })
    : await fetch(`${root}/${collection}`);
  if (!response.ok) throw new Error('Firestore belum dapat dibaca.');
  const result = await response.json() as any;
  const documents = Array.isArray(result) ? result.map((item: any) => item.document).filter(Boolean) : (result.documents || []);
  return documents.map(firestoreDocumentData);
}
const validId = (id: string) => PADUKUHAN.some((item) => item.id === id);

export const GET: APIRoute = async ({ request }) => {
  try {
    const id = new URL(request.url).searchParams.get('id');
    if (id && !validId(id)) return Response.json({ error: 'Padukuhan tidak ditemukan.' }, { status: 404 });
    const [registry, published] = await Promise.all([list('padukuhan'), list('padukuhan_public')]);
    const records = new Map<string, any>(registry.map((item: any) => [item.id, item] as [string, any]));
    const publicRecords = new Map<string, any>(published.map((item: any) => [item.id, item] as [string, any]));
    const padukuhan = (id ? PADUKUHAN.filter((item) => item.id === id) : PADUKUHAN).map((item) => {
      const base = records.get(item.id) as any;
      const data = publicRecords.get(item.id) as any;
      const content = data?.content || {};
      return { id: item.id, name: base?.name || item.name, sortOrder: base?.sortOrder || item.sortOrder,
        status: data?.status === 'published' && CONTENT_SECTIONS.some((section) => hasContent(content[section])) ? 'published' : 'unavailable',
        verifiedAt: data?.verifiedAt || '', content: data?.status === 'published' ? content : {} };
    });
    // Status publikasi berubah langsung dari panel admin. Hindari cache edge
    // yang bisa tetap menampilkan status "belum tersedia" setelah diterbitkan.
    return Response.json({ padukuhan }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Data belum dapat dimuat.', padukuhan: PADUKUHAN.map((item) => ({ ...item, status: 'unavailable', content: {} })) }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
};

function hasContent(value: any): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(hasContent);
  return Object.entries(value).some(([key, item]) => key !== 'fotoPublicId' && item !== '' && item !== null && item !== undefined && (typeof item !== 'object' || hasContent(item)));
}
