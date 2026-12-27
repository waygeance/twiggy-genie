import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { AccessToken } from 'livekit-server-sdk';
import { requireUser } from '../middlewares/auth.middleware.js';
import { env } from '../env.js';

const router: Router = Router();

/*
  purpose: Issue a LiveKit room token so the signed-in user can talk to the Genie voice agent.
  res: { token, url, room, identity }; 401 without token, 500 error.
*/
router.post('/token', requireUser, async (req, res) => {
  try {
    const userId = String((req.user as any)._id);
    const room = `genie-${userId}-${randomBytes(4).toString('hex')}`;
    const at = new AccessToken(env.LIVEKIT_API_KEY, env.LIVEKIT_API_SECRET, {
      identity: `user-${userId}`,
      name: (req.user as any).name,
      metadata: JSON.stringify({ userId }),
      ttl: '1h',
    });
    at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: true });
    return res.status(200).json({ token: await at.toJwt(), url: env.LIVEKIT_URL, room, identity: `user-${userId}` });
  } catch (error) {
    console.error('voice token failed', error);
    return res.status(500).json({ status: 500, msg: 'Could not create voice token.' });
  }
});

export default router;
