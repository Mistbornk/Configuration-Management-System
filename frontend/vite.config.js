import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './tests/setup.js',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov', 'json-summary'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{js,jsx}'],
      exclude: [
        'src/main.jsx',
        'src/data/**',
        'src/PrototypeUI.jsx',
        'src/pages/Projects.jsx',
        'src/pages/Search.jsx',
        'src/pages/Versions.jsx',
        'src/styles/**',
        'src/**/index.js',
        'src/**/*.config.{js,jsx}',
      ],
    },
  },
});
