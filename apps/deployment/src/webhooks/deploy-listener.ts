import express, { Router } from 'express';
import { exec } from 'node:child_process';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

const repoDir = fileURLToPath(new URL('../../../../', import.meta.url));
config({ path: `${repoDir}.env`, quiet: true });

const { DEPLOY_WEBHOOK_SECRET, DEPLOYMENT_PORT, DEPLOY_REPO = 'waygeance/twiggy-genie', DEPLOY_BRANCH = 'main' } =
  process.env;
if (!DEPLOY_WEBHOOK_SECRET || !DEPLOYMENT_PORT) {
  throw new Error('Set DEPLOY_WEBHOOK_SECRET and DEPLOYMENT_PORT in .env');
}

const app = express();
const router: Router = Router();
let deploying = false;
type PushPayload = { ref?: string; repository?: { full_name?: string } };

/* Verify a GitHub `X-Hub-Signature-256` header (HMAC-SHA256 of the raw body) in constant time. */
function verifySignature(raw: Buffer, header: string | undefined): boolean {
  if (!header?.startsWith('sha256=')) return false;
  const expected = Buffer.from(`sha256=${createHmac('sha256', DEPLOY_WEBHOOK_SECRET!).update(raw).digest('hex')}`);
  const given = Buffer.from(header);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/*
  purpose: Verify a GitHub push webhook and redeploy Twiggy main on this host.
  req: Raw JSON push payload and X-Hub-Signature-256 header.
  res: { msg }; 202 accepted, 400 wrong target, 401 invalid signature, 503 busy, 500 error.
*/
router.post('/deployment', express.raw({ type: 'application/json', limit: '1mb' }), (req, res) => {
  try {
    const raw = req.body as Buffer;
    if (!Buffer.isBuffer(raw) || !verifySignature(raw, req.header('x-hub-signature-256'))) {
      return res.status(401).json({ msg: 'Invalid signature' });
    }
    if (req.header('x-github-event') === 'ping') return res.status(200).json({ msg: 'pong' });

    const payload = JSON.parse(raw.toString()) as PushPayload;
    if (payload?.ref !== `refs/heads/${DEPLOY_BRANCH}` || payload?.repository?.full_name !== DEPLOY_REPO) {
      return res.status(400).json({ msg: `Expected ${DEPLOY_REPO} ${DEPLOY_BRANCH}` });
    }
    if (deploying) return res.status(503).json({ msg: 'Deployment already running' });

    deploying = true;
    const start = Date.now();
    exec(
      `git pull --ff-only origin ${DEPLOY_BRANCH} && sh scripts/start.sh`,
      { cwd: repoDir, maxBuffer: 10 * 1024 * 1024, env: { ...process.env, NODE_ENV: 'production' } },
      (error, stdout, stderr) => {
        deploying = false;
        if (stdout) console.log(stdout);
        if (stderr) console.error(stderr);
        if (error) console.error(`Deploy failed (${Date.now() - start}ms):`, error.message);
        else console.log(`Deploy done in ${Date.now() - start}ms`);
      },
    );
    return res.status(202).json({ msg: 'Deployment started' });
  } catch (error) {
    deploying = false;
    console.error('Deploy webhook error:', error);
    return res.status(500).json({ msg: 'Could not start deployment' });
  }
});

/*
  purpose: Report whether the deployment app is running.
  res: { status, msg, deploying }; 200 healthy.
*/
app.get('/', (_req, res) => {
  res.status(200).json({ status: 200, msg: 'Deployment app is healthy.', deploying });
});

app.use('/api/v1/webhooks', router);
app.listen(Number(DEPLOYMENT_PORT), () => {
  console.log(`Deploy listener on port ${DEPLOYMENT_PORT}`);
});
