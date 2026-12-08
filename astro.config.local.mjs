import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import { loadWranglerPublicEnv } from './scripts/wrangler-public-env.mjs';

const publicBuildEnv = loadWranglerPublicEnv();
Object.assign(process.env, publicBuildEnv);
const publicBuildDefines = Object.fromEntries(
  Object.entries(publicBuildEnv).map(([name, value]) => [`import.meta.env.${name}`, JSON.stringify(value)]),
);

// Local UI preview without starting Miniflare's Cloudflare platform proxy.
export default defineConfig({
  output: 'server',
  adapter: cloudflare({ imageService: 'passthrough', platformProxy: { enabled: false } }),
  vite: {
    define: { __UMKM_NETLIFY_PREVIEW__: 'false', ...publicBuildDefines },
    plugins: [tailwindcss()],
  },
});
