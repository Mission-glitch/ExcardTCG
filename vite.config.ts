import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    open: true,
    // Lets friends on the same Wi-Fi open the game too.
    host: true,
    proxy: {
      // Online play: the browser talks to /ws on the same address; Vite forwards it to the game server.
      '/ws': {
        target: 'http://127.0.0.1:8787',
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
