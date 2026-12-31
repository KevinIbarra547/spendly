import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// Multi-page build: the landing page stays the only public entry; world-dev.html
// is a separate preview entry (card #34) that lazily loads the three.js chunk,
// so the landing bundle never pulls in world code. app.html is the player app shell (card #86).
export default defineConfig({
  plugins: [tailwindcss()],
  // Replit serves the dev preview from a *.replit.dev subdomain; Vite 6 blocks unknown hosts.
  server: { port: 5173, allowedHosts: ['.replit.dev'] },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        worldDev: fileURLToPath(new URL('world-dev.html', import.meta.url)),
        app: fileURLToPath(new URL('app.html', import.meta.url)),
        engineDev: fileURLToPath(new URL('engine-dev.html', import.meta.url)),
        onboarding: fileURLToPath(new URL('onboarding.html', import.meta.url)),
        signup: fileURLToPath(new URL('signup.html', import.meta.url)),
        login: fileURLToPath(new URL('login.html', import.meta.url)),
      },
    },
  },
});
