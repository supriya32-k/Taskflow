import { randomUUID } from 'node:crypto';
import express from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { createTaskFlowMcpServer } from './createMcpServer.js';

function extractMcpToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const apiKey = req.headers['x-api-key'];
  if (apiKey && typeof apiKey === 'string') {
    return apiKey.trim();
  }
  if (req.query?.token && typeof req.query.token === 'string') {
    return req.query.token.trim();
  }
  return null;
}

export function createMcpHttpRouter({ services, verifyToken }) {
  if (!services || !verifyToken) {
    throw new Error('createMcpHttpRouter requires services and verifyToken.');
  }

  const router = express.Router();
  const sessions = new Map();

  async function authenticateRequest(req, res) {
    const token = extractMcpToken(req);
    if (!token) {
      res.status(401).json({
        jsonrpc: '2.0',
        error: {
          code: -32001,
          message:
            'Unauthorized: Provide your TaskFlow JWT or MCP Access Token via Authorization: Bearer <token>.',
        },
        id: req.body?.id ?? null,
      });
      return null;
    }

    try {
      return await verifyToken(token);
    } catch (error) {
      res.status(401).json({
        jsonrpc: '2.0',
        error: {
          code: -32001,
          message: error?.message || 'Unauthorized: Invalid or expired token.',
        },
        id: req.body?.id ?? null,
      });
      return null;
    }
  }

  router.post('/', async (req, res) => {
    const authContext = await authenticateRequest(req, res);
    if (!authContext) return;

    const sessionId = req.headers['mcp-session-id'];

    try {
      if (sessionId) {
        const existing = sessions.get(sessionId);
        if (!existing) {
          return res.status(404).json({
            jsonrpc: '2.0',
            error: {
              code: -32000,
              message: 'MCP session not found or expired. Please re-initialize.',
            },
            id: req.body?.id ?? null,
          });
        }

        if (existing.userId !== authContext.userId) {
          return res.status(403).json({
            jsonrpc: '2.0',
            error: {
              code: -32003,
              message: 'Forbidden: Session does not belong to the authenticated user.',
            },
            id: req.body?.id ?? null,
          });
        }

        await existing.transport.handleRequest(req, res, req.body);
        return;
      }

      if (isInitializeRequest(req.body)) {
        const mcpServer = createTaskFlowMcpServer({
          userId: authContext.userId,
          services,
        });

        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => randomUUID(),
          onsessioninitialized: (newSessionId) => {
            sessions.set(newSessionId, {
              transport,
              server: mcpServer,
              userId: authContext.userId,
            });
          },
        });

        transport.onclose = () => {
          if (transport.sessionId) {
            sessions.delete(transport.sessionId);
          }
          mcpServer.close().catch(() => {});
        };

        await mcpServer.connect(transport);
        await transport.handleRequest(req, res, req.body);
        return;
      }

      return res.status(400).json({
        jsonrpc: '2.0',
        error: {
          code: -32600,
          message: 'Bad Request: Missing Mcp-Session-Id header or initialize request.',
        },
        id: req.body?.id ?? null,
      });
    } catch (error) {
      console.error('[TaskFlow MCP Error]', error);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: {
            code: -32603,
            message: 'Internal MCP server error',
          },
          id: req.body?.id ?? null,
        });
      }
    }
  });

  router.get('/', async (req, res) => {
    const authContext = await authenticateRequest(req, res);
    if (!authContext) return;

    const sessionId = req.headers['mcp-session-id'];
    if (!sessionId || !sessions.has(sessionId)) {
      return res.status(400).json({
        jsonrpc: '2.0',
        error: {
          code: -32600,
          message: 'Invalid or missing Mcp-Session-Id header for SSE stream.',
        },
        id: null,
      });
    }

    const existing = sessions.get(sessionId);
    if (existing.userId !== authContext.userId) {
      return res.status(403).json({
        jsonrpc: '2.0',
        error: {
          code: -32003,
          message: 'Forbidden: Session does not belong to the authenticated user.',
        },
        id: null,
      });
    }

    await existing.transport.handleRequest(req, res);
  });

  router.delete('/', async (req, res) => {
    const authContext = await authenticateRequest(req, res);
    if (!authContext) return;

    const sessionId = req.headers['mcp-session-id'];
    if (!sessionId || !sessions.has(sessionId)) {
      return res.status(404).json({
        jsonrpc: '2.0',
        error: {
          code: -32000,
          message: 'Session not found.',
        },
        id: null,
      });
    }

    const existing = sessions.get(sessionId);
    if (existing.userId !== authContext.userId) {
      return res.status(403).json({
        jsonrpc: '2.0',
        error: {
          code: -32003,
          message: 'Forbidden: Session does not belong to the authenticated user.',
        },
        id: null,
      });
    }

    await existing.transport.handleRequest(req, res);
  });

  return router;
}
