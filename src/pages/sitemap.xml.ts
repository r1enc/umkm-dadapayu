import type { APIRoute } from 'astro';
import { fetchCategories } from '../lib/services/categoryService';
import { fetchPublishedUMKM } from '../lib/services/umkmService';
import { fetchPublishedPadukuhan } from '../lib/services/padukuhanPublic';

const SITE_URL = 'https://umkm-dadapayu.pages.dev';
const xmlEscape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const safeLastmod = (value?: string) => {
  if (!value) return undefined;
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? undefined : new Date(timestamp).toISOString();
};

export const GET: APIRoute = async () => {
  const siteUrl = SITE_URL;
  let categories;
  let umkmList;
  let padukuhanList;
  try {
    [categories, umkmList, padukuhanList] = await Promise.all([fetchCategories(), fetchPublishedUMKM(), fetchPublishedPadukuhan()]);
  } catch (error) {
    console.error('[Sitemap] Firestore catalog request failed:', error);
    return new Response('Sitemap tidak dapat dimuat karena Firestore tidak tersedia.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }

  const staticRoutes = [
    { loc: `${siteUrl}/`, changefreq: 'daily', priority: '1.0' },
    { loc: `${siteUrl}/katalog`, changefreq: 'daily', priority: '0.9' },
    { loc: `${siteUrl}/kategori`, changefreq: 'weekly', priority: '0.8' },
    { loc: `${siteUrl}/tentang`, changefreq: 'monthly', priority: '0.7' },
    { loc: `${siteUrl}/padukuhan`, changefreq: 'weekly', priority: '0.7' },
  ];

  const categoryRoutes = categories.map((cat) => ({
    loc: `${siteUrl}/kategori/${encodeURIComponent(cat.slug)}`,
    changefreq: 'weekly',
    priority: '0.8',
  }));

  const umkmRoutes = umkmList.map((umkm) => ({
    loc: `${siteUrl}/umkm/${encodeURIComponent(umkm.slug)}`,
    changefreq: 'weekly',
    priority: '0.85',
    lastmod: safeLastmod(umkm.updatedAt),
  }));

  const padukuhanRoutes = padukuhanList.map((item) => ({
    loc: `${siteUrl}/padukuhan/${encodeURIComponent(item.id)}`,
    changefreq: 'weekly',
    priority: '0.75',
    lastmod: safeLastmod(item.updatedAt),
  }));

  const allUrls = [...staticRoutes, ...categoryRoutes, ...umkmRoutes, ...padukuhanRoutes];

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls
  .map((u) => {
    return `  <url>
    <loc>${xmlEscape(u.loc)}</loc>
    ${'lastmod' in u && u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`;
  })
  .join('\n')}
</urlset>`;

  return new Response(sitemapXml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
    },
  });
};
