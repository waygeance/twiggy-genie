import { Router } from 'express';
import { z } from 'zod';
import { createEvalUser, evalTokenSchema } from '../services/eval-user.service.js';

const router: Router = Router();

/*
  purpose: Create a fresh eval user and return a bearer token usable for /mcp and Genie.
  req: { diet: 'veg'|'jain'|'eggetarian'|'nonveg', allergens: string[], city, budget }.
  res: { token }; 400 invalid body, 500 error.
*/
router.post('/token', async (req, res) => {
  const body = evalTokenSchema.safeParse(req.body ?? {});
  if (!body.success) return res.status(400).json({ status: 400, msg: z.prettifyError(body.error) });
  try {
    const { token } = await createEvalUser(body.data);
    return res.status(200).json({ token });
  } catch (error) {
    console.error('eval token failed', error);
    return res.status(500).json({ status: 500, msg: 'Could not create eval user.' });
  }
});

export default router;
