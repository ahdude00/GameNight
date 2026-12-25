import { defineConfig } from 'vitest/config';
// Rastgele gece testleri yüz binlerce hamle oynar; GitHub'ın yavaş makinesinde 5 saniyelik varsayılan sınır yetmez.
export default defineConfig({ test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 60_000 } });
