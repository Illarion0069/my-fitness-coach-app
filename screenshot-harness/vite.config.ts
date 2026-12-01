// Local-only screenshot stand. Not part of the website build: run with
//   bunx vite --config screenshot-harness/vite.config.ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

const root = path.resolve(__dirname, '..');
const h = (f: string) => path.resolve(__dirname, f);

// Removes the site's web-font import for the stand only; the stand serves the same fonts from ./fonts.
const stripRemoteFonts = {
  name: 'harness-strip-remote-fonts',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (id.split('?')[0].endsWith('/src/index.css')) return code.replace(/@import\s+url\(['"]?https?:[^)]*\)\s*;?/g, '');
  },
};

export default defineConfig({
  root: __dirname,
  publicDir: path.resolve(root, 'public'),
  server: { host: '127.0.0.1', port: 8090, strictPort: true, hmr: false },
  plugins: [stripRemoteFonts, react()],
  optimizeDeps: { entries: ['index.html'], include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-dev-runtime', 'react/jsx-runtime'] },
  resolve: {
    alias: [
      { find: /^@\/integrations\/supabase\/client$/, replacement: h('fakeSupabase.ts') },
      { find: /^@\/contexts\/AuthContext$/, replacement: h('fakeAuth.tsx') },
      { find: /^@\/lib\/(gtag|analytics|errorReporter)$/, replacement: h('noop.ts') },
      { find: '@', replacement: path.resolve(root, 'src') },
    ],
    dedupe: ['react', 'react-dom'],
  },
});
