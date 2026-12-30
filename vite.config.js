import { defineConfig } from 'vite';

export default defineConfig({
  server: { host: '127.0.0.1', port: 5173, strictPort: false, watch: { ignored: ['**/public/covers/**'] } },
  // index.html is the front page, app.html the editor
  build: { target: 'es2022', rollupOptions: { input: ['index.html', 'app.html'] } },
  assetsInclude: ['**/*.wasm'],
});
