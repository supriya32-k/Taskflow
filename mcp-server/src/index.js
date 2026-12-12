import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createTaskFlowMcpServer } from './createMcpServer.js';
import { createMcpHttpRouter } from './transport.js';

export { createTaskFlowMcpServer, createMcpHttpRouter };

dotenv.config();

/**
 * Standalone launcher for running the MCP server on its own port.
 * Imports backend database connection and services dynamically so the MCP module
 * can either be mounted into Express (default for Render) or run standalone.
 */
async function startStandalone() {
  const { connectDB, validateEnv } = await Promise.all([
    import('../../backend/src/config/db.js'),
    import('../../backend/src/config/env.js'),
  ]).then(([db, envMod]) => ({ ...db, ...envMod }));

  const [
    authService,
    projectService,
    taskService,
    teamService,
    analyticsService,
    activityService,
  ] = await Promise.all([
    import('../../backend/src/services/authService.js'),
    import('../../backend/src/services/projectService.js'),
    import('../../backend/src/services/taskService.js'),
    import('../../backend/src/services/teamService.js'),
    import('../../backend/src/services/analyticsService.js'),
    import('../../backend/src/services/activityService.js'),
  ]);

  validateEnv();
  await connectDB();

  const app = express();
  app.use(
    cors({
      origin: '*',
      exposedHeaders: ['Mcp-Session-Id'],
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'taskflow-mcp-server' });
  });

  app.use(
    '/mcp',
    createMcpHttpRouter({
      verifyToken: authService.verifyAuthToken,
      services: {
        projectService,
        taskService,
        teamService,
        analyticsService,
        activityService,
      },
    })
  );

  const port = Number(process.env.MCP_PORT || process.env.PORT || 5001);
  app.listen(port, () => {
    console.log(`TaskFlow standalone MCP server listening on http://localhost:${port}/mcp`);
  });
}

const isMainModule =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isMainModule) {
  startStandalone().catch((err) => {
    console.error('Failed to start standalone MCP server:', err);
    process.exit(1);
  });
}
