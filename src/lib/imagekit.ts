export interface ImageOptions { width?: number; height?: number; quality?: 'auto' | number; format?: 'auto' | 'webp' | 'avif' | 'jpg' | 'png'; crop?: 'fill' | 'scale' | 'fit' | 'limit' | 'thumb' }

/** Optimizes ImageKit URLs while leaving legacy image URLs untouched. */
export function getOptimizedImageUrl(imageSource?: string, options: ImageOptions = {}): string {
  if (!imageSource?.trim()) return '/images/placeholder-umkm.jpg';
  if (!/^https:\/\/ik\.imagekit\.io\/[A-Za-z0-9_-]+\//.test(imageSource)) return imageSource;
  const { width = 1200, height } = options;
  const transform = `tr:w-${Math.max(1, Math.min(2400, Math.round(width)))},${height ? `h-${Math.max(1, Math.min(2400, Math.round(height)))},` : ''}c-at_max,q-auto,f-auto`;
  const parts = imageSource.split('/');
  const existingTransform = parts.findIndex((part) => part.startsWith('tr:'));
  if (existingTransform >= 0) parts[existingTransform] = transform;
  else parts.splice(4, 0, transform);
  return parts.join('/');
}

export function imageKitFileId(value?: string): string | null {
  return value?.startsWith('imagekit:') ? value.slice('imagekit:'.length) : null;
}

export async function deleteImageKitFile(fileId: string, privateKey?: string): Promise<boolean> {
  if (!privateKey || !/^[A-Za-z0-9_-]{1,160}$/.test(fileId)) return false;
  const response = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE', headers: { Authorization: `Basic ${btoa(`${privateKey}:`)}` },
  });
  return response.ok || response.status === 404;
}
