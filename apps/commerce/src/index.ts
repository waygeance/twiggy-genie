import express, { type Express } from 'express';
import cors from 'cors';
import { connectDB, startOrderSimulator } from '@twiggy/lib';
import { globalErrorHandler } from '@twiggy/utils';
import { env } from './env.js';
import rootRouter from './routes/index.js';

export const app: Express = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.get('/', (_req, res) => res.json({ status: 200, msg: `Commerce backend is healthy: PORT-${env.COMMERCE_PORT}` }));
app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/api', rootRouter);

app.use((error: unknown, req: any, res: any, _next: any) => {
  globalErrorHandler(req, res, error);
});

async function start() {
  await connectDB(env.DB_URL, env.DB_NAME);
  startOrderSimulator(env.ORDER_SIM_STEP_SECONDS);
  app.listen(Number(env.COMMERCE_PORT), () => {
    console.log(`Commerce listening on :${env.COMMERCE_PORT}`);
  });
}

start().catch((e) => {
  console.error('Commerce failed to start', e);
  process.exit(1);
});
