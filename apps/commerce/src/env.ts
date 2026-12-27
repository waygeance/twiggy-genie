import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env'), quiet: true });

export const env = {
  NODE_ENV: process.env.NODE_ENV as string,
  COMMERCE_PORT: process.env.COMMERCE_PORT || '4001',
  DB_URL: process.env.DB_URL as string,
  DB_NAME: process.env.DB_NAME || 'twiggy',
  GENIE_UI_URL: process.env.GENIE_UI_URL as string,
  ORDER_SIM_STEP_SECONDS: Number(process.env.ORDER_SIM_STEP_SECONDS) || 20,
};
