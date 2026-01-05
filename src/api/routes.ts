/**
 * API Routes
 * Express routes for the web API
 */

import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from '../core/storage/database';
import { RedditScraperService } from '../core/collector/reddit-scraper';
import { AnalyzerService } from '../core/analyzer/analyzer.service';
import { logger } from '../config/logger';
import { CollectionConfig } from '../types/apify.types';

export function createApiRoutes(): Router {
  const router = Router();

  /**
   * GET /api/tasks
   * Get all tasks with optional filters
   */
  router.get('/tasks', async (req: Request, res: Response) => {
    try {
      const { type, status, limit, offset } = req.query;

      const db = await getDatabase();
      const tasks = db.getTasks({
        type: type as string,
        status: status as string,
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
      });

      res.json({
        success: true,
        data: tasks.map(task => ({
          id: task.id,
          name: task.name,
          type: task.type,
          status: task.status,
          config: task.config ? JSON.parse(task.config) : null,
          result: task.result ? JSON.parse(task.result) : null,
          error: task.error,
          createdAt: task.createdAt,
          updatedAt: task.updatedAt,
          completedAt: task.completedAt,
        })),
      });
    } catch (error) {
      logger.error('Failed to get tasks', { error: (error as Error).stack });
      res.status(500).json({
        success: false,
        error: (error as Error).message,
      });
    }
  });

  /**
   * GET /api/tasks/:id
   * Get a specific task by ID
   */
  router.get('/tasks/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const db = await getDatabase();
      const task = db.getTaskById(id);

      if (!task) {
        return res.status(404).json({
          success: false,
          error: 'Task not found',
        });
      }

      res.json({
        success: true,
        data: {
          id: task.id,
          name: task.name,
          type: task.type,
          status: task.status,
          config: task.config ? JSON.parse(task.config) : null,
          result: task.result ? JSON.parse(task.result) : null,
          error: task.error,
          createdAt: task.createdAt,
          updatedAt: task.updatedAt,
          completedAt: task.completedAt,
        },
      });
    } catch (error) {
      logger.error('Failed to get task', { error: (error as Error).stack });
      res.status(500).json({
        success: false,
        error: (error as Error).message,
      });
    }
  });

  /**
   * POST /api/tasks
   * Create a new task
   */
  router.post('/tasks', async (req: Request, res: Response) => {
    try {
      const { name, type, config } = req.body;

      if (!name || !type) {
        return res.status(400).json({
          success: false,
          error: 'Name and type are required',
        });
      }

      const db = await getDatabase();
      const taskId = uuidv4();

      const task = db.createTask({
        id: taskId,
        name,
        type,
        status: 'pending',
        config: config ? JSON.stringify(config) : '{}',
        result: null,
        error: null,
      });

      // Start the task asynchronously
      if (type === 'collection') {
        // CollectionConfig is passed directly, RedditScraperService will handle conversion
        startCollectionTask(taskId, config).catch(err => {
          logger.error('Collection task failed', { taskId, error: err.stack });
        });
      } else if (type === 'analysis') {
        startAnalysisTask(taskId, config).catch(err => {
          logger.error('Analysis task failed', { taskId, error: err.stack });
        });
      }

      res.json({
        success: true,
        data: {
          id: task.id,
          name: task.name,
          type: task.type,
          status: task.status,
          createdAt: task.createdAt,
        },
      });
    } catch (error) {
      logger.error('Failed to create task', { error: (error as Error).stack });
      res.status(500).json({
        success: false,
        error: (error as Error).message,
      });
    }
  });

  /**
   * DELETE /api/tasks/:id
   * Delete a task
   */
  router.delete('/tasks/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const db = await getDatabase();
      const task = db.getTaskById(id);

      if (!task) {
        return res.status(404).json({
          success: false,
          error: 'Task not found',
        });
      }

      db.deleteTask(id);

      res.json({
        success: true,
        message: 'Task deleted successfully',
      });
    } catch (error) {
      logger.error('Failed to delete task', { error: (error as Error).stack });
      res.status(500).json({
        success: false,
        error: (error as Error).message,
      });
    }
  });

  /**
   * POST /api/analysis
   * Submit an analysis request
   */
  router.post('/analysis', async (req: Request, res: Response) => {
    try {
      const { taskId } = req.body;

      if (!taskId) {
        return res.status(400).json({
          success: false,
          error: 'Task ID is required',
        });
      }

      const db = await getDatabase();
      const task = db.getTaskById(taskId);

      if (!task) {
        return res.status(404).json({
          success: false,
          error: 'Task not found',
        });
      }

      if (task.type !== 'collection') {
        return res.status(400).json({
          success: false,
          error: 'Analysis can only be performed on collection tasks',
        });
      }

      if (task.status !== 'completed') {
        return res.status(400).json({
          success: false,
          error: 'Cannot analyze a task that has not completed',
        });
      }

      // Create analysis task
      const analysisTaskId = uuidv4();
      db.createTask({
        id: analysisTaskId,
        name: `Analysis: ${task.name}`,
        type: 'analysis',
        status: 'running',
        config: JSON.stringify({ sourceTaskId: taskId }),
        result: null,
        error: null,
      });

      // Start analysis asynchronously
      startAnalysisTask(analysisTaskId, { sourceTaskId: taskId }).catch(err => {
        logger.error('Analysis task failed', { taskId: analysisTaskId, error: err.stack });
      });

      res.json({
        success: true,
        data: {
          id: analysisTaskId,
          status: 'running',
        },
      });
    } catch (error) {
      logger.error('Failed to submit analysis', { error: (error as Error).stack });
      res.status(500).json({
        success: false,
        error: (error as Error).message,
      });
    }
  });

  /**
   * GET /api/analysis/:id
   * Get analysis results
   */
  router.get('/analysis/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const db = await getDatabase();
      const task = db.getTaskById(id);

      if (!task || task.type !== 'analysis') {
        return res.status(404).json({
          success: false,
          error: 'Analysis not found',
        });
      }

      // Get analysis result by taskId
      const analysisResult = db.getAnalysisResultByTaskId(id);

      res.json({
        success: true,
        data: {
          id: task.id,
          status: task.status,
          result: analysisResult ? analysisResult.data : null,
          error: task.error,
          createdAt: task.createdAt,
          completedAt: task.completedAt,
        },
      });
    } catch (error) {
      logger.error('Failed to get analysis', { error: (error as Error).stack });
      res.status(500).json({
        success: false,
        error: (error as Error).message,
      });
    }
  });

  /**
   * GET /api/collection/:id
   * Get collection task results (posts and comments)
   */
  router.get('/collection/:id', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;

      const db = await getDatabase();
      const task = db.getTaskById(id);

      if (!task || task.type !== 'collection') {
        return res.status(404).json({
          success: false,
          error: 'Collection task not found',
        });
      }

      if (task.status !== 'completed') {
        return res.json({
          success: true,
          data: {
            id: task.id,
            status: task.status,
            result: null,
            error: task.error,
            createdAt: task.createdAt,
            completedAt: task.completedAt,
          },
        });
      }

      // Get Reddit data for this task
      const redditData = db.getRedditDataByTaskId(id);

      res.json({
        success: true,
        data: {
          id: task.id,
          status: task.status,
          result: {
            posts: redditData.posts,
            comments: redditData.comments,
            stats: {
              totalPosts: redditData.posts.length,
              totalComments: redditData.comments.length,
              uniqueSubreddits: new Set(redditData.posts.map(p => p.subreddit)).size,
              uniqueAuthors: new Set(redditData.posts.map(p => p.author)).size,
            },
          },
          error: task.error,
          createdAt: task.createdAt,
          completedAt: task.completedAt,
        },
      });
    } catch (error) {
      logger.error('Failed to get collection data', { error: (error as Error).stack });
      res.status(500).json({
        success: false,
        error: (error as Error).message,
      });
    }
  });

  /**
   * GET /api/stats
   * Get overall statistics
   */
  router.get('/stats', async (req: Request, res: Response) => {
    try {
      const db = await getDatabase();
      const stats = db.getStats();

      // Get recent tasks
      const recentTasks = db.getTasks({ limit: 10 });

      // Get top pain points from recent analyses
      const painPoints: Array<{ name: string; count: number; change: string }> = [];
      recentTasks.forEach(task => {
        if (task.type === 'analysis' && task.result) {
          const result = JSON.parse(task.result);
          // Extract pain points if available
          if (result.painPoints) {
            result.painPoints.forEach((pp: any) => {
              const existing = painPoints.find(p => p.name === pp.category);
              if (existing) {
                existing.count += pp.mentions;
              } else {
                painPoints.push({
                  name: pp.category,
                  count: pp.mentions,
                  change: `+${pp.mentions}`,
                });
              }
            });
          }
        }
      });

      // Sort by count and take top 5
      painPoints.sort((a, b) => b.count - a.count);
      const topPainPoints = painPoints.slice(0, 5);

      res.json({
        success: true,
        data: {
          tasks: {
            total: stats.totalTasks,
            collections: recentTasks.filter(t => t.type === 'collection').length,
            analyses: recentTasks.filter(t => t.type === 'analysis').length,
          },
          data: {
            totalPosts: stats.totalPosts,
            totalComments: stats.totalComments,
          },
          painPoints: topPainPoints,
        },
      });
    } catch (error) {
      logger.error('Failed to get stats', { error: (error as Error).stack });
      res.status(500).json({
        success: false,
        error: (error as Error).message,
      });
    }
  });

  return router;
}

/**
 * Start a collection task asynchronously
 */
async function startCollectionTask(taskId: string, config: CollectionConfig): Promise<void> {
  const scraper = new RedditScraperService();

  try {
    logger.info('Starting collection task', { taskId, config });

    // Update status to running - re-fetch database to ensure fresh connection
    const db1 = await getDatabase();
    db1.updateTaskStatus(taskId, 'running', null, null);

    // Perform collection
    const redditData = await scraper.collectAndParse(config);

    // Save to database - re-fetch database to ensure fresh connection
    const db2 = await getDatabase();
    db2.saveRedditData(taskId, redditData);

    // Update status to completed - re-fetch database to ensure fresh connection
    const db3 = await getDatabase();
    db3.updateTaskStatus(
      taskId,
      'completed',
      JSON.stringify({
        postCount: redditData.posts.length,
        commentCount: redditData.comments.length,
        subredditCount: redditData.subreddits.length,
        userCount: redditData.users.length,
      }),
      null  // error parameter
    );

    logger.info('Collection task completed', {
      taskId,
      postCount: redditData.posts.length,
      commentCount: redditData.comments.length,
    });
  } catch (error) {
    const errorMessage = (error as Error).message || 'Unknown error';
    const errorStack = (error as Error).stack;

    // Log full error details
    console.error('[Collection Task Error]', {
      taskId,
      error: errorMessage,
      stack: errorStack,
      config: JSON.stringify(config),
      errorObj: error,
    });

    logger.error('Collection task failed', {
      taskId,
      error: errorMessage,
      stack: errorStack,
      config: JSON.stringify(config),
    });

    // Update status to failed
    try {
      const dbError = await getDatabase();
      dbError.updateTaskStatus(taskId, 'failed', null, errorMessage);
    } catch (dbErrorInner) {
      console.error('[DB Error] Failed to update task status to failed', {
        taskId,
        error: (dbErrorInner as Error).message,
        errorObj: dbErrorInner,
      });
      logger.error('Failed to update task status to failed', {
        taskId,
        error: (dbErrorInner as Error).message,
      });
    }
  }
}

/**
 * Start an analysis task asynchronously
 */
async function startAnalysisTask(taskId: string, config: any): Promise<void> {
  const analyzer = new AnalyzerService();

  try {
    logger.info('Starting analysis task', { taskId, config });

    // Update status to running - re-fetch database to ensure fresh connection
    const db1 = await getDatabase();
    db1.updateTaskStatus(taskId, 'running', null, null);

    let sourceTaskId = config.sourceTaskId;

    // If sourceTaskId is not provided, try to get it from recent collection tasks
    if (!sourceTaskId) {
      const recentCollections = db1.getTasks({
        type: 'collection',
        status: 'completed',
        limit: 1,
      });

      if (recentCollections.length === 0) {
        throw new Error('No completed collection tasks found to analyze');
      }

      sourceTaskId = recentCollections[0].id;
    }

    // Get Reddit data from source task - re-fetch database
    const db2 = await getDatabase();
    const redditData = db2.getRedditDataByTaskId(sourceTaskId);

    // Perform analysis
    const result = await analyzer.analyze(redditData.posts, redditData.comments);

    // Set task ID
    result.taskId = taskId;

    // Save analysis result - re-fetch database
    const db3 = await getDatabase();
    db3.saveAnalysisResult(taskId, result.id, 'complete', JSON.stringify(result));

    // Update status to completed - re-fetch database
    const db4 = await getDatabase();
    db4.updateTaskStatus(
      taskId,
      'completed',
      JSON.stringify({
        analysisId: result.id,
        keywordCount: result.keywords.length,
        painPointCount: result.painPoints.length,
      }),
      null  // error parameter
    );

    logger.info('Analysis task completed', {
      taskId,
      analysisId: result.id,
      keywordCount: result.keywords.length,
      painPointCount: result.painPoints.length,
    });
  } catch (error) {
    const errorMessage = (error as Error).message || 'Unknown error';
    const errorStack = (error as Error).stack;

    // Log full error details
    console.error('[Analysis Task Error]', {
      taskId,
      error: errorMessage,
      stack: errorStack,
      config: JSON.stringify(config),
      errorObj: error,
    });

    logger.error('Analysis task failed', {
      taskId,
      error: errorMessage,
      stack: errorStack,
      config: JSON.stringify(config),
    });

    // Update status to failed
    try {
      const dbError = await getDatabase();
      dbError.updateTaskStatus(taskId, 'failed', null, errorMessage);
    } catch (dbErrorInner) {
      console.error('[DB Error] Failed to update analysis task status', {
        taskId,
        error: (dbErrorInner as Error).message,
        errorObj: dbErrorInner,
      });
    }
  }
}
