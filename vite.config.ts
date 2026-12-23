import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  // Göreli yol: site hem /GameNight/ altında hem de yerelde aynı çalışır.
  base: './',
  plugins: [preact()],
  // Kullanılan kütüphanelerin lisansları siteyle birlikte yayınlanır.
  build: { target: 'es2022', license: { fileName: 'lisanslar.md' } },
});
