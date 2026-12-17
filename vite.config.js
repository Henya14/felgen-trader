import { defineConfig } from 'vite';

// base './' keeps every path relative, so the built game runs on GitHub Pages
// under /<repo-name>/ and from any other folder.
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', port: 8731, strictPort: true },
  preview: { host: '127.0.0.1', port: 8733, strictPort: true },
});
