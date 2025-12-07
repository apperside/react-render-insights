import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
    plugins: [
      react({
        babel: {
          plugins: ['@react-render-insights/babel-plugin'],
        },
      }),
    ],
    resolve: {
      extensions: ['.js', '.jsx', '.ts', '.tsx', '.json'],
      alias: {
        '@': path.resolve(__dirname, './src'),
        // Figma asset mappings
        'figma:asset/cd2cd69598f3f568860b2e800981e822dab91d32.png': path.resolve(__dirname, './src/assets/cd2cd69598f3f568860b2e800981e822dab91d32.png'),
        'figma:asset/7dc1b6011d4053351013269d6b4f321a61c68777.png': path.resolve(__dirname, './src/assets/7dc1b6011d4053351013269d6b4f321a61c68777.png'),
        'figma:asset/26923a01dfbff33af549880e72cf6e2ef79088e5.png': path.resolve(__dirname, './src/assets/26923a01dfbff33af549880e72cf6e2ef79088e5.png'),
      },
    },
    build: {
      target: 'esnext',
      outDir: 'build',
    },
    server: {
      port: 3000,
      open: true,
    },
  });