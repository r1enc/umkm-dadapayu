import { defineMiddleware } from 'astro:middleware';
import { verifyAdminSession } from './lib/firebase/verifyAdmin';
import { withPublicPageCache } from './lib/cache/publicPageCache.mjs';

const SESSION_COOKIE = '__Host-admin_session';
type CloudflareRuntime = {
  env?: Record<string, string>;
  caches?: { default?: { match: (request: Request) => Promise<Response | undefined>; put: (request: Request, response: Response) => Promise<void> } };
  ctx?: { waitUntil: (promise: Promise<unknown>) => void };
};

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  headers.set('Content-Security-Policy', [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://api.cloudinary.com",
    "frame-src 'self' https://*.firebaseapp.com https://*.web.app https://accounts.google.com",
  ].join('; '));
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export const onRequest = defineMiddleware(async (context, next) => {
  if (context.url.pathname === '/admin' || context.url.pathname.startsWith('/admin/')) {
    if (context.url.pathname !== '/admin/login') {
      const runtime = context.locals.runtime as unknown as CloudflareRuntime | undefined;
      const admin = await verifyAdminSession(context.request, runtime?.env || {});
      if (!admin.verified) {
        const response = context.redirect('/admin/login', 302);
        response.headers.set('Cache-Control', 'no-store, private');
        response.headers.append('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
        return withSecurityHeaders(response);
      }

      context.locals.admin = { uid: admin.uid, email: admin.email, role: admin.role };
    }

    const response = await next();
    response.headers.set('Cache-Control', 'no-store, private');
    return withSecurityHeaders(response);
  }

  const runtime = context.locals.runtime as unknown as CloudflareRuntime | undefined;
  return withSecurityHeaders(await withPublicPageCache(context.request, next, runtime?.caches, runtime?.ctx));
});
