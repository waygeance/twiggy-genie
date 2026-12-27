import { Router } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { userFromRequest } from '../middlewares/auth.middleware.js';
import { createTwiggyServer } from '../mcp/server.js';

const router: Router = Router();

/*
  purpose: Serve the Twiggy MCP server over stateless streamable HTTP for one user.
  req: Authorization: Bearer <token>; MCP JSON-RPC (initialize, tools/list, tools/call).
  res: MCP JSON-RPC result; 401 without a valid token; -32603 internal error.
*/
router.post('/', async (req, res) => {
  const user = await userFromRequest(req);
  if (!user) {
    res.setHeader('WWW-Authenticate', 'Bearer realm="twiggy"');
    return res.status(401).json({ jsonrpc: '2.0', error: { code: -32001, message: 'Unauthorized: Bearer token required.' }, id: null });
  }
  const server = createTwiggyServer(user);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.once('close', () => {
    void transport.close();
    void server.close();
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error('mcp request failed', error);
    if (res.headersSent) return res.end();
    return res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal error.' }, id: null });
  }
});

// Stateless server: no SSE stream or session to delete.
router.get('/', (_req, res) => res.status(405).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null }));
router.delete('/', (_req, res) => res.status(405).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null }));

export default router;
