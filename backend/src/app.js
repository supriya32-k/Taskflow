import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createMcpHttpRouter } from 'taskflow-mcp-server';
import { env } from './config/env.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import teamRoutes from './routes/teamRoutes.js';
import analyticsRoutes from './routes/analyticsRoutes.js';
import activityRoutes from './routes/activityRoutes.js';
import * as authService from './services/authService.js';
import * as projectService from './services/projectService.js';
import * as taskService from './services/taskService.js';
import * as teamService from './services/teamService.js';
import * as analyticsService from './services/analyticsService.js';
import * as activityService from './services/activityService.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(express.json({ limit: '1mb' }));

  const apiCors = cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (
        env.nodeEnv !== 'production' &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
      ) {
        return callback(null, true);
      }
      // Allow any Vercel preview/production URL if VERCEL_ORIGIN_PATTERN or wildcard is used
      if (origin.endsWith('.vercel.app') && env.corsOrigins.some((o) => o.includes('.vercel.app'))) {
        return callback(null, true);
      }
      return callback(new Error(`CORS origin not allowed: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-api-key'],
  });

  const mcpCors = cors({
    origin: '*',
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Mcp-Session-Id', 'x-api-key'],
    exposedHeaders: ['Mcp-Session-Id'],
  });

  app.get('/', (_req, res) => {
    res.json({
      name: 'TaskFlow API & MCP Server',
      status: 'running',
      endpoints: {
        health: '/api/health',
        api: '/api',
        mcp: '/mcp',
      },
    });
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', apiCors, authRoutes);
  app.use('/api/projects', apiCors, projectRoutes);
  app.use('/api/tasks', apiCors, taskRoutes);
  app.use('/api/team', apiCors, teamRoutes);
  app.use('/api/analytics', apiCors, analyticsRoutes);
  app.use('/api/activities', apiCors, activityRoutes);

  app.options('/mcp', mcpCors);
  app.use(
    '/mcp',
    mcpCors,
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

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
