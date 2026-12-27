import { Router, type Response } from 'express';
import { z } from 'zod';
import { orderEvents, trackOrder } from '@twiggy/lib';
import { ChatSession } from '@twiggy/models';
import { requireUser } from '../middlewares/auth.middleware.js';
import { runGenieTurn, type StoredMessage } from '../services/genie/agent.service.js';

const router: Router = Router();
router.use(requireUser);

const chatSchema = z.object({ message: z.string().trim().min(1).max(2000), reset: z.boolean().optional() });

function openSse(res: Response) {
  res.status(200).set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  return (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/*
  purpose: Return the user's Genie chat history.
  res: { messages }; 401 without token.
*/
router.get('/history', async (req, res) => {
  const session = await ChatSession.findOne({ userId: (req.user as any)._id });
  return res.status(200).json({ messages: session?.messages ?? [] });
});

/*
  purpose: Start a fresh Genie conversation.
*/
router.delete('/history', async (req, res) => {
  await ChatSession.deleteOne({ userId: (req.user as any)._id });
  return res.status(200).json({ status: 200, msg: 'Conversation cleared.' });
});

/*
  purpose: Send one message to Genie and stream its turn.
  req: { message, reset? }.
  res: SSE events token, tool_call, tool_result, cart, done (error on failure); 400 invalid body.
*/
router.post('/chat', async (req, res) => {
  const body = chatSchema.safeParse(req.body);
  if (!body.success) return res.status(400).json({ status: 400, msg: z.prettifyError(body.error) });
  const user = req.user as any;
  if (body.data.reset) await ChatSession.deleteOne({ userId: user._id });
  const session = (await ChatSession.findOne({ userId: user._id })) ?? new ChatSession({ userId: user._id, messages: [] });
  const history = (session.messages as unknown as StoredMessage[]).map((m: any) => (m.toObject ? m.toObject() : m));

  const send = openSse(res);
  try {
    const turn = runGenieTurn(user, history, body.data.message);
    let step = await turn.next();
    while (!step.done) {
      send(step.value.type, step.value.data);
      step = await turn.next();
    }
    (session.messages as any).push({ role: 'user', content: body.data.message, createdAt: new Date() }, step.value);
    await session.save();
  } catch (error) {
    console.error('genie chat failed', error);
    send('error', { msg: 'Genie could not reply right now. Please try again.' });
  }
  return res.end();
});

/*
  purpose: Push live status updates for one order.
  req: :id order id; bearer token or ?token=.
  res: SSE events status ({ orderId, status, order? }); 404 unknown order.
*/
router.get('/orders/:id/stream', async (req, res) => {
  const user = req.user as any;
  const orderId = req.params.id;
  let order: any;
  try {
    order = await trackOrder(user, orderId);
  } catch {
    return res.status(404).json({ status: 404, msg: 'Order not found.' });
  }
  const send = openSse(res);
  send('status', { orderId, status: order.status, order });
  if (['DELIVERED', 'CANCELLED'].includes(order.status)) return res.end();

  const onStatus = async (event: { orderId: string; userId: unknown; status: string }) => {
    if (event.orderId !== orderId || String(event.userId) !== String(user._id)) return;
    const latest = await trackOrder(user, orderId).catch(() => null);
    send('status', { orderId, status: event.status, order: latest });
    if (['DELIVERED', 'CANCELLED'].includes(event.status)) cleanup();
  };
  const ping = setInterval(() => res.write(': ping\n\n'), 20000);
  const cleanup = () => {
    clearInterval(ping);
    orderEvents.off('status', onStatus);
    res.end();
  };
  orderEvents.on('status', onStatus);
  req.on('close', cleanup);
});

export default router;
