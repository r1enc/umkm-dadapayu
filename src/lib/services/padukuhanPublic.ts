import { firestoreDocumentData } from '../firebase/firestoreRest';
import { CONTENT_SECTIONS, PADUKUHAN } from '../padukuhan';

const root = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(import.meta.env.PUBLIC_FIREBASE_PROJECT_ID)}/databases/(default)/documents`;

async function list(collection: string) {
  const response = collection === 'padukuhan_public'
    ? await fetch(`${root}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: collection }],
            where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'published' } } },
          },
        }),
      })
    : await fetch(`${root}/${collection}`);
  if (!response.ok) throw new Error('Data padukuhan belum dapat dimuat.');
  const result = await response.json() as any;
  const documents = Array.isArray(result) ? result.map((item: any) => item.document).filter(Boolean) : (result.documents || []);
  return documents.map(firestoreDocumentData);
}

export async function fetchPublishedPadukuhan() {
  const [registry, published] = await Promise.all([list('padukuhan'), list('padukuhan_public')]);
  const identities = new Map<string, any>(registry.map((item: any) => [item.id, item]));
  const publicData = new Map<string, any>(published.map((item: any) => [item.id, item]));
  return PADUKUHAN.flatMap((item) => {
    const data = publicData.get(item.id);
    const content = data?.content || {};
    if (data?.status !== 'published' || !CONTENT_SECTIONS.some((section) => hasContent(content[section]))) return [];
    return [{
      id: item.id,
      name: identities.get(item.id)?.name || data.name || item.name,
      sortOrder: identities.get(item.id)?.sortOrder || item.sortOrder,
      content,
      source: data.source || '',
      period: data.period || '',
      updatedAt: data.updatedAt || '',
      verifiedAt: data.verifiedAt || '',
    }];
  });
}

export async function fetchPublishedPadukuhanById(id: string) {
  return (await fetchPublishedPadukuhan()).find((item) => item.id === id);
}

function hasContent(value: any): boolean {
  if (!value || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some(hasContent);
  return Object.entries(value).some(([key, item]) => key !== 'fotoPublicId' && item !== '' && item !== null && item !== undefined && (typeof item !== 'object' || hasContent(item)));
}
