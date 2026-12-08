import next from 'eslint-config-next/core-web-vitals';
import nextTypes from 'eslint-config-next/typescript';
import tseslint from 'typescript-eslint';
const config = [
  { ignores: ['.cache/**','**/node_modules/**','**/.next/**','**/dist/**','**/next-env.d.ts','playwright-report/**','test-results/**'] },
  ...next, ...nextTypes,
  ...tseslint.configs.recommended,
  { settings: { next: { rootDir: 'apps/web' } } },
  { files: ['apps/api/**/*','packages/**/*','scripts/**/*','tests/**/*'], rules: { '@next/next/no-html-link-for-pages':'off' } },
];
export default config;
