import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import brand from '../../packages/shared/src/brand.json' with { type: 'json' };

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'wivaah-page-metadata',
      transformIndexHtml(html) {
        return html
          .replaceAll('Wivaah | Curated Matrimony', `${brand.name} | ${brand.tagline}`)
          .replaceAll('meaningful connections with Wivaah.', `meaningful connections with ${brand.name}.`);
      },
    },
  ],
  define: { __PUBLIC_BRAND__: JSON.stringify(brand) },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
