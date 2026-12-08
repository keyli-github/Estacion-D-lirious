import type { NextConfig } from 'next';
import { resolve } from 'node:path';
const root=resolve(process.cwd(),'../..');
const config:NextConfig={
  transpilePackages:['@estacion/shared'],
  outputFileTracingRoot:root,
  images:{formats:['image/webp']},
  devIndicators:false,
};
export default config;
