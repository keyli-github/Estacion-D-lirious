import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';
const baseURL='http://localhost:3000';
export default defineConfig({
  testDir:'./tests/e2e',
  fullyParallel:false,
  workers:1,
  timeout:60_000,
  expect:{timeout:15_000},
  reporter:[['list'],['html',{open:'never'}]],
  use:{baseURL,trace:'retain-on-failure',screenshot:'only-on-failure'},
  projects:[{name:'Chromium escritorio',use:{...devices['Desktop Chrome'],viewport:{width:1440,height:1000}}},{name:'Chromium móvil',use:{...devices['Pixel 7']}}],
  webServer:{
    command:'pnpm dev',url:baseURL,timeout:120000,reuseExistingServer:false,
    env:{DEMO_MODE:'true',DEMO_DATA_DIR:resolve('.cache','playwright-demo-'+process.pid),NEXT_PUBLIC_API_URL:'http://localhost:4000'},
  },
});
