import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Cache busting for GitHub Pages: every build writes version.json and stamps the
 * version into index.html. The inline script in index.html compares the two and
 * reloads once when a newer build is live, so nobody is stuck on a stale bundle.
 */
function buildVersion() {
  const version = Date.now().toString(36);
  return {
    name: 'bh-build-version',
    transformIndexHtml(html: string) {
      return html.replace('</head>', `    <meta name="bh-version" content="${version}" />\n  </head>`);
    },
    closeBundle() {
      writeFileSync(resolve(__dirname, 'dist/version.json'), JSON.stringify({ version }), 'utf8');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), buildVersion()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
  },
});
