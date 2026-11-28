import { FlatCompat } from '@eslint/eslintrc';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const compat = new FlatCompat({ baseDirectory: dirname(fileURLToPath(import.meta.url)) });

const config = [
  { ignores: ['.next/**', 'coverage/**', 'node_modules/**', 'next-env.d.ts'] },
  // core-web-vitals đã gồm react-hooks và một phần jsx-a11y
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
];

export default config;
