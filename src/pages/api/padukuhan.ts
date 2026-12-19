import type { APIRoute } from 'astro';
import { fetchPublishedPadukuhan } from '../../lib/services/padukuhanPublic';
import { PADUKUHAN } from '../../lib/padukuhan';

const validId = (id: string) => PADUKUHAN.some((item) => item.id === id);

export const GET: APIRoute = async ({ request }) => {
  try {
    const id = new URL(request.url).searchParams.get('id');
    if (id && !validId(id)) return Response.json({ error: 'Padukuhan tidak ditemukan.' }, { status: 404 });
    const published = await fetchPublishedPadukuhan();
    const records = new Map(published.map((item) => [item.id, item] as const));
    const padukuhan = (id ? PADUKUHAN.filter((item) => item.id === id) : PADUKUHAN).map((item) => {
      const data = records.get(item.id);
      return data ? { ...data, status: 'published' } : { ...item, status: 'unavailable', content: {} };
    });
    return Response.json({ padukuhan }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Data belum dapat dimuat.', padukuhan: PADUKUHAN.map((item) => ({ ...item, status: 'unavailable', content: {} })) }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
};
