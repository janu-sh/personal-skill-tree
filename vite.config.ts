import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/personal-skill-tree/', 
  build: {
    sourcemap: false, 
    minify: 'esbuild', 
  }
});