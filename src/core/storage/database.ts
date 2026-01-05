/**
 * Database Service
 * Handles SQLite database operations using sql.js (pure JavaScript, no compilation needed)
 */

import initSqlJs, { Database } from 'sql.js';
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'fs';
import { dirname } from 'path';
import { config } from '../../config/env';
import { logger } from '../../config/logger';
import { Task, RedditData } from '../../types';

/**
 * Database schema SQL
 */
const SCHEMA_SQL = `
-- Tasks table
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  status TEXT NOT NULL,
  config TEXT NOT NULL,
  result TEXT,
  error TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME
);

-- Reddit posts table
CREATE TABLE IF NOT EXISTS reddit_posts (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  title TEXT NOT NULL,
  selftext TEXT,
  author TEXT,
  subreddit TEXT,
  score INTEGER,
  upvote_ratio REAL,
  num_comments INTEGER,
  created_at DATETIME,
  updated_at DATETIME,
  url TEXT,
  permalink TEXT,
  is_self INTEGER,
  over_18 INTEGER,
  media TEXT,
  external_links TEXT,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

-- Reddit comments table
CREATE TABLE IF NOT EXISTS reddit_comments (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  post_id TEXT,
  parent_id TEXT,
  author TEXT,
  body TEXT NOT NULL,
  score INTEGER,
  created_at DATETIME,
  depth INTEGER,
  is_submitter INTEGER,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
  FOREIGN KEY (post_id) REFERENCES reddit_posts(id) ON DELETE SET NULL
);

-- Analysis results table
CREATE TABLE IF NOT EXISTS analysis_results (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  result_type TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

-- Reports table
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  format TEXT NOT NULL,
  file_path TEXT,
  config TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_posts_task ON reddit_posts(task_id);
CREATE INDEX IF NOT EXISTS idx_posts_subreddit ON reddit_posts(subreddit);
CREATE INDEX IF NOT EXISTS idx_posts_created ON reddit_posts(created_at);
CREATE INDEX IF NOT EXISTS idx_comments_task ON reddit_comments(task_id);
CREATE INDEX IF NOT EXISTS idx_comments_post ON reddit_comments(post_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_type ON tasks(type);
CREATE INDEX IF NOT EXISTS idx_analysis_task ON analysis_results(task_id);
`;

/**
 * Database service class
 */
export class DatabaseService {
  private db: Database | null = null;
  private dbPath: string;
  private isInitialized: boolean = false;

  constructor() {
    this.dbPath = config.database.path;

    // Ensure database directory exists
    const dbDir = dirname(this.dbPath);
    if (!existsSync(dbDir)) {
      mkdirSync(dbDir, { recursive: true });
    }
  }

  /**
   * Initialize database connection
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      // Initialize SQL.js
      const SQL = await initSqlJs();

      // Load existing database or create new one
      if (existsSync(this.dbPath)) {
        const buffer = readFileSync(this.dbPath);
        this.db = new SQL.Database(buffer);
        logger.info('Database loaded from file', { path: this.dbPath });
      } else {
        this.db = new SQL.Database();
        this.runSchema();
        logger.info('New database created', { path: this.dbPath });
      }

      this.isInitialized = true;
      logger.info('Database initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize database', {
        error: (error as Error).message,
      });
      throw error;
    }
  }

  /**
   * Run database schema
   */
  private runSchema(): void {
    if (!this.db) throw new Error('Database not initialized');

    this.db.run(SCHEMA_SQL);
  }

  /**
   * Save database to file
   */
  private save(): void {
    if (!this.db) throw new Error('Database not initialized');

    const data = this.db.export();
    const buffer = Buffer.from(data);
    writeFileSync(this.dbPath, buffer);
  }

  /**
   * Execute a query and return results
   */
  private query(sql: string, params: any[] = []): any[] {
    if (!this.db) throw new Error('Database not initialized');

    const results: any[] = [];
    const stmt = this.db.prepare(sql);
    stmt.bind(params);

    while (stmt.step()) {
      const row = stmt.getAsObject() as any;
      results.push(row);
    }

    stmt.free();
    return results;
  }

  /**
   * Execute a query without returning results
   */
  private run(sql: string, params: any[] = []): void {
    if (!this.db) throw new Error('Database not initialized');

    this.db.run(sql, params);
    this.save();
  }

  /**
   * Close database connection
   */
  close(): void {
    if (this.db) {
      this.save();
      this.db.close();
      this.db = null;
    }
    logger.info('Database connection closed');
  }

  /**
   * Create a new task
   */
  createTask(task: Omit<Task, 'createdAt' | 'updatedAt' | 'completedAt'>): Task {
    this.run(
      `INSERT INTO tasks (id, name, type, status, config, result, error)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [task.id, task.name, task.type, task.status, task.config, task.result, task.error]
    );

    logger.info('Task created', { taskId: task.id, type: task.type });
    return this.getTaskById(task.id)!;
  }

  /**
   * Get task by ID
   */
  getTaskById(taskId: string): Task | null {
    const rows = this.query('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (rows.length === 0) return null;
    return this.mapRowToTask(rows[0]);
  }

  /**
   * Get all tasks
   */
  getTasks(options: {
    type?: string;
    status?: string;
    limit?: number;
    offset?: number;
  } = {}): Task[] {
    let sql = 'SELECT * FROM tasks WHERE 1=1';
    const params: any[] = [];

    if (options.type) {
      sql += ' AND type = ?';
      params.push(options.type);
    }

    if (options.status) {
      sql += ' AND status = ?';
      params.push(options.status);
    }

    sql += ' ORDER BY created_at DESC';

    if (options.limit) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    if (options.offset) {
      sql += ' OFFSET ?';
      params.push(options.offset);
    }

    const rows = this.query(sql, params);
    return rows.map(row => this.mapRowToTask(row));
  }

  /**
   * Update task status
   */
  updateTaskStatus(
    taskId: string,
    status: string,
    result?: string | null,
    error?: string | null
  ): void {
    const completedAt = ['completed', 'failed', 'cancelled'].includes(status)
      ? new Date().toISOString()
      : null;

    this.run(
      `UPDATE tasks
       SET status = ?, result = ?, error = ?, updated_at = CURRENT_TIMESTAMP, completed_at = ?
       WHERE id = ?`,
      [status, result, error, completedAt, taskId]
    );

    logger.info('Task status updated', { taskId, status });
  }

  /**
   * Save Reddit data to database
   */
  saveRedditData(taskId: string, data: RedditData): void {
    // Insert posts
    const postStmt = this.db!.prepare(`
      INSERT OR REPLACE INTO reddit_posts
      (id, task_id, title, selftext, author, subreddit, score, upvote_ratio,
       num_comments, created_at, updated_at, url, permalink, is_self, over_18,
       media, external_links)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const post of data.posts) {
      postStmt.run([
        post.id,
        taskId,
        post.title,
        post.selftext,
        post.author,
        post.subreddit,
        post.score,
        post.upvoteRatio,
        post.numComments,
        post.createdAt.toISOString(),
        post.updatedAt?.toISOString() || null,
        post.url,
        post.permalink,
        post.isSelf ? 1 : 0,
        post.over18 ? 1 : 0,
        JSON.stringify(post.media),
        JSON.stringify(post.externalLinks)
      ]);
    }

    postStmt.free();

    // Insert comments
    const commentStmt = this.db!.prepare(`
      INSERT OR REPLACE INTO reddit_comments
      (id, task_id, post_id, parent_id, author, body, score, created_at, depth, is_submitter)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const comment of data.comments) {
      commentStmt.run([
        comment.id,
        taskId,
        comment.postId,
        comment.parentId,
        comment.author,
        comment.body,
        comment.score,
        comment.createdAt.toISOString(),
        comment.depth,
        comment.isSubmitter ? 1 : 0
      ]);
    }

    commentStmt.free();

    this.save();

    logger.info('Reddit data saved', {
      taskId,
      postCount: data.posts.length,
      commentCount: data.comments.length,
    });
  }

  /**
   * Get Reddit data by task ID
   */
  getRedditDataByTaskId(taskId: string): RedditData {
    const postRows = this.query('SELECT * FROM reddit_posts WHERE task_id = ?', [taskId]);
    const commentRows = this.query('SELECT * FROM reddit_comments WHERE task_id = ?', [taskId]);

    return {
      posts: postRows.map(row => this.mapRowToPost(row)),
      comments: commentRows.map(row => this.mapRowToComment(row)),
      subreddits: [],
      users: [],
      metadata: {
        collectedAt: new Date(),
        source: 'database',
        totalCount: postRows.length + commentRows.length,
      },
    };
  }

  /**
   * Save analysis result
   */
  saveAnalysisResult(
    taskId: string,
    analysisId: string,
    resultType: string,
    data: string
  ): void {
    this.run(
      `INSERT INTO analysis_results (id, task_id, result_type, data) VALUES (?, ?, ?, ?)`,
      [analysisId, taskId, resultType, data]
    );

    logger.info('Analysis result saved', { analysisId, resultType });
  }

  /**
   * Get analysis result by ID
   */
  getAnalysisResult(analysisId: string): any | null {
    const rows = this.query('SELECT * FROM analysis_results WHERE id = ?', [analysisId]);
    if (rows.length === 0) return null;

    return {
      id: rows[0].id,
      taskId: rows[0].task_id,
      resultType: rows[0].result_type,
      data: JSON.parse(rows[0].data),
      createdAt: new Date(rows[0].created_at),
    };
  }

  /**
   * Get analysis result by task ID
   */
  getAnalysisResultByTaskId(taskId: string): any | null {
    const rows = this.query('SELECT * FROM analysis_results WHERE task_id = ?', [taskId]);
    if (rows.length === 0) return null;

    return {
      id: rows[0].id,
      taskId: rows[0].task_id,
      resultType: rows[0].result_type,
      data: JSON.parse(rows[0].data),
      createdAt: new Date(rows[0].created_at),
    };
  }

  /**
   * Delete task
   */
  deleteTask(taskId: string): void {
    this.run('DELETE FROM tasks WHERE id = ?', [taskId]);
    logger.info('Task deleted', { taskId });
  }

  /**
   * Get database statistics
   */
  getStats(): {
    totalTasks: number;
    totalPosts: number;
    totalComments: number;
    totalAnalyses: number;
    storageSize: number;
  } {
    const taskCount = this.query('SELECT COUNT(*) as count FROM tasks')[0].count;
    const postCount = this.query('SELECT COUNT(*) as count FROM reddit_posts')[0].count;
    const commentCount = this.query('SELECT COUNT(*) as count FROM reddit_comments')[0].count;
    const analysisCount = this.query('SELECT COUNT(*) as count FROM analysis_results')[0].count;

    let storageSize = 0;
    if (existsSync(this.dbPath)) {
      const stats = statSync(this.dbPath);
      storageSize = stats.size;
    }

    return {
      totalTasks: taskCount,
      totalPosts: postCount,
      totalComments: commentCount,
      totalAnalyses: analysisCount,
      storageSize,
    };
  }

  /**
   * Map database row to Task object
   */
  private mapRowToTask(row: any): Task {
    return {
      id: row.id,
      name: row.name,
      type: row.type,
      status: row.status,
      config: row.config,
      result: row.result,
      error: row.error,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      completedAt: row.completed_at ? new Date(row.completed_at) : null,
    };
  }

  /**
   * Map database row to RedditPost object
   */
  private mapRowToPost(row: any): any {
    return {
      id: row.id,
      taskId: row.task_id,
      title: row.title,
      selftext: row.selftext,
      author: row.author,
      subreddit: row.subreddit,
      score: row.score,
      upvoteRatio: row.upvote_ratio,
      numComments: row.num_comments,
      createdAt: new Date(row.created_at),
      updatedAt: row.updated_at ? new Date(row.updated_at) : null,
      url: row.url,
      permalink: row.permalink,
      isSelf: row.is_self === 1,
      over18: row.over_18 === 1,
      media: JSON.parse(row.media || '{}'),
      externalLinks: JSON.parse(row.external_links || '[]'),
    };
  }

  /**
   * Map database row to RedditComment object
   */
  private mapRowToComment(row: any): any {
    return {
      id: row.id,
      taskId: row.task_id,
      postId: row.post_id,
      parentId: row.parent_id,
      author: row.author,
      body: row.body,
      score: row.score,
      createdAt: new Date(row.created_at),
      depth: row.depth,
      isSubmitter: row.is_submitter === 1,
    };
  }
}

/**
 * Singleton database instance
 */
let dbInstance: DatabaseService | null = null;

/**
 * Get database instance (singleton)
 */
export async function getDatabase(): Promise<DatabaseService> {
  if (!dbInstance) {
    dbInstance = new DatabaseService();
    await dbInstance.initialize();
  }
  return dbInstance;
}
