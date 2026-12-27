import express, { type Express } from 'express';
import cors from 'cors';
import { connectDB } from '@twiggy/lib';
import { env } from './env.js';
import rootRouter from './routes/index.js';
import mcpRouter from './routes/mcp.route.js';

export const app: Express = express();
app.set('trust proxy', 'loopback');

app.use(cors({ origin: [env.GENIE_UI_URL], credentials: true, exposedHeaders: ['Mcp-Session-Id', 'WWW-Authenticate'] }));
app.use(express.json({ limit: '1mb' }));

/*
  purpose: Report whether perceptron is running.
  res: { status, msg }.
*/
app.get('/', (_req, res) => res.status(200).json({ status: 200, msg: 'Perceptron is healthy.' }));
// MCP clients (Claude Desktop, Cursor, Inspector) are not browsers on GENIE_UI_URL, so /mcp allows any origin.
app.use('/mcp', cors({ origin: true, exposedHeaders: ['Mcp-Session-Id', 'WWW-Authenticate'] }), mcpRouter);
app.use('/api', rootRouter);

async function start() {
  await connectDB();
  app.listen(Number(env.PERCEPTRON_PORT), () => console.log(`backend for perceptron is @${env.PERCEPTRON_PORT}.`));
}

start();
