/**
 * Web Server Entry Point
 * Express server for the web interface
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config/env';
import { logger } from './config/logger';
import { getDatabase } from './core/storage/database';
import { createApiRoutes } from './api/routes';

/**
 * Create and configure Express app
 */
function createApp(): express.Application {
  const app = express();

  // Security middleware
  app.use(helmet());
  app.use(cors({
    origin: config.server.corsOrigin,
  }));

  // Body parsing
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Request logging
  app.use((req, res, next) => {
    logger.info('HTTP Request', {
      method: req.method,
      path: req.path,
      ip: req.ip,
    });
    next();
  });

  // Health check endpoint
  app.get('/health', async (req, res) => {
    try {
      const db = await getDatabase();
      const stats = db.getStats();

      res.json({
        status: 'healthy',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        database: {
          totalTasks: stats.totalTasks,
          totalPosts: stats.totalPosts,
          totalComments: stats.totalComments,
        },
      });
    } catch (error) {
      res.status(500).json({
        status: 'unhealthy',
        error: (error as Error).message,
      });
    }
  });

  // API routes
  app.use('/api', createApiRoutes());

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Error handler
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    logger.error('HTTP Error', {
      error: err.message,
      stack: err.stack,
      method: req.method,
      path: req.path,
    });

    res.status(err.status || 500).json({
      error: err.message || 'Internal server error',
    });
  });

  return app;
}

/**
 * Start the web server
 */
export function startServer(): express.Application {
  const app = createApp();

  app.listen(config.server.port, config.server.host, () => {
    logger.info(`Web server started on http://${config.server.host}:${config.server.port}`);
    console.log();
    console.log('Web server is ready!');
    console.log(`  URL: http://${config.server.host}:${config.server.port}`);
    console.log(`  Health: http://${config.server.host}:${config.server.port}/health`);
    console.log();
    console.log('Web API is ready!');
    console.log();
  });

  return app;
}

// Start server if run directly
if (require.main === module) {
  startServer();
}
