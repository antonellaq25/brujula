import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['{compartido,servidor,cliente}/{src,test}/**/*.test.{ts,tsx}'] },
});
