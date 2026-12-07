import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// Multi-page build: the landing page stays the only public entry; world-dev.html
// is a separate preview entry (card #34) that lazily loads the three.js chunk,
// so the landing bundle never pulls in world code.
export default defineConfig({
  plugins: [tailwindcss()],
  server: { port: 5173 },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        worldDev: fileURLToPath(new URL('world-dev.html', import.meta.url)),
      },
    },
  },
});
