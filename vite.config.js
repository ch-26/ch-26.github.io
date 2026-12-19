import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// Two pages get built: the main 3D site, and the page shown on the monitor screen
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        monitor: fileURLToPath(new URL('./monitor.html', import.meta.url)),
      },
    },
  },
});
